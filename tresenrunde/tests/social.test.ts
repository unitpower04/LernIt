import { describe, expect, it } from 'vitest';
import { nochnie } from '../shared/games/nochnie';
import { wereher } from '../shared/games/wereher';
import { NOCH_NIE, WER_EHER } from '../shared/content';
import { DEFAULT_CONFIG } from '../shared/rules';
import { seeded, sequence } from '../shared/rng';
import { ctx } from './helpers';

describe('Inhalte', () => {
  it('genug eigene Aussagen und Fragen ohne Dubletten', () => {
    expect(NOCH_NIE.length).toBeGreaterThanOrEqual(25);
    expect(NOCH_NIE.filter((s) => s.cat === 'locker').length).toBeGreaterThan(5);
    expect(NOCH_NIE.filter((s) => s.cat === 'peinlich').length).toBeGreaterThan(5);
    expect(new Set(NOCH_NIE.map((s) => s.text)).size).toBe(NOCH_NIE.length);
    expect(WER_EHER.length).toBeGreaterThanOrEqual(25);
    expect(new Set(WER_EHER).size).toBe(WER_EHER.length);
  });
});

describe('Ich hab noch nie', () => {
  it('online: Stimmen bleiben geheim, nur die Gesamtauswertung', () => {
    let s = nochnie.setup(['A', 'B', 'C'], DEFAULT_CONFIG.nochnie, 'online', seeded(1));
    s = nochnie.action(s, 0, { type: 'vote', vote: 'yes' }, ctx());
    const vB = nochnie.view(s, 1) as any;
    expect(vB.myVote).toBeNull();
    expect(vB.voted).toEqual([true, false, false]);
    expect(JSON.stringify(vB)).not.toContain(':"yes"');
    expect(() => nochnie.action(s, 1, { type: 'next' }, ctx(seeded(1), false))).toThrow(/Host/);
    s = nochnie.action(s, 1, { type: 'vote', vote: 'no' }, ctx());
    // C setzt aus → Host wertet aus
    s = nochnie.action(s, 0, { type: 'close' }, ctx());
    expect(s.result).toEqual({ yes: 1, no: 1, pass: 1 });
    s = nochnie.action(s, 0, { type: 'next' }, ctx());
    expect(s.phase).toBe('vote');
    expect(s.round).toBe(1);
  });
  it('lokal: weiter und überspringen, Kategorie-Filter, Ende nach Rundenzahl', () => {
    let s = nochnie.setup(['A', 'B'], { categories: ['peinlich'], rounds: 3 }, 'local', seeded(2));
    expect(s.current?.cat).toBe('peinlich');
    s = nochnie.action(s, 0, { type: 'skip' }, ctx());
    expect(s.skipped).toBe(1);
    for (let i = 0; i < 3; i++) s = nochnie.action(s, 0, { type: 'next' }, ctx());
    expect(s.phase).toBe('over');
  });
});

describe('Wer würde eher?', () => {
  it('online: Gleichstand wird sichtbar per Los aufgelöst', () => {
    let s = wereher.setup(['A', 'B', 'C', 'D'], DEFAULT_CONFIG.wereher, 'online', seeded(1));
    s = wereher.action(s, 0, { type: 'vote', target: 1 }, ctx());
    expect((wereher.view(s, 2) as any).myVote).toBeNull();
    s = wereher.action(s, 1, { type: 'vote', target: 2 }, ctx());
    s = wereher.action(s, 2, { type: 'vote', target: 1 }, ctx());
    s = wereher.action(s, 3, { type: 'vote', target: 2 }, ctx(sequence([0.9])));
    expect(s.result).toMatchObject({ counts: [0, 2, 2, 0], tied: [1, 2], chosen: 2, byLot: true });
    expect(s.titles).toEqual([0, 0, 1, 0]);
  });
  it('lokal: Gruppe trägt Ergebnis ein, Runde endet mit Titelwertung', () => {
    let s = wereher.setup(['A', 'B', 'C'], { rounds: 2 }, 'local', seeded(1));
    expect(() => wereher.action(s, 0, { type: 'vote', target: 1 }, ctx())).toThrow();
    s = wereher.action(s, 0, { type: 'result', targets: [2] }, ctx());
    s = wereher.action(s, 0, { type: 'next' }, ctx());
    s = wereher.action(s, 0, { type: 'result', targets: [2] }, ctx());
    s = wereher.action(s, 0, { type: 'next' }, ctx());
    expect(s.phase).toBe('over');
    expect(s.titles).toEqual([0, 0, 2]);
  });
});
