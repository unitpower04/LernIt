import { NOCH_NIE, type Statement } from '../content';
import { shuffle } from '../rng';
import { DEFAULT_CONFIG, type NochNieConfig } from '../rules';
import { clone, fail, type GameDef, type Mode } from '../types';

export type Vote = 'yes' | 'no' | 'pass';
export interface NochNieState {
  names: string[];
  config: NochNieConfig;
  mode: Mode;
  order: number[];
  ptr: number;
  current: Statement | null;
  round: number;
  skipped: number;
  phase: 'vote' | 'result' | 'over';
  votes: (Vote | null)[];
  result: { yes: number; no: number; pass: number } | null;
  totals: { yes: number; no: number; pass: number };
}
export type NochNieAction =
  | { type: 'vote'; vote: Vote } | { type: 'close' } | { type: 'next' } | { type: 'skip' } | { type: 'end' };

function pool(cats: string[]) {
  const idx = NOCH_NIE.map((s, i) => (cats.includes(s.cat) ? i : -1)).filter((i) => i >= 0);
  return idx.length ? idx : NOCH_NIE.map((_, i) => i);
}

function advance(n: NochNieState, countRound: boolean) {
  if (countRound) n.round++;
  if (n.round >= n.config.rounds || n.ptr >= n.order.length) { n.phase = 'over'; n.current = null; return; }
  n.current = NOCH_NIE[n.order[n.ptr++]];
  n.phase = 'vote';
  n.votes = n.names.map(() => null);
  n.result = null;
}

function tally(n: NochNieState) {
  const r = { yes: 0, no: 0, pass: 0 };
  n.votes.forEach((v) => { r[v ?? 'pass']++; });
  n.result = r;
  n.totals.yes += r.yes; n.totals.no += r.no; n.totals.pass += r.pass;
  n.phase = 'result';
}

export const nochnie: GameDef<NochNieState, NochNieAction, NochNieConfig> = {
  id: 'nochnie',
  defaultConfig: DEFAULT_CONFIG.nochnie,
  setup(names, config, mode, rng) {
    const s: NochNieState = {
      names, config, mode, order: shuffle(pool(config.categories), rng), ptr: 0, current: null, round: 0,
      skipped: 0, phase: 'vote', votes: [], result: null, totals: { yes: 0, no: 0, pass: 0 },
    };
    advance(s, false);
    return s;
  },
  action(s, seat, a, ctx) {
    if (s.phase === 'over') fail('Die Runde ist vorbei.');
    const n = clone(s);
    switch (a.type) {
      case 'vote':
        if (s.mode === 'local') fail('Lokal wird nicht abgestimmt.');
        if (s.phase !== 'vote') fail('Die Abstimmung ist schon ausgewertet.');
        if (!['yes', 'no', 'pass'].includes(a.vote)) fail('Ungültige Stimme.');
        n.votes[seat] = a.vote;
        if (n.votes.every((v) => v !== null)) tally(n);
        return n;
      case 'close':
        if (!ctx.isHost) fail('Nur der Host kann auswerten.');
        if (s.phase !== 'vote') fail('Schon ausgewertet.');
        tally(n);
        return n;
      case 'next':
        if (!ctx.isHost) fail('Nur der Host schaltet weiter.');
        if (s.mode === 'online' && s.phase !== 'result') fail('Erst die Abstimmung abschließen.');
        advance(n, true);
        return n;
      case 'skip':
        if (!ctx.isHost) fail('Nur der Host kann überspringen.');
        n.skipped++;
        advance(n, false);
        return n;
      case 'end':
        if (!ctx.isHost) fail('Nur der Host beendet die Runde.');
        n.phase = 'over'; n.current = null;
        return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const { votes, order, ...rest } = s;
    return {
      ...rest, mySeat: seat,
      myVote: seat === null ? null : votes[seat] ?? null,
      // Nur wer schon abgestimmt hat – nicht wie.
      voted: votes.map((v) => v !== null),
    };
  },
  status(s) {
    if (s.phase === 'over') return { actor: null, privateFor: null, over: true, hint: 'Runde vorbei' };
    if (s.mode === 'local') return { actor: null, privateFor: null, over: false, hint: 'Lest die Aussage vor' };
    return { actor: null, privateFor: null, over: false, hint: s.phase === 'vote' ? 'Alle stimmen ab' : 'Ergebnis' };
  },
};
export type NochNieView = Omit<NochNieState, 'votes' | 'order'> & { mySeat: number | null; myVote: Vote | null; voted: boolean[] };
