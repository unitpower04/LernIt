import { describe, expect, it } from 'vitest';
import { kingscup } from '../shared/games/kingscup';
import { busfahrer, type BusState } from '../shared/games/busfahrer';
import { DEFAULT_CONFIG } from '../shared/rules';
import { seeded } from '../shared/rng';
import { ctx, playUntilOver } from './helpers';
import type { Card } from '../shared/cards';

describe('Kings Cup', () => {
  it('spielt bis zum vierten König und hält die Reihenfolge ein', () => {
    const rng = seeded(1);
    const s0 = kingscup.setup(['A', 'B', 'C'], DEFAULT_CONFIG.kingscup, 'online', rng);
    expect(() => kingscup.action(s0, 1, { type: 'draw' }, ctx())).toThrow(/A ist dran/);
    const { state } = playUntilOver(kingscup, s0, () => ({ action: { type: 'draw' } }), rng);
    expect(state.over).toBe(true);
    expect(state.kings).toBe(4);
    expect(state.current?.r).toBe('K');
    expect(state.endReason).toBe('kings');
    expect(() => kingscup.action(state, state.turn, { type: 'draw' }, ctx())).toThrow();
  });
  it('Hausregel: ohne König-Ende wird der ganze Stapel gespielt', () => {
    const rng = seeded(2);
    const cfg = { ...DEFAULT_CONFIG.kingscup, endOnFourthKing: false };
    const { state } = playUntilOver(kingscup, kingscup.setup(['A', 'B'], cfg, 'local', rng), () => ({ action: { type: 'draw' } }), rng);
    expect(state.drawn).toBe(52);
    expect(state.endReason).toBe('deck');
  });
  it('verschickt den Stapel nicht', () => {
    const s = kingscup.setup(['A', 'B'], DEFAULT_CONFIG.kingscup, 'online', seeded(3));
    const v = kingscup.view(s, 0) as any;
    expect(v.deck).toBeUndefined();
    expect(v.deckCount).toBe(52);
  });
});

describe('Busfahrer', () => {
  it('bewertet die vier Fragen und hält Karten privat', () => {
    let s = busfahrer.setup(['A', 'B'], DEFAULT_CONFIG.busfahrer, 'online', seeded(1));
    const deck: Card[] = [
      { r: '2', s: 'C' }, { r: '3', s: 'S' }, { r: '9', s: 'D' }, { r: '4', s: 'C' },
      { r: '8', s: 'S' }, { r: 'K', s: 'D' }, { r: '5', s: 'H' }, { r: 'K', s: 'H' },
    ];
    s = { ...s, deck: deck.slice() } as BusState; // pop: K♥ (A), 5♥ (B), K♦ (A), 8♠ (B), 4♣ (A), 9♦ (B), 3♠ (A), 2♣ (B)
    s = busfahrer.action(s, 0, { type: 'guess', guess: 'red' }, ctx()); // K♥ rot → richtig
    expect(() => busfahrer.action(s, 0, { type: 'guess', guess: 'red' }, ctx())).toThrow(/B ist dran/);
    s = busfahrer.action(s, 1, { type: 'guess', guess: 'black' }, ctx()); // 5♥ → falsch
    expect(s.points).toEqual([0, 1]);
    s = busfahrer.action(s, 0, { type: 'guess', guess: 'higher' }, ctx()); // K vs K → gleich = falsch
    s = busfahrer.action(s, 1, { type: 'guess', guess: 'higher' }, ctx()); // 8 > 5 richtig
    s = busfahrer.action(s, 0, { type: 'guess', guess: 'inside' }, ctx()); // 4 außerhalb K..K → falsch
    s = busfahrer.action(s, 1, { type: 'guess', guess: 'inside' }, ctx()); // 9 nicht zwischen 5 und 8 → falsch
    s = busfahrer.action(s, 0, { type: 'guess', guess: 'S' }, ctx()); // 3♠ richtig
    const vB = busfahrer.view(s, 1) as any;
    expect(vB.myHand).toHaveLength(3);
    expect(JSON.stringify(vB)).not.toContain('"r":"3","s":"S"');
    expect(busfahrer.view(s, 0) as any).toMatchObject({ myHand: expect.arrayContaining([{ r: '3', s: 'S' }]) });
    s = busfahrer.action(s, 1, { type: 'guess', guess: 'C' }, ctx()); // 2♣ richtig
    expect(s.points).toEqual([2, 2]);
    expect(s.phase).toBe('pyramid');
  });
  it('lokal: Ergebnis wird erst bestätigt, dann ist die nächste Person dran', () => {
    let s = busfahrer.setup(['A', 'B'], DEFAULT_CONFIG.busfahrer, 'local', seeded(1));
    s = busfahrer.action(s, 0, { type: 'guess', guess: 'red' }, ctx());
    expect(busfahrer.status(s).privateFor).toBe(0);
    s = busfahrer.action(s, 0, { type: 'ack' }, ctx());
    expect(busfahrer.status(s).privateFor).toBe(1);
  });
  it('kompletter Ablauf mit Pyramide und begrenztem Finale', () => {
    const rng = seeded(5);
    const s0 = busfahrer.setup(['A', 'B', 'C'], DEFAULT_CONFIG.busfahrer, 'online', rng);
    const { state } = playUntilOver(busfahrer, s0, (s) => {
      if (s.phase === 'questions') return { action: { type: 'guess', guess: (['red', 'higher', 'inside', 'H'] as const)[s.q] } };
      if (s.phase === 'pyramid') return { action: { type: 'flip' } };
      if (s.phase === 'give') return { action: { type: 'give', to: (s.gives[0].from + 1) % 3 } };
      return { action: { type: 'finale', guess: 'higher' } };
    }, rng);
    expect(state.phase).toBe('done');
    expect(state.driver).not.toBeNull();
    expect(state.finale.attempt).toBeLessThanOrEqual(DEFAULT_CONFIG.busfahrer.finaleMaxAttempts);
    expect(['won', 'limit']).toContain(state.finale.result);
  });
});
