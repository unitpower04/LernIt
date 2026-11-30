import { die } from '../rng';
import { DEFAULT_CONFIG, type MaexchenConfig } from '../rules';
import { clone, fail, type GameDef } from '../types';

/** Wurf als Zahl: höherer Würfel zuerst (6+3 → 63), 1+2 → 21 (Mäxchen). */
export function throwValue(a: number, b: number): number {
  const hi = Math.max(a, b), lo = Math.min(a, b);
  if (hi === 2 && lo === 1) return 21;
  return hi * 10 + lo;
}
/** Rang: Mäxchen > Pasch (66 … 11) > Rest (65 … 31). */
export function rankOf(v: number): number {
  if (v === 21) return 1000;
  const hi = Math.floor(v / 10), lo = v % 10;
  if (hi === lo) return 500 + hi;
  return v;
}
/** Alle gültigen Ansagen von niedrig nach hoch. */
export const ALL_VALUES: number[] = (() => {
  const vals = new Set<number>();
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) vals.add(throwValue(a, b));
  return [...vals].sort((x, y) => rankOf(x) - rankOf(y));
})();
export function valueName(v: number): string {
  if (v === 21) return 'Mäxchen (21)';
  const hi = Math.floor(v / 10), lo = v % 10;
  if (hi === lo) return `${hi}er-Pasch (${v})`;
  return String(v);
}

export interface MaexState {
  names: string[];
  config: MaexchenConfig;
  lives: number[];
  turn: number;
  phase: 'roll' | 'announce' | 'decide' | 'revealed' | 'over';
  dice: [number, number] | null;
  announced: number | null;
  minPrev: number | null;
  decider: number | null;
  reveal: null | { dice: [number, number] | null; value: number | null; announced: number; announcer: number; revealer: number; loser: number; lost: number; believed: boolean };
  log: string[];
  loser: number | null;
}
export type MaexAction =
  | { type: 'roll' } | { type: 'announce'; value: number }
  | { type: 'believe' } | { type: 'reveal' } | { type: 'continue' };

function nextAlive(s: MaexState, from: number): number {
  for (let k = 1; k <= s.names.length; k++) {
    const i = (from + k) % s.names.length;
    if (s.lives[i] > 0) return i;
  }
  return from;
}

function loseLives(s: MaexState, seat: number, amount: number) {
  s.lives[seat] = Math.max(0, s.lives[seat] - amount);
}

export const maexchen: GameDef<MaexState, MaexAction, MaexchenConfig> = {
  id: 'maexchen',
  defaultConfig: DEFAULT_CONFIG.maexchen,
  setup(names, config) {
    return {
      names, config, lives: names.map(() => config.lives), turn: 0, phase: 'roll', dice: null,
      announced: null, minPrev: null, decider: null, reveal: null, log: [], loser: null,
    };
  },
  action(s, seat, a, ctx) {
    const st = maexchen.status(s);
    if (st.over) fail('Das Spiel ist vorbei.');
    if (st.actor !== null && seat !== st.actor) fail(`${s.names[st.actor]} ist dran.`);
    const n = clone(s);
    switch (a.type) {
      case 'roll':
        if (s.phase !== 'roll') fail('Gerade wird nicht gewürfelt.');
        n.dice = [die(ctx.rng), die(ctx.rng)];
        n.phase = 'announce';
        return n;
      case 'announce': {
        if (s.phase !== 'announce') fail('Gerade wird nichts angesagt.');
        if (!ALL_VALUES.includes(a.value)) fail('Diesen Wurf gibt es nicht.');
        if (s.minPrev !== null && rankOf(a.value) <= rankOf(s.minPrev)) fail(`Die Ansage muss höher sein als ${valueName(s.minPrev)}.`);
        n.announced = a.value;
        n.decider = nextAlive(n, n.turn);
        n.phase = 'decide';
        n.log.push(`${n.names[n.turn]} sagt ${valueName(a.value)} an.`);
        return n;
      }
      case 'believe': {
        if (s.phase !== 'decide') fail('Gerade gibt es nichts zu glauben.');
        const d = n.decider!;
        if (n.announced === 21) {
          // Mäxchen lässt sich nicht überbieten: Glauben kostet ein Leben, neue Runde.
          loseLives(n, d, 1);
          n.reveal = { dice: null, value: null, announced: 21, announcer: n.turn, revealer: d, loser: d, lost: 1, believed: true };
          n.log.push(`${n.names[d]} glaubt das Mäxchen und verliert 1 Leben.`);
          n.phase = 'revealed';
          n.turn = d;
          if (n.lives[d] === 0) { n.phase = 'over'; n.loser = d; }
          return n;
        }
        n.log.push(`${n.names[d]} glaubt und muss ${valueName(n.announced!)} überbieten.`);
        n.minPrev = n.announced;
        n.turn = d;
        n.dice = null;
        n.announced = null;
        n.decider = null;
        n.phase = 'roll';
        return n;
      }
      case 'reveal': {
        if (s.phase !== 'decide') fail('Gerade wird nicht aufgedeckt.');
        const d = n.decider!;
        const value = throwValue(n.dice![0], n.dice![1]);
        const truthful = rankOf(value) >= rankOf(n.announced!);
        const loser = truthful ? d : n.turn;
        const lost = n.announced === 21 || value === 21 ? n.config.maexchenLoss : 1;
        loseLives(n, loser, lost);
        n.reveal = { dice: n.dice, value, announced: n.announced!, announcer: n.turn, revealer: d, loser, lost, believed: false };
        n.log.push(`${n.names[d]} deckt auf: ${valueName(value)} – ${n.names[loser]} verliert ${lost} Leben.`);
        n.turn = loser;
        n.phase = 'revealed';
        if (n.lives[loser] === 0) { n.phase = 'over'; n.loser = loser; }
        return n;
      }
      case 'continue':
        if (s.phase !== 'revealed') fail('Gerade gibt es nichts zu bestätigen.');
        n.phase = 'roll';
        n.dice = null; n.announced = null; n.minPrev = null; n.decider = null;
        return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const { dice, ...rest } = s;
    // Der verdeckte Wurf geht nur an die würfelnde Person – solange angesagt wird.
    const myRoll = seat !== null && seat === s.turn && s.phase === 'announce' ? dice : null;
    return { ...rest, mySeat: seat, myRoll };
  },
  status(s) {
    const t = s.names[s.turn];
    switch (s.phase) {
      case 'roll': return { actor: s.turn, privateFor: null, over: false, hint: `${t} würfelt verdeckt` };
      case 'announce': return { actor: s.turn, privateFor: s.turn, over: false, hint: `${t} sagt an` };
      case 'decide': return { actor: s.decider, privateFor: null, over: false, hint: `${s.names[s.decider!]}: glauben oder aufdecken?` };
      case 'revealed': return { actor: s.turn, privateFor: null, over: false, hint: `${t} beginnt die nächste Runde` };
      default: return { actor: null, privateFor: null, over: true, hint: 'Spiel vorbei' };
    }
  },
};
export type MaexView = Omit<MaexState, 'dice'> & { mySeat: number | null; myRoll: [number, number] | null };
