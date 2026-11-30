import { fullDeck, SUITS, type Card, type Suit } from '../cards';
import { shuffle } from '../rng';
import { DEFAULT_CONFIG, type PferdeConfig } from '../rules';
import { clone, fail, type GameDef } from '../types';

export type HorseEvent = { kind: 'move' | 'back'; suit: Suit; card: Card; hurdle?: number };
export interface PferdeState {
  names: string[];
  config: PferdeConfig;
  phase: 'pick' | 'race' | 'done';
  picks: (Suit | null)[];
  pos: Record<Suit, number>;
  deck: Card[];
  discard: Card[];
  hurdles: Card[];
  hurdleOpen: boolean[];
  turn: number;
  events: HorseEvent[];
  step: number;
  winner: Suit | null;
}
export type PferdeAction = { type: 'pick'; suit: Suit } | { type: 'draw' };

const firstUnpicked = (s: PferdeState) => s.picks.findIndex((p) => p === null);

export const pferderennen: GameDef<PferdeState, PferdeAction, PferdeConfig> = {
  id: 'pferderennen',
  defaultConfig: DEFAULT_CONFIG.pferderennen,
  setup(names, config, _mode, rng) {
    const deck = shuffle(fullDeck().filter((c) => c.r !== 'A'), rng);
    const hurdles = config.hurdles ? deck.splice(0, config.trackLength - 1) : [];
    return {
      names, config, phase: 'pick', picks: names.map(() => null),
      pos: { H: 0, D: 0, S: 0, C: 0 }, deck, discard: [], hurdles,
      hurdleOpen: hurdles.map(() => false), turn: 0, events: [], step: 0, winner: null,
    };
  },
  action(s, seat, a, ctx) {
    const n = clone(s);
    if (a.type === 'pick') {
      if (s.phase !== 'pick') fail('Die Pferde sind schon gewählt.');
      if (!SUITS.includes(a.suit)) fail('Unbekanntes Pferd.');
      n.picks[seat] = a.suit;
      if (n.picks.every((p) => p !== null)) n.phase = 'race';
      return n;
    }
    if (a.type === 'draw') {
      if (s.phase !== 'race') fail(s.phase === 'pick' ? 'Erst wählen alle ein Pferd.' : 'Das Rennen ist vorbei.');
      if (seat !== s.turn) fail(`${s.names[s.turn]} deckt die nächste Karte auf.`);
      if (n.deck.length === 0) { n.deck = shuffle(n.discard, ctx.rng); n.discard = []; }
      const card = n.deck.pop()!;
      n.discard.push(card);
      n.events = [{ kind: 'move', suit: card.s, card }];
      n.pos[card.s]++;
      n.step++;
      n.turn = (n.turn + 1) % n.names.length;
      if (n.pos[card.s] >= n.config.trackLength) { n.winner = card.s; n.phase = 'done'; return n; }
      // Hürden: Sobald alle Pferde Feld k erreicht haben, wird Hürde k aufgedeckt.
      for (let k = 0; k < n.hurdles.length; k++) {
        if (n.hurdleOpen[k]) continue;
        if (SUITS.every((x) => n.pos[x] >= k + 1)) {
          n.hurdleOpen[k] = true;
          const h = n.hurdles[k];
          if (n.pos[h.s] > 0) n.pos[h.s]--;
          n.events.push({ kind: 'back', suit: h.s, card: h, hurdle: k });
        }
      }
      return n;
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const { deck, discard, hurdles, ...rest } = s;
    return {
      ...rest, mySeat: seat, deckCount: deck.length,
      hurdles: hurdles.map((h, i) => (s.hurdleOpen[i] ? h : null)),
    };
  },
  status(s) {
    if (s.phase === 'pick') {
      const i = firstUnpicked(s);
      return { actor: i, privateFor: null, over: false, hint: `${s.names[i]} wählt ein Pferd` };
    }
    if (s.phase === 'race') return { actor: s.turn, privateFor: null, over: false, hint: `${s.names[s.turn]} deckt auf` };
    return { actor: null, privateFor: null, over: true, hint: 'Zieleinlauf!' };
  },
};
export type PferdeView = Omit<PferdeState, 'deck' | 'discard' | 'hurdles'> & {
  mySeat: number | null; deckCount: number; hurdles: (Card | null)[];
};
