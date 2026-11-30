import { WER_EHER } from '../content';
import { pickIndex, shuffle } from '../rng';
import { DEFAULT_CONFIG, type WerEherConfig } from '../rules';
import { clone, fail, type GameDef, type Mode } from '../types';

export interface WerEherState {
  names: string[];
  config: WerEherConfig;
  mode: Mode;
  order: number[];
  ptr: number;
  question: string | null;
  round: number;
  phase: 'vote' | 'result' | 'over';
  votes: (number | null)[];
  result: { counts: number[]; tied: number[]; chosen: number; byLot: boolean } | null;
  titles: number[];
  history: { question: string; chosen: number }[];
}
export type WerEherAction =
  | { type: 'vote'; target: number } | { type: 'close' }
  | { type: 'result'; targets: number[] } | { type: 'next' } | { type: 'skip' } | { type: 'end' };

function advance(n: WerEherState) {
  if (n.round >= n.config.rounds || n.ptr >= n.order.length) { n.phase = 'over'; n.question = null; return; }
  n.question = WER_EHER[n.order[n.ptr++]];
  n.phase = 'vote';
  n.votes = n.names.map(() => null);
  n.result = null;
}

/** Gemeinsame Auflösung: meiste Stimmen gewinnt, Gleichstand entscheidet sichtbar das Los. */
function resolve(n: WerEherState, counts: number[], rng: () => number) {
  const max = Math.max(...counts);
  if (max <= 0) fail('Es wurde noch niemand gewählt.');
  const tied = counts.map((c, i) => (c === max ? i : -1)).filter((i) => i >= 0);
  const chosen = tied.length === 1 ? tied[0] : tied[pickIndex(rng, tied.length)];
  n.result = { counts, tied, chosen, byLot: tied.length > 1 };
  n.titles[chosen]++;
  n.history.push({ question: n.question!, chosen });
  n.round++;
  n.phase = 'result';
}

export const wereher: GameDef<WerEherState, WerEherAction, WerEherConfig> = {
  id: 'wereher',
  defaultConfig: DEFAULT_CONFIG.wereher,
  setup(names, config, mode, rng) {
    const s: WerEherState = {
      names, config, mode, order: shuffle(WER_EHER.map((_, i) => i), rng), ptr: 0, question: null, round: 0,
      phase: 'vote', votes: [], result: null, titles: names.map(() => 0), history: [],
    };
    advance(s);
    return s;
  },
  action(s, seat, a, ctx) {
    if (s.phase === 'over') fail('Die Runde ist vorbei.');
    const n = clone(s);
    const valid = (t: number) => Number.isInteger(t) && t >= 0 && t < s.names.length;
    switch (a.type) {
      case 'vote': {
        if (s.mode === 'local') fail('Lokal tragt ihr das Ergebnis direkt ein.');
        if (s.phase !== 'vote') fail('Die Abstimmung ist schon ausgewertet.');
        if (!valid(a.target)) fail('Diese Person gibt es nicht.');
        n.votes[seat] = a.target;
        if (n.votes.every((v) => v !== null)) {
          const counts = n.names.map((_, i) => n.votes.filter((v) => v === i).length);
          resolve(n, counts, ctx.rng);
        }
        return n;
      }
      case 'close': {
        if (!ctx.isHost) fail('Nur der Host kann auswerten.');
        if (s.phase !== 'vote') fail('Schon ausgewertet.');
        const counts = n.names.map((_, i) => n.votes.filter((v) => v === i).length);
        resolve(n, counts, ctx.rng);
        return n;
      }
      case 'result': {
        if (s.mode !== 'local') fail('Online wird abgestimmt.');
        if (s.phase !== 'vote') fail('Ergebnis steht schon fest.');
        const t = [...new Set(a.targets)];
        if (!t.length || !t.every(valid)) fail('Wähle mindestens eine Person.');
        resolve(n, n.names.map((_, i) => (t.includes(i) ? 1 : 0)), ctx.rng);
        return n;
      }
      case 'next':
        if (!ctx.isHost) fail('Nur der Host schaltet weiter.');
        if (s.phase !== 'result') fail('Erst das Ergebnis festhalten.');
        advance(n);
        return n;
      case 'skip':
        if (!ctx.isHost) fail('Nur der Host kann überspringen.');
        if (s.phase !== 'vote') fail('Ergebnis steht schon.');
        advance(n);
        return n;
      case 'end':
        if (!ctx.isHost) fail('Nur der Host beendet die Runde.');
        n.phase = 'over'; n.question = null;
        return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const { votes, order, ...rest } = s;
    return {
      ...rest, mySeat: seat,
      myVote: seat === null ? null : votes[seat] ?? null,
      voted: votes.map((v) => v !== null),
    };
  },
  status(s) {
    if (s.phase === 'over') return { actor: null, privateFor: null, over: true, hint: 'Runde vorbei' };
    return { actor: null, privateFor: null, over: false, hint: s.phase === 'vote' ? (s.mode === 'local' ? 'Zeigt alle gleichzeitig auf eine Person' : 'Alle stimmen ab') : 'Ergebnis' };
  },
};
export type WerEherView = Omit<WerEherState, 'votes' | 'order'> & { mySeat: number | null; myVote: number | null; voted: boolean[] };
