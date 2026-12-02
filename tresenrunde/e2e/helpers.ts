import { expect, type Browser, type Page } from '@playwright/test';
import { scoreSelection } from '../shared/games/zehntausend';

export async function setupLocal(page: Page, id: string, names = ['Alex', 'Bo', 'Cem']) {
  await page.goto(`/spiel/${id}`);
  await page.locator('.modes').getByRole('listitem').filter({ hasText: 'Auf einem Handy' }).click();
  // Vorhandene Namen leeren
  while (await page.getByRole('button', { name: /entfernen$/ }).count()) await page.getByRole('button', { name: /entfernen$/ }).first().click();
  for (const n of names) {
    await page.getByLabel('Neuer Name').fill(n);
    await page.getByRole('button', { name: 'Hinzufügen' }).click();
  }
}
export async function startLocal(page: Page) {
  await page.getByRole('button', { name: 'Spiel starten' }).click();
}
/** Lokal: Weitergabebildschirm bestätigen, falls sichtbar. */
export async function passIfNeeded(page: Page) {
  const gate = page.getByTestId('pass-gate');
  if (await gate.isVisible()) await gate.getByRole('button', { name: /zeigen$/ }).click();
}

export async function diceValues(page: Page): Promise<number[]> {
  const labels = await page.locator('button.die').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  return labels.map((l) => Number(/Würfel (\d)/.exec(l)?.[1]));
}
export function bestKeep(dice: number[]): number[] {
  let best: number[] = []; let bestPts = -1;
  for (let m = 1; m < 1 << dice.length; m++) {
    const idx = dice.map((_, i) => i).filter((i) => m & (1 << i));
    const p = scoreSelection(idx.map((i) => dice[i]));
    if (p !== null && p > bestPts) { bestPts = p; best = idx; }
  }
  return best;
}

export async function hostLobby(browser: Browser, gameId: string, hostName = 'Hanna') {
  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  await host.goto(`/spiel/${gameId}/hosten`);
  await host.getByLabel('Dein Name').fill(hostName);
  await host.getByRole('button', { name: 'Lobby erstellen' }).click();
  await expect(host.getByTestId('lobby-code')).toBeVisible();
  const code = (await host.getByTestId('lobby-code').textContent())!.trim();
  const link = await host.getByTestId('invite-link').inputValue();
  return { hostCtx, host, code, link };
}
export async function joinByLink(browser: Browser, link: string, name: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(link);
  await page.getByLabel('Dein Name').fill(name);
  await page.getByRole('button', { name: 'Beitreten' }).click();
  return { ctx, page };
}
