import { describe, expect, it } from 'vitest';
import { maexchen, rankOf, throwValue, ALL_VALUES } from '../shared/games/maexchen';
import { zehntausend, scoreSelection, hasScoring, type ZtState } from '../shared/games/zehntausend';
import { schocken, evaluate, rankResults } from '../shared/games/schocken';
import { DEFAULT_CONFIG } from '../shared/rules';
import { diceRng, seeded } from '../shared/rng';
import { ctx, playUntilOver } from './helpers';

describe('Mäxchen', () => {
  it('Rangfolge: Mäxchen > Pasche > Rest, 31 ist der niedrigste', () => {
    expect(throwValue(1, 2)).toBe(21);
    expect(throwValue(3, 6)).toBe(63);
    expect(rankOf(21)).toBeGreaterThan(rankOf(66));
    expect(rankOf(11)).toBeGreaterThan(rankOf(65));
    expect(rankOf(66)).toBeGreaterThan(rankOf(11));
    expect(ALL_VALUES[0]).toBe(31);
    expect(ALL_VALUES.at(-1)).toBe(21);
    expect(ALL_VALUES).toHaveLength(21);
  });
  it('privater Wurf nur für die würfelnde Person; Aufdecken entscheidet richtig', () => {
    let s = maexchen.setup(['A', 'B', 'C'], DEFAULT_CONFIG.maexchen, 'online', seeded(1));
    s = maexchen.action(s, 0, { type: 'roll' }, ctx(diceRng([4, 2])));
    expect((maexchen.view(s, 0) as any).myRoll).toEqual([4, 2]);
    expect((maexchen.view(s, 1) as any).myRoll).toBeNull();
    expect(JSON.stringify(maexchen.view(s, 1))).not.toMatch(/\[4,2\]/);
    expect(() => maexchen.action(s, 1, { type: 'announce', value: 42 }, ctx())).toThrow(/A ist dran/);
    s = maexchen.action(s, 0, { type: 'announce', value: 53 }, ctx()); // Bluff
    expect(maexchen.view(s, 0) as any).toMatchObject({ myRoll: null });
    s = maexchen.action(s, 1, { type: 'reveal' }, ctx());
    expect(s.reveal).toMatchObject({ value: 42, loser: 0, lost: 1 });
    expect(s.lives).toEqual([2, 3, 3]);
    s = maexchen.action(s, 0, { type: 'continue' }, ctx());
    expect(s.turn).toBe(0);
  });
  it('Mindestansage nach Glauben und Wahrheit beim Aufdecken', () => {
    let s = maexchen.setup(['A', 'B'], DEFAULT_CONFIG.maexchen, 'online', seeded(1));
    s = maexchen.action(s, 0, { type: 'roll' }, ctx(diceRng([5, 5])));
    s = maexchen.action(s, 0, { type: 'announce', value: 44 }, ctx());
    s = maexchen.action(s, 1, { type: 'believe' }, ctx());
    s = maexchen.action(s, 1, { type: 'roll' }, ctx(diceRng([6, 6])));
    expect(() => maexchen.action(s, 1, { type: 'announce', value: 65 }, ctx())).toThrow(/höher/);
    expect(() => maexchen.action(s, 1, { type: 'announce', value: 44 }, ctx())).toThrow(/höher/);
    s = maexchen.action(s, 1, { type: 'announce', value: 55 }, ctx());
    s = maexchen.action(s, 0, { type: 'reveal' }, ctx()); // 66 ≥ 55 → Aufdecker verliert
    expect(s.reveal?.loser).toBe(0);
  });
  it('Mäxchen glauben kostet 1 Leben, Mäxchen aufdecken kostet 2', () => {
    let s = maexchen.setup(['A', 'B'], DEFAULT_CONFIG.maexchen, 'online', seeded(1));
    s = maexchen.action(s, 0, { type: 'roll' }, ctx(diceRng([2, 1])));
    s = maexchen.action(s, 0, { type: 'announce', value: 21 }, ctx());
    const b = maexchen.action(s, 1, { type: 'believe' }, ctx());
    expect(b.lives).toEqual([3, 2]);
    const r = maexchen.action(s, 1, { type: 'reveal' }, ctx());
    expect(r.lives).toEqual([3, 1]);
  });
  it('kompletter Ablauf bis eine Person keine Leben mehr hat', () => {
    const rng = seeded(11);
    const s0 = maexchen.setup(['A', 'B', 'C'], DEFAULT_CONFIG.maexchen, 'online', rng);
    let k = 0;
    const { state } = playUntilOver(maexchen, s0, (s) => {
      if (s.phase === 'roll') return { action: { type: 'roll' } };
      if (s.phase === 'announce') {
        const truth = throwValue(s.dice![0], s.dice![1]);
        const min = s.minPrev === null ? 0 : rankOf(s.minPrev);
        const v = rankOf(truth) > min ? truth : ALL_VALUES.find((x) => rankOf(x) > min)!;
        return { action: { type: 'announce', value: v } };
      }
      if (s.phase === 'decide') return { action: { type: k++ % 2 ? 'reveal' : 'believe' } };
      return { action: { type: 'continue' } };
    }, rng);
    expect(state.phase).toBe('over');
    expect(state.lives[state.loser!]).toBe(0);
  });
});

describe('10.000', () => {
  it('Wertung der Hausvariante', () => {
    expect(scoreSelection([1])).toBe(100);
    expect(scoreSelection([5, 5])).toBe(100);
    expect(scoreSelection([1, 1, 1])).toBe(1000);
    expect(scoreSelection([4, 4, 4])).toBe(400);
    expect(scoreSelection([4, 4, 4, 4])).toBe(800);
    expect(scoreSelection([2, 2, 2, 2, 2, 2])).toBe(1600);
    expect(scoreSelection([1, 2, 3, 4, 5, 6])).toBe(1500);
    expect(scoreSelection([2, 2, 3, 3, 6, 6])).toBe(1500);
    expect(scoreSelection([3, 3, 3, 1, 5])).toBe(450);
    expect(scoreSelection([2])).toBeNull();
    expect(scoreSelection([1, 2])).toBeNull();
    expect(scoreSelection([])).toBeNull();
    expect(hasScoring([2, 3, 4, 6, 6, 2])).toBe(false);
    expect(hasScoring([2, 3, 4, 6, 6, 5])).toBe(true);
  });
  it('lehnt nicht wertende Auswahl ab', () => {
    let s = zehntausend.setup(['A', 'B'], DEFAULT_CONFIG.zehntausend, 'online', seeded(1));
    s = zehntausend.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 2, 3, 4, 6, 6])));
    expect(() => zehntausend.action(s, 0, { type: 'roll', keep: [1] }, ctx())).toThrow(/wertet nicht/);
    expect(() => zehntausend.action(s, 0, { type: 'roll', keep: [0, 1] }, ctx())).toThrow(/wertet nicht/);
    expect(() => zehntausend.action(s, 0, { type: 'roll', keep: [] }, ctx())).toThrow(/mindestens einen/);
    expect(() => zehntausend.action(s, 1, { type: 'roll', keep: [0] }, ctx())).toThrow(/A ist dran/);
  });
  it('Fehlwurf: Zugpunkte verloren, sichern danach unmöglich', () => {
    let s = zehntausend.setup(['A', 'B'], DEFAULT_CONFIG.zehntausend, 'online', seeded(1));
    s = zehntausend.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 1, 1, 2, 3, 4])));
    s = zehntausend.action(s, 0, { type: 'roll', keep: [0, 1, 2] }, ctx(diceRng([2, 3, 4])));
    expect(s.last).toMatchObject({ kind: 'bust', seat: 0, points: 1000 });
    expect(s.scores).toEqual([0, 0]);
    expect(s.turn).toBe(1);
    expect(() => zehntausend.action(s, 0, { type: 'bank', keep: [0] }, ctx())).toThrow(/B ist dran/);
    expect(() => zehntausend.action(s, 1, { type: 'bank', keep: [0] }, ctx())).toThrow(/Erst würfeln/);
  });
  it('alle sechs werten → mit sechs weiterwürfeln; sichern mit Mindestpunkten', () => {
    let s = zehntausend.setup(['A', 'B'], DEFAULT_CONFIG.zehntausend, 'online', seeded(1));
    s = zehntausend.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 2, 3, 4, 5, 6])));
    s = zehntausend.action(s, 0, { type: 'roll', keep: [0, 1, 2, 3, 4, 5] }, ctx(diceRng([5, 2, 3, 4, 6, 6])));
    expect(s.dice).toHaveLength(6);
    expect(s.turnPoints).toBe(1500);
    s = zehntausend.action(s, 0, { type: 'bank', keep: [0] }, ctx());
    expect(s.scores[0]).toBe(1550);
    const s2 = zehntausend.action(zehntausend.setup(['A', 'B'], DEFAULT_CONFIG.zehntausend, 'online', seeded(1)), 0, { type: 'roll' }, ctx(diceRng([5, 2, 3, 4, 6, 6])));
    expect(() => zehntausend.action(s2, 0, { type: 'bank', keep: [0] }, ctx())).toThrow(/ab 350/);
  });
  it('Schlussrunde: Erreichen der Zielmarke gibt allen anderen noch einen Zug', () => {
    let s = zehntausend.setup(['A', 'B', 'C'], { ...DEFAULT_CONFIG.zehntausend, target: 1000 }, 'online', seeded(1));
    s = zehntausend.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 1, 1, 2, 3, 4])));
    s = zehntausend.action(s, 0, { type: 'bank', keep: [0, 1, 2] }, ctx());
    expect(s.finalBy).toBe(0);
    expect(s.phase).toBe('start');
    s = zehntausend.action(s, 1, { type: 'roll' }, ctx(diceRng([5, 5, 5, 5, 2, 3])));
    s = zehntausend.action(s, 1, { type: 'bank', keep: [0, 1, 2, 3] }, ctx()); // 1000
    s = zehntausend.action(s, 2, { type: 'roll' }, ctx(diceRng([2, 2, 3, 3, 4, 6])));
    expect(s.phase).toBe('over');
    expect(s.winners).toEqual([0, 1]);
  });
  it('kompletter Ablauf bis zum Ergebnis', () => {
    const rng = seeded(21);
    const s0 = zehntausend.setup(['A', 'B'], { ...DEFAULT_CONFIG.zehntausend, target: 3000 }, 'online', rng);
    const { state } = playUntilOver(zehntausend, s0, (s: ZtState) => {
      if (s.phase === 'start') return { action: { type: 'roll' } };
      const keep = bestKeep(s.dice);
      const total = s.turnPoints + scoreSelection(keep.map((i) => s.dice[i]))!;
      if (total >= 400) return { action: { type: 'bank', keep } };
      return { action: { type: 'roll', keep } };
    }, rng);
    expect(state.phase).toBe('over');
    expect(Math.max(...state.scores)).toBeGreaterThanOrEqual(3000);
    expect(state.winners.length).toBeGreaterThan(0);
  });
});

/** Größte wertende Auswahl (Brute Force über alle Teilmengen). */
function bestKeep(dice: number[]): number[] {
  let best: number[] = [];
  let bestPts = -1;
  for (let m = 1; m < 1 << dice.length; m++) {
    const idx = dice.map((_, i) => i).filter((i) => m & (1 << i));
    const p = scoreSelection(idx.map((i) => dice[i]));
    if (p !== null && p > bestPts) { bestPts = p; best = idx; }
  }
  return best;
}

describe('Schocken', () => {
  it('Rangfolge', () => {
    expect(evaluate([1, 1, 1]).cat).toBe('schockaus');
    expect(evaluate([1, 6, 1])).toMatchObject({ cat: 'schock', deckel: 6, label: 'Schock 6' });
    expect(evaluate([4, 4, 4])).toMatchObject({ cat: 'general', deckel: 3 });
    expect(evaluate([3, 5, 4])).toMatchObject({ cat: 'strasse', deckel: 2 });
    expect(evaluate([6, 2, 4])).toMatchObject({ cat: 'zahl', strength: 642, deckel: 1 });
    expect(evaluate([1, 1, 2]).strength).toBeGreaterThan(evaluate([6, 6, 6]).strength);
    expect(evaluate([2, 2, 2]).strength).toBeGreaterThan(evaluate([4, 5, 6]).strength);
    expect(evaluate([1, 2, 3]).strength).toBeGreaterThan(evaluate([6, 6, 5]).strength);
  });
  it('Gleichstand: weniger Würfe gewinnt, dann wer früher geworfen hat', () => {
    const r = (seat: number, throws: number) => ({ seat, dice: [6, 4, 2], throws, label: '642', strength: 642 });
    expect(rankResults([r(0, 3), r(1, 1), r(2, 1)]).map((x) => x.seat)).toEqual([1, 2, 0]);
  });
  it('Eröffner begrenzt die Würfe, Verlierer bekommt Deckel und eröffnet', () => {
    let s = schocken.setup(['A', 'B', 'C'], DEFAULT_CONFIG.schocken, 'online', seeded(1));
    s = schocken.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 1, 5])));
    s = schocken.action(s, 0, { type: 'stand' }, ctx());
    expect(s.limit).toBe(1);
    s = schocken.action(s, 1, { type: 'roll' }, ctx(diceRng([6, 4, 2])));
    expect(s.idx).toBe(2); // automatisch beendet: Limit 1
    expect(() => schocken.action(s, 1, { type: 'roll' }, ctx())).toThrow(/C ist dran/);
    s = schocken.action(s, 2, { type: 'roll' }, ctx(diceRng([3, 2, 2])));
    expect(s.lastRound).toMatchObject({ winner: 0, loser: 2, amount: 5 });
    expect(s.deckel).toEqual([0, 0, 5]);
    expect(s.pool).toBe(8);
    expect(s.order[0]).toBe(2);
  });
  it('Liegenlassen und mindestens ein Würfel neu', () => {
    let s = schocken.setup(['A', 'B'], DEFAULT_CONFIG.schocken, 'online', seeded(1));
    s = schocken.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 1, 3])));
    expect(() => schocken.action(s, 0, { type: 'roll', hold: [0, 1, 2] }, ctx())).toThrow(/Mindestens/);
    s = schocken.action(s, 0, { type: 'roll', hold: [0, 1] }, ctx(diceRng([6])));
    expect(s.dice).toEqual([1, 1, 6]);
  });
  it('Schock aus beendet das Spiel sofort', () => {
    let s = schocken.setup(['A', 'B'], DEFAULT_CONFIG.schocken, 'online', seeded(1));
    s = schocken.action(s, 0, { type: 'roll' }, ctx(diceRng([1, 1, 1])));
    s = schocken.action(s, 0, { type: 'stand' }, ctx());
    s = schocken.action(s, 1, { type: 'roll' }, ctx(diceRng([6, 6, 6])));
    expect(s.phase).toBe('over');
    expect(s.loser).toBe(1);
    expect(s.deckel).toEqual([0, 13]);
  });
  it('vollständige Partien enden immer mit einem Verlierer, der alle Deckel hat', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = seeded(seed);
      const s0 = schocken.setup(['A', 'B', 'C', 'D'], DEFAULT_CONFIG.schocken, 'online', rng);
      const { state } = playUntilOver(schocken, s0, (s) => {
        if (s.throws === 0) return { action: { type: 'roll' } };
        if (s.throws === 1 && s.dice.filter((d) => d === 1).length < 2) return { action: { type: 'roll', hold: s.dice.map((d, i) => (d === 1 ? i : -1)).filter((i) => i >= 0) } };
        return { action: { type: 'stand' } };
      }, rng, 20000);
      expect(state.phase).toBe('over');
      expect(state.deckel[state.loser!]).toBe(13);
      expect(state.deckel.reduce((a, b) => a + b, 0) + state.pool).toBe(13);
    }
  });
});
