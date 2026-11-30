import { die } from '../rng';
import { DEFAULT_CONFIG, type ZehntausendConfig } from '../rules';
import { clone, fail, type GameDef } from '../types';

/**
 * Hausvariante 10.000 (Wertung nur innerhalb EINES Wurfs):
 * Eins = 100, Fünf = 50; Dreierpasch = Augen × 100, drei Einsen = 1000;
 * jeder weitere gleiche Würfel verdoppelt (4 gleiche = ×2, 5 = ×4, 6 = ×8);
 * Straße 1–6 = 1500 und drei Paare = 1500 (nur mit allen sechs Würfeln eines Wurfs).
 */
export function scoreSelection(values: number[]): number | null {
  if (values.length === 0) return null;
  const counts = [0, 0, 0, 0, 0, 0, 0];
  values.forEach((v) => counts[v]++);
  const options: number[] = [];
  if (values.length === 6) {
    if ([1, 2, 3, 4, 5, 6].every((f) => counts[f] === 1)) options.push(1500);
    if (counts.filter((c) => c === 2).length === 3) options.push(1500);
  }
  let pts = 0;
  let ok = true;
  for (let f = 1; f <= 6; f++) {
    const c = counts[f];
    if (c === 0) continue;
    if (c >= 3) pts += (f === 1 ? 1000 : f * 100) * 2 ** (c - 3);
    else if (f === 1) pts += 100 * c;
    else if (f === 5) pts += 50 * c;
    else ok = false;
  }
  if (ok) options.push(pts);
  return options.length ? Math.max(...options) : null;
}

/** Gibt es in diesem Wurf überhaupt wertende Würfel? */
export function hasScoring(values: number[]): boolean {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  values.forEach((v) => counts[v]++);
  if (counts[1] || counts[5]) return true;
  if (counts.some((c) => c >= 3)) return true;
  return scoreSelection(values) !== null;
}

export interface ZtState {
  names: string[];
  config: ZehntausendConfig;
  scores: number[];
  turn: number;
  phase: 'start' | 'rolled' | 'over';
  dice: number[];
  turnPoints: number;
  setAside: number[];
  last: null | { kind: 'bust' | 'bank'; seat: number; points: number; dice: number[] };
  finalBy: number | null;
  winners: number[];
  rolls: number;
}
export type ZtAction = { type: 'roll'; keep?: number[] } | { type: 'bank'; keep: number[] };

function takeSelection(s: ZtState, keep: number[] | undefined): number {
  const k = [...new Set(keep ?? [])];
  if (!k.length) fail('Lege mindestens einen wertenden Würfel zur Seite.');
  if (k.some((i) => !Number.isInteger(i) || i < 0 || i >= s.dice.length)) fail('Ungültige Würfelauswahl.');
  const vals = k.map((i) => s.dice[i]);
  const pts = scoreSelection(vals);
  if (pts === null) fail('Diese Auswahl wertet nicht – nur Einsen, Fünfen und Kombinationen zählen.');
  s.setAside.push(...vals);
  s.dice = s.dice.filter((_, i) => !k.includes(i));
  return pts;
}

function endTurn(s: ZtState) {
  s.turnPoints = 0;
  s.dice = [];
  s.setAside = [];
  s.phase = 'start';
  const next = (s.turn + 1) % s.names.length;
  if (s.finalBy !== null && next === s.finalBy) {
    const max = Math.max(...s.scores);
    s.winners = s.scores.map((v, i) => (v === max ? i : -1)).filter((i) => i >= 0);
    s.phase = 'over';
    return;
  }
  s.turn = next;
}

export const zehntausend: GameDef<ZtState, ZtAction, ZehntausendConfig> = {
  id: 'zehntausend',
  defaultConfig: DEFAULT_CONFIG.zehntausend,
  setup(names, config) {
    return {
      names, config, scores: names.map(() => 0), turn: 0, phase: 'start', dice: [], turnPoints: 0,
      setAside: [], last: null, finalBy: null, winners: [], rolls: 0,
    };
  },
  action(s, seat, a, ctx) {
    if (s.phase === 'over') fail('Das Spiel ist vorbei.');
    if (seat !== s.turn) fail(`${s.names[s.turn]} ist dran.`);
    const n = clone(s);
    if (a.type === 'roll') {
      if (s.phase === 'rolled') n.turnPoints += takeSelection(n, a.keep);
      else if (a.keep?.length) fail('Erst würfeln, dann auswählen.');
      const count = n.phase === 'start' || n.dice.length === 0 ? 6 : n.dice.length;
      if (count === 6) n.setAside = [];
      n.dice = Array.from({ length: count }, () => die(ctx.rng));
      n.phase = 'rolled';
      n.rolls++;
      if (!hasScoring(n.dice)) {
        n.last = { kind: 'bust', seat, points: n.turnPoints, dice: n.dice.slice() };
        endTurn(n);
      }
      return n;
    }
    if (a.type === 'bank') {
      if (s.phase !== 'rolled') fail('Erst würfeln – sichern geht nur nach einem wertenden Wurf.');
      const total = n.turnPoints + takeSelection(n, a.keep);
      if (total < n.config.minBank) fail(`Sichern erst ab ${n.config.minBank} Punkten im Zug.`);
      n.scores[seat] += total;
      n.last = { kind: 'bank', seat, points: total, dice: [] };
      if (n.config.finalRound && n.finalBy === null && n.scores[seat] >= n.config.target) n.finalBy = seat;
      if (!n.config.finalRound && n.scores[seat] >= n.config.target) {
        n.winners = [seat]; n.phase = 'over'; return n;
      }
      endTurn(n);
      return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) { return { ...s, mySeat: seat }; },
  status(s) {
    if (s.phase === 'over') return { actor: null, privateFor: null, over: true, hint: 'Spiel vorbei' };
    return { actor: s.turn, privateFor: null, over: false, hint: s.phase === 'start' ? `${s.names[s.turn]} würfelt` : `${s.names[s.turn]} wählt Würfel` };
  },
};
export type ZtView = ZtState & { mySeat: number | null };
