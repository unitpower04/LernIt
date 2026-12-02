import { expect, test } from '@playwright/test';
import { bestKeep, diceValues, passIfNeeded, setupLocal, startLocal } from './helpers';
import { scoreSelection } from '../shared/games/zehntausend';

test('Startseite zeigt acht Spiele und Beitreten-Einstieg', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.gcard')).toHaveCount(8);
  await expect(page.getByRole('link', { name: /Lobby beitreten/ }).first()).toBeVisible();
  await page.getByTestId('game-maexchen').click();
  for (const t of ['Auf einem Handy', 'Lobby hosten', 'Lobby beitreten']) await expect(page.getByRole('listitem').filter({ hasText: t })).toBeVisible();
  await expect(page.getByText('Aktive Variante:')).toBeVisible();
});

test('Mindestzahl wird geprüft, Namen lassen sich ändern', async ({ page }) => {
  await setupLocal(page, 'wereher', ['Alex', 'Bo']);
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeDisabled();
  await page.getByLabel('Name 2').fill('Bea');
  await page.getByLabel('Neuer Name').fill('Cem');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await startLocal(page);
  await expect(page.getByTestId('question')).toBeVisible();
});

test('Kings Cup lokal: Hausregel, Karten bis zum vierten König', async ({ page }) => {
  await setupLocal(page, 'kingscup');
  await page.getByLabel('Titel Sieben').fill('Hausregel Sieben');
  await page.getByRole('button', { name: 'Als Hausregel speichern' }).click();
  await startLocal(page);
  for (let i = 0; i < 52; i++) {
    if (await page.getByText(/Runde vorbei!/).isVisible()) break;
    await page.getByRole('button', { name: 'Karte ziehen' }).click();
    await expect(page.getByTestId('kc-rule')).toBeVisible();
  }
  await expect(page.getByText(/Runde vorbei!/)).toBeVisible();
  await page.getByRole('button', { name: 'Revanche' }).click();
  await expect(page.getByRole('button', { name: 'Karte ziehen' })).toBeEnabled();
  // Hausregel wird beim nächsten Mal geladen
  await page.goto('/spiel/kingscup/lokal');
  await expect(page.getByLabel('Titel Sieben')).toHaveValue('Hausregel Sieben');
});

/** Führt auf einer Seite alle sichtbaren Werwolf-Nachtaktionen aus (eine Wahl pro Rolle). */
async function wwActions(page: import('@playwright/test').Page) {
  const pick = async (heading: RegExp) => {
    const block = page.locator('.stack', { has: page.getByText(heading) }).last();
    if (await block.isVisible().catch(() => false)) {
      const opt = block.locator('.ww-pick:not(.on)').filter({ hasNotText: '(du)' }).first();
      if (await opt.isVisible().catch(() => false)) await opt.click();
    }
  };
  if (await page.getByText(/Amor: Wähle zwei Verliebte/).isVisible()) {
    const picks = page.locator('.ww-pick');
    await picks.nth(0).click(); await picks.nth(1).click();
    await page.getByRole('button', { name: 'Pfeil abschießen' }).click();
  }
  await pick(/Heiler: Wen schützt du/);
  if (await page.getByText(/Seherin: Wessen Rolle/).isVisible() && !(await page.getByTestId('seer-result').isVisible())) await pick(/Seherin: Wessen Rolle/);
  await pick(/Werwölfe: Wer wird euer Opfer/);
  const nothing = page.getByRole('button', { name: 'Nichts tun' });
  if (await nothing.isVisible()) await nothing.click();
}

test('Werwolf auf einem Handy (App erzählt): Rollen weitergeben, Nacht, Morgen, Tag', async ({ page }) => {
  await setupLocal(page, 'werwolf', ['Alex', 'Bo', 'Cem', 'Dana', 'Emil']);
  await startLocal(page);
  for (let i = 0; i < 5; i++) {
    await passIfNeeded(page);
    await page.getByTestId('role-hidden').click();
    await expect(page.getByTestId('role-card')).toBeVisible();
    await page.getByRole('button', { name: /Verstanden/ }).click();
  }
  // Zwei Runden reihum weitergeben
  for (let i = 0; i < 10; i++) {
    await passIfNeeded(page);
    await wwActions(page);
    await page.getByRole('button', { name: /Fertig – Handy weitergeben/ }).click();
  }
  await expect(page.getByTestId('ww-announce')).toContainText('Es wird Morgen');
  await page.getByRole('button', { name: 'Weiter zum Tag' }).click();
  // Ggf. Jäger-Schuss
  if (await page.getByText(/war der Jäger/).first().isVisible()) await page.locator('.ww-pick').first().click();
  await expect(page.getByText('Wer wird Hauptmann?').or(page.getByText(/Das Dorf gewinnt|Werwölfe gewinnen/))).toBeVisible();
  if (await page.getByText('Wer wird Hauptmann?').isVisible()) {
    await page.locator('.ww-pick').first().click();
    await expect(page.getByText(/Wer wird verurteilt/)).toBeVisible();
    await page.locator('.ww-pick').first().click();
    await expect(page.getByRole('button', { name: 'Die Nacht beginnt' }).or(page.getByText(/Jäger|Hauptmann/).first())).toBeVisible();
  }
});

test('Werwolf auf einem Handy mit Spielleitung', async ({ page }) => {
  await setupLocal(page, 'werwolf', ['Alex', 'Bo', 'Cem', 'Dana', 'Emil']);
  await page.getByRole('button', { name: /Eine Person als Spielleitung/ }).click();
  await startLocal(page);
  for (let i = 0; i < 5; i++) {
    await passIfNeeded(page);
    await page.getByTestId('role-hidden').click();
    await page.getByRole('button', { name: /Verstanden/ }).click();
  }
  await expect(page.getByTestId('pass-gate')).toContainText('die Spielleitung');
  await passIfNeeded(page);
  await expect(page.locator('.ww-vil')).toHaveCount(5);
  await expect(page.locator('.ww-vil .ww-r').first()).toBeVisible(); // Spielleitung sieht alle Rollen
  await page.getByRole('button', { name: 'Erste Nacht beginnen' }).click();
  for (let i = 0; i < 8 && !(await page.getByText('Es wird Morgen').isVisible()); i++) {
    await wwActions(page);
    await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await expect(page.getByTestId('ww-announce')).toContainText('Es wird Morgen');
});

test('10.000 lokal: komplette Partie bis zum Ergebnis', async ({ page }) => {
  await setupLocal(page, 'zehntausend', ['Alex', 'Bo']);
  await page.getByLabel('Zielmarke').fill('1500');
  await startLocal(page);
  for (let i = 0; i < 400; i++) {
    if (await page.getByText(/gewinnt!|gewinnen!/).isVisible()) break;
    const roll = page.getByRole('button', { name: 'Würfeln', exact: true });
    if (await roll.isVisible()) { await roll.click(); continue; }
    const dice = await diceValues(page);
    const keep = bestKeep(dice);
    const turn = Number((await page.getByTestId('zt-turn').textContent())!.replace(/\./g, ''));
    for (const k of keep) await page.locator('button.die').nth(k).click();
    const total = turn + scoreSelection(keep.map((k) => dice[k]))!;
    if (total >= 350) await page.getByRole('button', { name: /^Sichern/ }).click();
    else await page.getByRole('button', { name: /^Weiterwürfeln/ }).click();
  }
  await expect(page.getByText(/gewinnt!|gewinnen!/)).toBeVisible();
});

test('Schocken lokal: komplette Partie bis ein Verlierer feststeht', async ({ page }) => {
  await setupLocal(page, 'schocken', ['Alex', 'Bo', 'Cem']);
  await startLocal(page);
  for (let i = 0; i < 1500; i++) {
    if (await page.getByText(/verloren!/).isVisible()) break;
    const stand = page.getByRole('button', { name: 'Stehen lassen' });
    if (await stand.isVisible()) await stand.click();
    else await page.getByRole('button', { name: 'Würfeln', exact: true }).click();
  }
  await expect(page.getByText(/hat alle 13 Deckel – verloren!/)).toBeVisible();
});

test('Mäxchen lokal: Weitergabe verdeckt den Wurf', async ({ page }) => {
  await setupLocal(page, 'maexchen');
  await startLocal(page);
  await page.getByRole('button', { name: 'Verdeckt würfeln' }).click();
  await expect(page.getByTestId('pass-gate')).toContainText('Alex');
  await expect(page.getByTestId('maex-private')).toHaveCount(0);
  await passIfNeeded(page);
  await expect(page.getByTestId('maex-private')).toBeVisible();
  await page.locator('[data-testid=maex-private] button.btn').first().click();
  await expect(page.getByRole('button', { name: 'Aufdecken' })).toBeVisible();
  await expect(page.getByTestId('maex-private')).toHaveCount(0);
  await page.getByRole('button', { name: 'Aufdecken' }).click();
  await expect(page.getByText(/verliert \d Leben/)).toBeVisible();
});

test('Busfahrer lokal: Weitergabe, Frage, Ergebnis', async ({ page }) => {
  await setupLocal(page, 'busfahrer', ['Alex', 'Bo']);
  await startLocal(page);
  await expect(page.getByTestId('pass-gate')).toContainText('Alex');
  await passIfNeeded(page);
  await page.getByRole('button', { name: 'Rot', exact: true }).click();
  await expect(page.getByText(/Richtig!|Falsch – 1 Punkt/)).toBeVisible();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByTestId('pass-gate')).toContainText('Bo');
});

test('Ich hab noch nie lokal: weiter und überspringen', async ({ page }) => {
  await setupLocal(page, 'nochnie', ['Alex', 'Bo']);
  await startLocal(page);
  const first = await page.getByTestId('statement').textContent();
  await page.getByRole('button', { name: 'Überspringen' }).click();
  await expect(page.getByTestId('statement')).not.toHaveText(first!);
  await page.getByRole('button', { name: 'Nächste Aussage' }).click();
  await expect(page.getByText('Aussage 2 von')).toBeVisible();
});

test('Wer würde eher lokal: Ergebnis mit Gleichstand per Los', async ({ page }) => {
  await setupLocal(page, 'wereher');
  await startLocal(page);
  await page.getByRole('button', { name: 'Alex', exact: true }).click();
  await page.getByRole('button', { name: 'Bo', exact: true }).click();
  await page.getByRole('button', { name: 'Ergebnis eintragen' }).click();
  await expect(page.getByText(/Gleichstand zwischen Alex, Bo/)).toBeVisible();
  await page.getByRole('button', { name: 'Nächste Frage' }).click();
  await expect(page.getByText('Frage 2 von')).toBeVisible();
});
