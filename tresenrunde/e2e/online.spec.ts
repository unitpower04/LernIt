import { expect, test, type Page } from '@playwright/test';
import { hostLobby, joinByLink } from './helpers';

const accept = (p: Page) => p.on('dialog', (d) => d.accept());

test('Fehlerfälle: falscher Code, alte Lobby, zu wenige Personen', async ({ browser, page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Lobby beitreten' }).first().click();
  await page.getByLabel('Lobby-Code').fill('QQQQ');
  await page.getByLabel('Dein Name').fill('Max');
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await expect(page.getByRole('alert')).toContainText('Keine Lobby mit dem Code QQQQ');

  await page.goto('/lobby/WXYZ');
  await page.getByLabel('Dein Name').fill('Max');
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await expect(page.getByTestId('room-error')).toContainText('Keine Lobby');

  const { host, hostCtx } = await hostLobby(browser, 'kingscup');
  await host.getByTestId('start').click();
  await expect(host.getByRole('status').filter({ hasText: 'mindestens 2' })).toBeVisible();
  await hostCtx.close();
});

test('Zwei Geräte: Link-Beitritt, Züge synchron, Reload, komplette Runde und Revanche (Kings Cup)', async ({ browser }) => {
  const { host, hostCtx, link, code } = await hostLobby(browser, 'kingscup');
  const { page: guest, ctx } = await joinByLink(browser, link, 'Gustav');
  await expect(host.getByTestId('lobby-players')).toContainText('Gustav');
  await expect(guest.getByTestId('lobby-players')).toContainText('Hanna');
  await expect(guest.getByText('Warte, bis der Host')).toBeVisible();
  await host.getByTestId('start').click();

  await expect(guest.getByText('Hanna zieht …')).toBeVisible();
  await host.getByRole('button', { name: 'Karte ziehen' }).click();
  await expect(guest.getByTestId('kc-rule')).toContainText('Hanna zog');
  await expect(guest.getByRole('button', { name: 'Karte ziehen' })).toBeEnabled();

  // Reload: Gast landet wieder in der Runde
  await guest.reload();
  await expect(guest.getByTestId('kc-rule')).toContainText('Hanna zog');
  await guest.getByRole('button', { name: 'Karte ziehen' }).click();
  await expect(host.getByTestId('kc-rule')).toContainText('Du zog'.replace('Du zog', 'Gustav zog'));

  // Zu Ende spielen
  const pages = [host, guest];
  for (let i = 0; i < 60; i++) {
    if (await host.getByText(/Runde vorbei!/).isVisible()) break;
    const p = pages[i % 2];
    const btn = p.getByRole('button', { name: 'Karte ziehen' });
    await expect(btn).toBeEnabled();
    await btn.click();
    await expect(pages[(i + 1) % 2].getByRole('button', { name: 'Karte ziehen' })).toBeEnabled({ timeout: 5000 }).catch(() => {});
  }
  await expect(host.getByText(/Runde vorbei!/)).toBeVisible();
  await expect(guest.getByText(/Runde vorbei!/)).toBeVisible();
  await expect(guest.getByText('Der Host entscheidet')).toBeVisible();
  await host.getByRole('button', { name: 'Revanche' }).click();
  await expect(guest.getByText('52 Karten übrig')).toBeVisible();
  await expect(host.getByText('52 Karten übrig')).toBeVisible();
  expect(code).toMatch(/^[A-Z]{4}$/);
  await hostCtx.close(); await ctx.close();
});

test('Mäxchen online: anderer Client empfängt den privaten Wurf nicht', async ({ browser }) => {
  const { host, hostCtx, code } = await hostLobby(browser, 'maexchen');
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  const frames: string[] = [];
  guest.on('websocket', (ws) => ws.on('framereceived', (f) => frames.push(String(f.payload))));
  // Beitritt per Code über die Startseite
  await guest.goto('/');
  await guest.getByRole('link', { name: /Lobby beitreten/ }).first().click();
  await guest.getByLabel('Lobby-Code').fill(code.toLowerCase());
  await guest.getByLabel('Dein Name').fill('Gustav');
  await guest.getByRole('button', { name: 'Beitreten' }).click();
  await expect(host.getByTestId('lobby-players')).toContainText('Gustav');
  await host.getByTestId('start').click();

  await host.getByRole('button', { name: 'Verdeckt würfeln' }).click();
  await expect(host.getByTestId('maex-private')).toBeVisible();
  await expect(guest.getByText('schaut heimlich')).toBeVisible();
  const hostDice = await host.locator('[data-testid=maex-private] .die').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
  expect(hostDice.every((l) => /Würfel \d/.test(l!))).toBe(true);
  // Kein Frame an den Gast enthält einen Wurf
  const roomFrames = frames.filter((f) => f.includes('"room"') && f.includes('"status":"playing"'));
  expect(roomFrames.length).toBeGreaterThan(0);
  for (const f of roomFrames) {
    expect(f).toContain('"myRoll":null');
    expect(f).not.toMatch(/"dice":\[\d/);
  }
  await host.locator('[data-testid=maex-private] button.btn').first().click();
  await expect(guest.getByRole('button', { name: 'Aufdecken' })).toBeVisible();
  for (const f of frames) expect(f).not.toMatch(/"dice":\[\d/);
  await guest.getByRole('button', { name: 'Aufdecken' }).click();
  await expect(host.getByText(/verliert \d Leben|verlierst \d Leben/)).toBeVisible();
  await expect(guest.getByText(/verliert \d Leben|verlierst \d Leben/)).toBeVisible();
  await hostCtx.close(); await ctx.close();
});

test('Alle übrigen Spiele online: Einstieg und ein gültiger Zug mit Aktualisierung beim anderen', async ({ browser }) => {
  const { host, hostCtx, link } = await hostLobby(browser, 'kingscup');
  const { page: guest, ctx } = await joinByLink(browser, link, 'Gustav');
  const { page: third, ctx: ctx3 } = await joinByLink(browser, link, 'Tara');
  accept(host);
  await expect(host.getByTestId('lobby-players')).toContainText('Tara');

  const startGame = async (id: string) => {
    await host.getByLabel('Spiel wählen').selectOption(id);
    await expect(guest.getByText('Aktive Variante:').first()).toBeVisible();
    await host.getByTestId('start').click();
  };
  const back = async () => {
    await host.getByRole('button', { name: /Runde abbrechen|Anderes Spiel wählen/ }).click();
    await expect(guest.getByText('Warte, bis der Host')).toBeVisible();
  };

  // Busfahrer: private Hand nur beim Spieler
  await startGame('busfahrer');
  await host.getByRole('button', { name: 'Rot', exact: true }).click();
  await expect(host.getByText(/Deine Karte:/)).toBeVisible();
  await expect(guest.getByText(/Hanna lag (richtig|falsch)/)).toBeVisible();
  await expect(guest.getByText('Deine Karten (nur du siehst sie)')).toBeVisible();
  await expect(guest.locator('.hand .pcard:not(.empty)')).toHaveCount(0);
  await back();

  // Ich hab noch nie: Abstimmung, nur Gesamtauswertung, aussetzen möglich
  await startGame('nochnie');
  await guest.getByRole('button', { name: 'Hab ich schon' }).click();
  await expect(host.getByTestId('vote-count')).toContainText('1 von 3');
  await host.getByRole('button', { name: 'Noch nie' }).click();
  await host.getByRole('button', { name: 'Jetzt auswerten' }).click();
  await expect(third.getByTestId('nn-result')).toBeVisible();
  await expect(third.getByTestId('nn-result')).toContainText('Ausgesetzt');
  await back();

  // Wer würde eher
  await startGame('wereher');
  for (const p of [host, guest, third]) await p.getByRole('button', { name: /^Tara/ }).click();
  await expect(guest.getByTestId('we-result')).toBeVisible();
  await expect(host.locator('.result-big')).toHaveText('Tara!');
  await back();

  // 10.000
  await startGame('zehntausend');
  await host.getByRole('button', { name: 'Würfeln', exact: true }).click();
  await expect(guest.locator('.die.roll').first()).toBeVisible();
  await back();

  // Schocken
  await startGame('schocken');
  await host.getByRole('button', { name: 'Würfeln', exact: true }).click();
  await expect(guest.getByText(/Wurf 1\//)).toBeVisible();
  await host.getByRole('button', { name: 'Stehen lassen' }).click();
  await expect(guest.getByText('Gustav würfelt …').or(guest.getByRole('button', { name: 'Würfeln', exact: true }))).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Würfeln', exact: true })).toBeEnabled();

  await hostCtx.close(); await ctx.close(); await ctx3.close();
});

test('Doppelklick erzeugt nur einen Zug', async ({ browser }) => {
  const { host, hostCtx, link } = await hostLobby(browser, 'kingscup');
  const { page: guest, ctx } = await joinByLink(browser, link, 'Gustav');
  await expect(host.getByTestId('lobby-players')).toContainText('Gustav');
  await host.getByTestId('start').click();
  await host.getByRole('button', { name: 'Karte ziehen' }).dblclick();
  await expect(guest.getByText('51 Karten übrig')).toBeVisible();
  await guest.waitForTimeout(500);
  await expect(guest.getByText('51 Karten übrig')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Karte ziehen' })).toBeEnabled();
  await hostCtx.close(); await ctx.close();
});

test('Werwolf online: fünf Geräte, jede Person sieht nur die eigene Rolle, Nacht läuft synchron', async ({ browser }) => {
  const { host, hostCtx, link } = await hostLobby(browser, 'werwolf');
  const pages: Page[] = [host];
  const ctxs = [hostCtx];
  const frames: string[][] = [[]];
  for (const n of ['Bo', 'Cem', 'Dana', 'Emil']) {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    const f: string[] = [];
    pg.on('websocket', (ws) => ws.on('framereceived', (fr) => f.push(String(fr.payload))));
    await pg.goto(link);
    await pg.getByLabel('Dein Name').fill(n);
    await pg.getByRole('button', { name: 'Beitreten' }).click();
    pages.push(pg); ctxs.push(ctx); frames.push(f);
  }
  await expect(host.getByTestId('lobby-players')).toContainText('Emil');
  await host.getByTestId('start').click();

  const roles: string[] = [];
  for (const pg of pages) {
    await pg.getByTestId('role-hidden').click();
    roles.push((await pg.getByTestId('role-card').getAttribute('data-role'))!);
    await pg.getByRole('button', { name: 'Ich bin bereit' }).click();
  }
  expect(roles.filter((r) => r === 'werwolf')).toHaveLength(1);
  await expect(host.getByTestId('ww-announce')).toContainText('Die Nacht bricht herein');

  // Datenschutz: Nicht-Wölfe empfangen keine fremden Rollen
  for (let i = 1; i < pages.length; i++) {
    if (roles[i] === 'werwolf') continue;
    for (const f of frames[i].filter((x) => x.startsWith('42["room"') && x.includes('"phase"'))) {
      const snap = JSON.parse(f.slice(2))[1];
      const known = (snap.view.roles as (string | null)[]).filter((r) => r !== null);
      expect(known).toEqual([roles[i]]);
      expect(snap.view.wolfVotes).toBeNull();
      if (snap.view.phase === 'night') expect(snap.gameStatus.actor).toBeNull();
    }
  }

  // Nacht durchspielen: jede Person handelt auf dem eigenen Gerät
  for (let round = 0; round < 12; round++) {
    if (await host.getByTestId('ww-announce').textContent().then((t) => t!.includes('Es wird Morgen'))) break;
    for (const pg of pages) {
      const heading = pg.locator('.ww-body .h2').first();
      if (!(await heading.isVisible().catch(() => false))) continue;
      const nothing = pg.getByRole('button', { name: 'Nichts tun' });
      if (await nothing.isVisible()) { await nothing.click(); continue; }
      const weiter = pg.getByRole('button', { name: 'Weiter', exact: true });
      if (await weiter.isVisible()) { await weiter.click(); continue; }
      const opt = pg.locator('.ww-pick:not(.on)').filter({ hasNotText: '(du)' }).first();
      if (await opt.isVisible().catch(() => false)) await opt.click();
    }
    await host.waitForTimeout(300);
  }
  for (const pg of pages) await expect(pg.getByTestId('ww-announce')).toContainText('Es wird Morgen');
  for (let i = 1; i < pages.length; i++) {
    for (const f of frames[i].filter((x) => x.startsWith('42["room"') && x.includes('"phase":"night"'))) {
      const snap = JSON.parse(f.slice(2))[1];
      expect(snap.gameStatus.actor).toBeNull();
      if (roles[i] !== 'werwolf' && snap.view.alive[i]) expect(snap.view.wolfVotes).toBeNull();
      if (roles[i] !== 'hexe' && roles[i] !== 'werwolf' && snap.view.alive[i]) expect(snap.view.wolfTarget).toBeNull();
    }
  }

  // Reload: zurück im Spiel mit derselben Rolle
  await pages[2].reload();
  await expect(pages[2].getByTestId('ww-announce')).toContainText('Es wird Morgen');
  await host.getByRole('button', { name: 'Weiter zum Tag' }).click();
  await expect(pages[3].getByText(/Wer wird Hauptmann|war der Jäger|gewinnt/).first()).toBeVisible();
  for (const c of ctxs) await c.close();
});

test('Werwolf online mit Spielleitung: Host spielt nicht mit und sieht alle Rollen', async ({ browser }) => {
  const { host, hostCtx, link } = await hostLobby(browser, 'werwolf');
  const ctxs = [hostCtx];
  const players: Page[] = [];
  for (const n of ['Bo', 'Cem', 'Dana', 'Emil', 'Fe']) {
    const { page, ctx } = await joinByLink(browser, link, n);
    players.push(page); ctxs.push(ctx);
  }
  await expect(host.getByTestId('lobby-players')).toContainText('Fe');
  await host.getByText('Variante anpassen').click();
  await host.getByRole('button', { name: /Eine Person als Spielleitung/ }).click();
  await host.getByTestId('start').click();
  await expect(host.getByText('Alle Rollen im Überblick')).toBeVisible();
  await expect(host.locator('.ww-vil')).toHaveCount(5);
  await expect(host.locator('.ww-vil').filter({ hasText: 'Hanna' })).toHaveCount(0);
  for (const pg of players) await pg.getByRole('button', { name: 'Ich bin bereit' }).click();
  await expect(host.getByText('5 von 5 sind bereit')).toBeVisible();
  await host.getByRole('button', { name: 'Erste Nacht beginnen' }).click();
  await expect(players[0].getByTestId('ww-announce')).toContainText('Die Nacht bricht herein');
  await expect(host.getByText('Vorlesen:')).toBeVisible();
  for (const c of ctxs) await c.close();
});
