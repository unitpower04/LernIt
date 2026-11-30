import { fullDeck, isRed, rankValue, SUITS, type Card, type Suit } from '../cards';
import { pickIndex, shuffle, type Rng } from '../rng';
import { DEFAULT_CONFIG, type BusfahrerConfig } from '../rules';
import { clone, fail, type GameDef, type Mode } from '../types';

export const QUESTIONS = [
  { title: 'Rot oder Schwarz?', help: 'Rate die Farbe deiner ersten Karte.' },
  { title: 'Höher oder tiefer?', help: 'Ist deine zweite Karte höher oder tiefer als die erste? (Ass ist hoch)' },
  { title: 'Innerhalb oder außerhalb?', help: 'Liegt die dritte Karte zwischen deinen ersten beiden oder außerhalb?' },
  { title: 'Welche Farbe?', help: 'Rate das Symbol deiner vierten Karte: ♥ ♦ ♠ ♣.' },
] as const;
/** Reihen der Pyramide: Anzahl Karten und Punkte, die verteilt werden. */
export const PYRAMID_ROWS = [4, 3, 2, 1];
export const pyramidRowOf = (i: number) => (i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3);

export type Guess = 'red' | 'black' | 'higher' | 'lower' | 'inside' | 'outside' | Suit;
export interface BusState {
  names: string[];
  config: BusfahrerConfig;
  mode: Mode;
  deck: Card[];
  hands: Card[][];
  points: number[];
  phase: 'questions' | 'pyramid' | 'give' | 'finale' | 'done';
  q: number;
  qSeat: number;
  ack: boolean;
  lastGuess: { seat: number; q: number; correct: boolean; card: Card } | null;
  pyramid: Card[];
  pyrOpen: number;
  gives: { from: number; amount: number; card: Card }[];
  log: string[];
  driver: number | null;
  driverReason: string;
  finale: { row: (Card | null)[]; pos: number; attempt: number; result: 'won' | 'limit' | null; lastWrong: boolean };
}
export type BusAction =
  | { type: 'guess'; guess: Guess } | { type: 'ack' } | { type: 'flip' }
  | { type: 'give'; to: number } | { type: 'finale'; guess: 'higher' | 'lower' };

function draw(s: BusState, rng: Rng): Card {
  if (s.deck.length === 0) s.deck = shuffle(fullDeck(), rng);
  return s.deck.pop()!;
}

function judge(s: BusState, hand: Card[], q: number, g: Guess, card: Card): boolean {
  const v = rankValue(card.r);
  const eqWrong = s.config.equalCountsWrong;
  if (q === 0) {
    if (g !== 'red' && g !== 'black') fail('Bitte Rot oder Schwarz wählen.');
    return (g === 'red') === isRed(card);
  }
  if (q === 1) {
    if (g !== 'higher' && g !== 'lower') fail('Bitte Höher oder Tiefer wählen.');
    const a = rankValue(hand[0].r);
    if (v === a) return !eqWrong;
    return g === 'higher' ? v > a : v < a;
  }
  if (q === 2) {
    if (g !== 'inside' && g !== 'outside') fail('Bitte Innerhalb oder Außerhalb wählen.');
    const lo = Math.min(rankValue(hand[0].r), rankValue(hand[1].r));
    const hi = Math.max(rankValue(hand[0].r), rankValue(hand[1].r));
    if (v === lo || v === hi) return !eqWrong;
    const inside = v > lo && v < hi;
    return g === 'inside' ? inside : !inside;
  }
  if (!SUITS.includes(g as Suit)) fail('Bitte ein Symbol wählen.');
  return card.s === g;
}

function advanceQuestion(s: BusState) {
  s.ack = false;
  s.qSeat++;
  if (s.qSeat >= s.names.length) { s.qSeat = 0; s.q++; }
  if (s.q >= 4) { s.phase = 'pyramid'; s.log.push('Alle haben vier Karten. Jetzt kommt die Pyramide.'); }
}

function startFinale(s: BusState, rng: Rng) {
  const counts = s.hands.map((h) => h.length);
  const maxC = Math.max(...counts);
  let cand = counts.map((c, i) => (c === maxC ? i : -1)).filter((i) => i >= 0);
  let reason = `meiste Karten übrig (${maxC})`;
  if (cand.length > 1) {
    const maxP = Math.max(...cand.map((i) => s.points[i]));
    const c2 = cand.filter((i) => s.points[i] === maxP);
    if (c2.length < cand.length) reason += ', bei Gleichstand meiste Punkte';
    cand = c2;
    if (cand.length > 1) reason += ', danach per Los';
  }
  s.driver = cand.length === 1 ? cand[0] : cand[pickIndex(rng, cand.length)];
  s.driverReason = reason;
  s.phase = 'finale';
  s.deck = shuffle(fullDeck(), rng);
  s.finale = { row: Array(s.config.finaleCards).fill(null), pos: 0, attempt: 1, result: null, lastWrong: false };
  s.finale.row[0] = draw(s, rng);
  s.log.push(`${s.names[s.driver]} fährt den Bus (${reason}).`);
}

function nextFlipOrFinale(s: BusState, rng: Rng) {
  if (s.gives.length) { s.phase = 'give'; return; }
  if (s.pyrOpen >= s.pyramid.length) startFinale(s, rng);
  else s.phase = 'pyramid';
}

export const busfahrer: GameDef<BusState, BusAction, BusfahrerConfig> = {
  id: 'busfahrer',
  defaultConfig: DEFAULT_CONFIG.busfahrer,
  setup(names, config, mode, rng) {
    const deck = shuffle(fullDeck(), rng);
    const pyramid = deck.splice(0, 10);
    return {
      names, config, mode, deck, hands: names.map(() => []), points: names.map(() => 0),
      phase: 'questions', q: 0, qSeat: 0, ack: false, lastGuess: null, pyramid, pyrOpen: 0,
      gives: [], log: [], driver: null, driverReason: '',
      finale: { row: [], pos: 0, attempt: 0, result: null, lastWrong: false },
    };
  },
  action(s, seat, a, ctx) {
    const n = clone(s);
    const st = busfahrer.status(s);
    if (st.over) fail('Die Runde ist vorbei.');
    if (st.actor !== null && seat !== st.actor) fail(`${s.names[st.actor]} ist dran.`);
    switch (a.type) {
      case 'guess': {
        if (s.phase !== 'questions' || s.ack) fail('Gerade wird nicht geraten.');
        const card = draw(n, ctx.rng);
        const correct = judge(n, n.hands[seat], n.q, a.guess, card);
        n.hands[seat].push(card);
        if (!correct) n.points[seat]++;
        n.lastGuess = { seat, q: n.q, correct, card };
        if (n.mode === 'local') n.ack = true; else advanceQuestion(n);
        return n;
      }
      case 'ack':
        if (!s.ack) fail('Nichts zu bestätigen.');
        advanceQuestion(n);
        return n;
      case 'flip': {
        if (s.phase !== 'pyramid') fail('Gerade wird keine Pyramidenkarte aufgedeckt.');
        const card = n.pyramid[n.pyrOpen];
        const amount = pyramidRowOf(n.pyrOpen) + 1;
        n.pyrOpen++;
        const found: string[] = [];
        n.hands.forEach((h, p) => {
          for (let i = h.length - 1; i >= 0; i--) {
            if (h[i].r === card.r) {
              const [c] = h.splice(i, 1);
              n.gives.push({ from: p, amount, card: c });
              found.push(n.names[p]);
            }
          }
        });
        n.log.push(found.length ? `Treffer bei ${found.join(', ')} – je ${amount} Punkt(e) verteilen.` : 'Niemand hat diesen Wert.');
        nextFlipOrFinale(n, ctx.rng);
        return n;
      }
      case 'give': {
        if (s.phase !== 'give') fail('Gerade wird nichts verteilt.');
        const g = n.gives[0];
        if (a.to === g.from || a.to < 0 || a.to >= n.names.length) fail('Wähle eine andere Person.');
        n.points[a.to] += g.amount;
        n.log.push(`${n.names[g.from]} gibt ${n.names[a.to]} ${g.amount} Punkt(e).`);
        n.gives.shift();
        nextFlipOrFinale(n, ctx.rng);
        return n;
      }
      case 'finale': {
        if (s.phase !== 'finale') fail('Das Finale läuft nicht.');
        const f = n.finale;
        const prev = f.row[f.pos]!;
        const card = draw(n, ctx.rng);
        const a1 = rankValue(prev.r), b = rankValue(card.r);
        const ok = b === a1 ? !n.config.equalCountsWrong : a.guess === 'higher' ? b > a1 : b < a1;
        f.pos++;
        f.row[f.pos] = card;
        f.lastWrong = !ok;
        if (ok) {
          if (f.pos >= n.config.finaleCards - 1) { f.result = 'won'; n.phase = 'done'; n.log.push('Bus sicher geparkt!'); }
          return n;
        }
        n.points[seat]++;
        if (f.attempt >= n.config.finaleMaxAttempts) { f.result = 'limit'; n.phase = 'done'; n.log.push('Versuche aufgebraucht – Finale beendet.'); return n; }
        f.attempt++;
        // Neuer Durchlauf: Reihe von vorne, die falsche Karte wird die neue Startkarte.
        f.row = Array(n.config.finaleCards).fill(null);
        f.row[0] = card;
        f.pos = 0;
        return n;
      }
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const { deck, hands, pyramid, ...rest } = s;
    return {
      ...rest,
      mySeat: seat,
      myHand: seat === null ? null : hands[seat],
      handCounts: hands.map((h) => h.length),
      pyramid: pyramid.map((c, i) => (i < s.pyrOpen ? c : null)),
      // Die zuletzt geratene Karte sieht nur, wem sie gehört.
      lastGuess: s.lastGuess ? { ...s.lastGuess, card: s.lastGuess.seat === seat ? s.lastGuess.card : null } : null,
    };
  },
  status(s) {
    switch (s.phase) {
      case 'questions':
        return { actor: s.qSeat, privateFor: s.qSeat, over: false, hint: `${s.names[s.qSeat]}: ${QUESTIONS[s.q].title}` };
      case 'pyramid': {
        const a = s.pyrOpen % s.names.length;
        return { actor: a, privateFor: null, over: false, hint: `${s.names[a]} deckt die nächste Pyramidenkarte auf` };
      }
      case 'give':
        return { actor: s.gives[0].from, privateFor: null, over: false, hint: `${s.names[s.gives[0].from]} verteilt ${s.gives[0].amount} Punkt(e)` };
      case 'finale':
        return { actor: s.driver, privateFor: null, over: false, hint: `${s.names[s.driver!]} fährt den Bus` };
      default:
        return { actor: null, privateFor: null, over: true, hint: 'Runde vorbei' };
    }
  },
};
export type BusView = Omit<BusState, 'deck' | 'hands' | 'pyramid' | 'lastGuess'> & {
  mySeat: number | null; myHand: Card[] | null; handCounts: number[]; pyramid: (Card | null)[];
  lastGuess: { seat: number; q: number; correct: boolean; card: Card | null } | null;
};
