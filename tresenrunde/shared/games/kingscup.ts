import { fullDeck, type Card } from '../cards';
import { shuffle } from '../rng';
import { DEFAULT_CONFIG, type KingsCupConfig } from '../rules';
import { clone, fail, type GameDef } from '../types';

export interface KingsState {
  names: string[];
  config: KingsCupConfig;
  deck: Card[];
  current: Card | null;
  lastBy: number | null;
  turn: number;
  kings: number;
  drawn: number;
  over: boolean;
  endReason: 'kings' | 'deck' | null;
}
export type KingsAction = { type: 'draw' };

export const kingscup: GameDef<KingsState, KingsAction, KingsCupConfig> = {
  id: 'kingscup',
  defaultConfig: DEFAULT_CONFIG.kingscup,
  setup(names, config, _mode, rng) {
    return {
      names, config, deck: shuffle(fullDeck(), rng), current: null, lastBy: null,
      turn: 0, kings: 0, drawn: 0, over: false, endReason: null,
    };
  },
  action(s, seat, a) {
    if (s.over) fail('Die Runde ist vorbei.');
    if (a.type !== 'draw') fail('Unbekannte Aktion.');
    if (seat !== s.turn) fail(`${s.names[s.turn]} ist dran.`);
    const n = clone(s);
    const card = n.deck.pop()!;
    n.current = card;
    n.lastBy = seat;
    n.drawn++;
    if (card.r === 'K') n.kings++;
    n.turn = (n.turn + 1) % n.names.length;
    if (n.config.endOnFourthKing && n.kings >= 4) { n.over = true; n.endReason = 'kings'; }
    else if (n.deck.length === 0) { n.over = true; n.endReason = 'deck'; }
    return n;
  },
  view(s) {
    // Den Stapel (zukünftige Karten) nie verschicken.
    const { deck, ...rest } = s;
    return { ...rest, deckCount: deck.length };
  },
  status(s) {
    return {
      actor: s.over ? null : s.turn, privateFor: null, over: s.over,
      hint: s.over ? 'Runde vorbei' : `${s.names[s.turn]} zieht die nächste Karte`,
    };
  },
};
export type KingsView = Omit<KingsState, 'deck'> & { deckCount: number };
