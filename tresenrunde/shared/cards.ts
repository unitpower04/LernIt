export type Suit = 'H' | 'D' | 'S' | 'C';
export const SUITS: Suit[] = ['H', 'D', 'S', 'C'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];
export interface Card { r: Rank; s: Suit }

export const SUIT_SYMBOL: Record<Suit, string> = { H: '♥', D: '♦', S: '♠', C: '♣' };
export const SUIT_NAME: Record<Suit, string> = { H: 'Herz', D: 'Karo', S: 'Pik', C: 'Kreuz' };
export const RANK_NAME: Record<Rank, string> = {
  A: 'Ass', '2': 'Zwei', '3': 'Drei', '4': 'Vier', '5': 'Fünf', '6': 'Sechs', '7': 'Sieben',
  '8': 'Acht', '9': 'Neun', '10': 'Zehn', J: 'Bube', Q: 'Dame', K: 'König',
};
/** Anzeige-Kürzel (deutsch): B, D, K, A */
export const RANK_LABEL: Record<Rank, string> = {
  A: 'A', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', '10': '10', J: 'B', Q: 'D', K: 'K',
};
export const isRed = (c: Card) => c.s === 'H' || c.s === 'D';
/** Wert 2..14 (Ass hoch) */
export const rankValue = (r: Rank) => (r === 'A' ? 14 : r === 'K' ? 13 : r === 'Q' ? 12 : r === 'J' ? 11 : Number(r));
export const cardName = (c: Card) => `${SUIT_NAME[c.s]} ${RANK_NAME[c.r]}`;

export function fullDeck(): Card[] {
  const d: Card[] = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ r, s });
  return d;
}
