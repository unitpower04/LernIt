import { die } from '../rng';
import { DEFAULT_CONFIG, type SchockenConfig } from '../rules';
import { clone, fail, type GameDef } from '../types';

export type Category = 'schockaus' | 'schock' | 'general' | 'strasse' | 'zahl';
/** Bewertung eines Wurfs (3 Würfel). Höhere strength ist besser. */
export function evaluate(dice: number[]): { cat: Category; strength: number; deckel: number; label: string } {
  const d = dice.slice().sort((a, b) => b - a);
  const ones = d.filter((x) => x === 1).length;
  if (ones === 3) return { cat: 'schockaus', strength: 1000, deckel: Infinity, label: 'Schock aus' };
  if (ones === 2) return { cat: 'schock', strength: 900 + d[0], deckel: d[0], label: `Schock ${d[0]}` };
  if (d[0] === d[1] && d[1] === d[2]) return { cat: 'general', strength: 800 + d[0], deckel: 3, label: `General (${d[0]}er)` };
  if (d[0] - d[1] === 1 && d[1] - d[2] === 1) return { cat: 'strasse', strength: 700 + d[0], deckel: 2, label: `Straße ${d[2]}-${d[1]}-${d[0]}` };
  const num = d[0] * 100 + d[1] * 10 + d[2];
  return { cat: 'zahl', strength: num, deckel: 1, label: String(num) };
}

export interface SchockResult { seat: number; dice: number[]; throws: number; label: string; strength: number }
export interface SchockState {
  names: string[];
  config: SchockenConfig;
  deckel: number[];
  pool: number;
  order: number[];
  idx: number;
  limit: number | null;
  dice: number[];
  throws: number;
  results: SchockResult[];
  lastRound: null | { results: SchockResult[]; winner: number; loser: number; amount: number; text: string };
  roundNo: number;
  phase: 'play' | 'over';
  loser: number | null;
}
export type SchockAction = { type: 'roll'; hold?: number[] } | { type: 'stand' };

/** Platz 0 = bester Wurf. Gleichstand: weniger Würfe gewinnt, dann wer früher geworfen hat. */
export function rankResults(results: SchockResult[]): SchockResult[] {
  return results
    .map((r, order) => ({ r, order }))
    .sort((a, b) => b.r.strength - a.r.strength || a.r.throws - b.r.throws || a.order - b.order)
    .map((x) => x.r);
}

function participants(s: SchockState): number[] {
  return s.pool > 0 ? s.names.map((_, i) => i) : s.names.map((_, i) => i).filter((i) => s.deckel[i] > 0);
}

function startRound(s: SchockState, opener: number) {
  const p = participants(s);
  const start = p.includes(opener) ? p.indexOf(opener) : 0;
  s.order = [...p.slice(start), ...p.slice(0, start)];
  s.idx = 0; s.limit = null; s.dice = []; s.throws = 0; s.results = []; s.roundNo++;
}

function finishTurn(s: SchockState) {
  const seat = s.order[s.idx];
  const ev = evaluate(s.dice);
  s.results.push({ seat, dice: s.dice.slice().sort((a, b) => b - a), throws: s.throws, label: ev.label, strength: ev.strength });
  if (s.idx === 0) s.limit = s.throws; // Der Eröffner legt die Wurfzahl fest.
  s.idx++;
  s.dice = []; s.throws = 0;
  if (s.idx >= s.order.length) evaluateRound(s);
}

function evaluateRound(s: SchockState) {
  const ranked = rankResults(s.results);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const ev = evaluate(best.dice);
  const total = s.config.deckel;
  let amount: number;
  let text: string;
  if (ev.cat === 'schockaus') {
    amount = total - s.deckel[worst.seat];
    s.deckel = s.deckel.map((_, i) => (i === worst.seat ? total : 0));
    s.pool = 0;
    text = `${s.names[best.seat]} wirft Schock aus – ${s.names[worst.seat]} bekommt alle Deckel.`;
  } else if (s.pool > 0) {
    amount = Math.min(ev.deckel, s.pool);
    s.pool -= amount;
    s.deckel[worst.seat] += amount;
    text = `${s.names[worst.seat]} bekommt ${amount} Deckel aus der Mitte (${ev.label} von ${s.names[best.seat]}).`;
  } else {
    amount = Math.min(ev.deckel, s.deckel[best.seat]);
    s.deckel[best.seat] -= amount;
    s.deckel[worst.seat] += amount;
    text = `${s.names[best.seat]} gibt ${amount} Deckel an ${s.names[worst.seat]} (${ev.label}).`;
  }
  s.lastRound = { results: ranked, winner: best.seat, loser: worst.seat, amount, text };
  const holder = s.deckel.findIndex((d) => d === total);
  if (holder >= 0) { s.phase = 'over'; s.loser = holder; return; }
  startRound(s, worst.seat);
}

export const schocken: GameDef<SchockState, SchockAction, SchockenConfig> = {
  id: 'schocken',
  defaultConfig: DEFAULT_CONFIG.schocken,
  setup(names, config) {
    const s: SchockState = {
      names, config, deckel: names.map(() => 0), pool: config.deckel, order: [], idx: 0, limit: null,
      dice: [], throws: 0, results: [], lastRound: null, roundNo: 0, phase: 'play', loser: null,
    };
    startRound(s, 0);
    return s;
  },
  action(s, seat, a, ctx) {
    if (s.phase === 'over') fail('Das Spiel ist vorbei.');
    const cur = s.order[s.idx];
    if (seat !== cur) fail(`${s.names[cur]} ist dran.`);
    const n = clone(s);
    const max = n.limit ?? 3;
    if (a.type === 'roll') {
      if (n.throws >= max) fail(`Mehr als ${max} Würfe sind in dieser Runde nicht erlaubt.`);
      const hold = [...new Set(a.hold ?? [])];
      if (n.throws === 0) {
        if (hold.length) fail('Beim ersten Wurf werden alle drei Würfel geworfen.');
        n.dice = [die(ctx.rng), die(ctx.rng), die(ctx.rng)];
      } else {
        if (hold.some((i) => !Number.isInteger(i) || i < 0 || i > 2)) fail('Ungültige Würfelauswahl.');
        if (hold.length >= 3) fail('Mindestens ein Würfel muss neu geworfen werden.');
        n.dice = n.dice.map((v, i) => (hold.includes(i) ? v : die(ctx.rng)));
      }
      n.throws++;
      if (n.throws >= max) finishTurn(n);
      return n;
    }
    if (a.type === 'stand') {
      if (n.throws === 0) fail('Erst mindestens einmal würfeln.');
      finishTurn(n);
      return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) { return { ...s, mySeat: seat }; },
  status(s) {
    if (s.phase === 'over') return { actor: null, privateFor: null, over: true, hint: 'Spiel vorbei' };
    const cur = s.order[s.idx];
    return { actor: cur, privateFor: null, over: false, hint: `${s.names[cur]} würfelt` };
  },
};
export type SchockView = SchockState & { mySeat: number | null };
