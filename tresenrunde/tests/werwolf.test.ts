import { describe, expect, it } from 'vitest';
import { werwolf, roleSet, NARRATOR, type WState, type Role } from '../shared/games/werwolf';
import { DEFAULT_CONFIG, type WerwolfConfig } from '../shared/rules';
import { seeded, sequence } from '../shared/rng';
import { ctx } from './helpers';

const NAMES = ['Ada', 'Bo', 'Cem', 'Dia', 'Eli', 'Fia', 'Gus', 'Hal'];
const cfg = (patch: Partial<WerwolfConfig> = {}): WerwolfConfig => ({ ...DEFAULT_CONFIG.werwolf, ...patch });
/** Spiel mit festgelegten Rollen aufsetzen. */
function game(roles: Role[], patch: Partial<WerwolfConfig> = {}, mode: 'local' | 'online' = 'online'): WState {
  const s = werwolf.setup(NAMES.slice(0, roles.length), cfg(patch), mode, seeded(1));
  return { ...s, roles };
}
const act = (s: WState, seat: number, a: any, host = false, rng = seeded(5)) => werwolf.action(s, seat, a, ctx(rng, host));
const allReady = (s: WState) => s.names.reduce((x, _, i) => act(x, i, { type: 'ready' }), s);

describe('Werwolf – Rollen', () => {
  it('verteilt Rollen passend zur Gruppengröße', () => {
    expect(roleSet(5, cfg()).filter((r) => r === 'werwolf')).toHaveLength(1);
    expect(roleSet(8, cfg()).filter((r) => r === 'werwolf')).toHaveLength(2);
    expect(roleSet(12, cfg()).filter((r) => r === 'werwolf')).toHaveLength(3);
    expect(roleSet(5, cfg())).toHaveLength(5); // zu viele Sonderrollen werden gekürzt
    expect(roleSet(10, cfg({ wolves: 3 })).filter((r) => r === 'werwolf')).toHaveLength(3);
    expect(roleSet(6, cfg({ wolves: 6 })).filter((r) => r === 'werwolf')).toHaveLength(2); // nie die Mehrheit
    expect(new Set(roleSet(10, cfg()))).toEqual(new Set(['werwolf', 'seherin', 'hexe', 'jaeger', 'heiler', 'amor', 'maedchen', 'dorf']));
  });
  it('jede Person sieht nur die eigene Rolle, Wölfe kennen einander', () => {
    const s = game(['werwolf', 'werwolf', 'seherin', 'dorf', 'dorf']);
    const vDorf = werwolf.view(s, 3) as any;
    expect(vDorf.myRole).toBe('dorf');
    expect(vDorf.roles.filter((r: unknown) => r !== null)).toEqual(['dorf']);
    const vWolf = werwolf.view(s, 0) as any;
    expect(vWolf.roles).toEqual(['werwolf', 'werwolf', null, null, null]);
    expect((werwolf.view(s, NARRATOR) as any).roles).toEqual(s.roles);
  });
});

describe('Werwolf – Nacht und Tag (online, App erzählt)', () => {
  it('kompletter Ablauf: Amor, Heiler, Seherin, Wölfe, Hexe, Morgen, Hauptmann, Abstimmung', () => {
    // Ada Wolf, Bo Amor, Cem Heiler, Dia Seherin, Eli Hexe, Fia Jäger, Gus Mädchen, Hal Dorf
    let s = game(['werwolf', 'amor', 'heiler', 'seherin', 'hexe', 'jaeger', 'maedchen', 'dorf']);
    s = allReady(s);
    expect(s.phase).toBe('night');
    expect(s.steps).toEqual(['amor', 'lovers', 'heiler', 'seherin', 'werwoelfe', 'hexe']);
    expect(() => act(s, 0, { type: 'amor', a: 3, b: 7 })).toThrow(/Gerade nicht/);
    s = act(s, 1, { type: 'amor', a: 3, b: 7 });
    expect((werwolf.view(s, 3) as any).lovers).toEqual([3, 7]);
    expect((werwolf.view(s, 0) as any).lovers).toBeNull();
    s = act(s, 3, { type: 'ack' }); s = act(s, 7, { type: 'ack' });
    expect(s.steps[s.stepIdx]).toBe('heiler');
    expect(werwolf.status(s)).toMatchObject({ actor: null, privateFor: null });
    expect(werwolf.status(s).hint).not.toMatch(/Heiler/);
    s = act(s, 2, { type: 'protect', target: 2 });
    s = act(s, 3, { type: 'see', target: 0 });
    expect((werwolf.view(s, 3) as any).seerLog[0]).toMatchObject({ target: 0, role: 'werwolf' });
    expect((werwolf.view(s, 4) as any).seerLog).toEqual([]);
    s = act(s, 3, { type: 'ack' });
    expect(s.steps[s.stepIdx]).toBe('werwoelfe');
    s = act(s, 6, { type: 'peek' }, false, sequence([0, 0.99])); // nicht entdeckt
    expect(s.girlLog[0]).toMatchObject({ wolf: 0, spotted: false });
    s = act(s, 0, { type: 'wolf', target: 5 });
    expect(s.steps[s.stepIdx]).toBe('hexe');
    expect((werwolf.view(s, 4) as any).wolfTarget).toBe(5);
    expect((werwolf.view(s, 7) as any).wolfTarget).toBeNull();
    s = act(s, 4, { type: 'witch', heal: false, poison: null });
    expect(s.phase).toBe('dawn');
    expect(s.lastDeaths).toEqual([{ seat: 5, cause: 'werwolf' }]);
    // Jäger stirbt → Schuss
    s = act(s, 0, { type: 'next' }, true);
    expect(s.phase).toBe('trigger');
    expect(() => act(s, 0, { type: 'shoot', target: 0 })).toThrow(/Fia entscheidet/);
    s = act(s, 5, { type: 'shoot', target: 7 }); // trifft Hal → Dia stirbt aus Liebeskummer
    expect(s.alive[7]).toBe(false);
    expect(s.alive[3]).toBe(false);
    expect(s.deaths.map((d) => d.cause)).toEqual(['werwolf', 'jaeger', 'liebe']);
    expect(s.phase).toBe('election');
    for (const i of [0, 1, 2, 4, 6]) s = act(s, i, { type: 'electVote', target: 2 });
    expect(s.captain).toBe(2);
    expect(s.phase).toBe('vote');
    // Abstimmung: Hauptmann (Cem) zählt doppelt
    s = act(s, 0, { type: 'dayVote', target: 4 });
    s = act(s, 1, { type: 'dayVote', target: 0 });
    s = act(s, 2, { type: 'dayVote', target: 0 });
    s = act(s, 4, { type: 'dayVote', target: 2 });
    expect(() => act(s, 3, { type: 'dayVote', target: 0 })).toThrow(/Lebende/);
    s = act(s, 6, { type: 'dayVote', target: 4 });
    expect(s.lastVote?.counts[0]).toBe(3);
    expect(s.alive[0]).toBe(false);
    expect(s.phase).toBe('dusk');
    s = act(s, 0, { type: 'next' }, true);
    expect(s.winner).toBe('dorf');
    expect(s.phase).toBe('over');
  });

  it('Heiler und Heiltrank retten; Tränke nur einmal; Heiler nicht zweimal dieselbe Person', () => {
    let s = game(['werwolf', 'heiler', 'hexe', 'dorf', 'dorf', 'dorf'], { hauptmann: false });
    s = allReady(s);
    s = act(s, 1, { type: 'protect', target: 3 });
    s = act(s, 0, { type: 'wolf', target: 3 });
    s = act(s, 2, { type: 'witch', heal: false, poison: null });
    expect(s.lastDeaths).toEqual([]);
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'lynch', target: null }, true).phase === 'dusk' ? s : s;
    expect(() => act(s, 0, { type: 'lynch', target: null })).toThrow(); // nur Host/Spielleitung
    s = act(s, 0, { type: 'force' }, true); // keine Stimmen → niemand
    s = act(s, 0, { type: 'next' }, true);
    expect(s.night).toBe(2);
    expect(() => act(s, 1, { type: 'protect', target: 3 })).toThrow(/zweimal/);
    s = act(s, 1, { type: 'protect', target: 1 });
    s = act(s, 0, { type: 'wolf', target: 4 });
    s = act(s, 2, { type: 'witch', heal: true, poison: 0 });
    expect(s.lastDeaths).toEqual([{ seat: 0, cause: 'gift' }]);
    expect(s.potions).toEqual({ heal: false, poison: false });
    s = act(s, 0, { type: 'next' }, true);
    expect(s.winner).toBe('dorf');
  });

  it('Werwölfe gewinnen bei Gleichstand der Zahl; Gleichstand bei Abstimmung ohne Hauptmann: niemand stirbt', () => {
    let s = game(['werwolf', 'werwolf', 'dorf', 'dorf', 'dorf', 'dorf'], { hauptmann: false });
    s = allReady(s);
    s = act(s, 0, { type: 'wolf', target: 2 });
    expect(s.phase).toBe('night');
    s = act(s, 1, { type: 'wolf', target: 2 });
    expect(s.phase).toBe('dawn');
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'dayVote', target: 3 }); s = act(s, 1, { type: 'dayVote', target: 3 });
    s = act(s, 3, { type: 'dayVote', target: 0 }); s = act(s, 4, { type: 'dayVote', target: 0 });
    s = act(s, 5, { type: 'dayVote', target: 1 });
    expect(s.lastVote?.text).toMatch(/Gleichstand/);
    expect(s.alive.filter(Boolean)).toHaveLength(5);
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'wolf', target: 3 }); s = act(s, 1, { type: 'wolf', target: 3 });
    s = act(s, 0, { type: 'next' }, true);
    expect(s.winner).toBe('werwolf');
  });

  it('Liebespaar aus Werwolf und Dorf gewinnt als letzte zwei', () => {
    let s = game(['werwolf', 'amor', 'dorf', 'dorf', 'dorf'], { hauptmann: false });
    s = allReady(s);
    s = act(s, 1, { type: 'amor', a: 0, b: 2 });
    s = act(s, 0, { type: 'ack' }); s = act(s, 2, { type: 'ack' });
    s = act(s, 0, { type: 'wolf', target: 3 });
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'lynch', target: 4 }, true);
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'wolf', target: 1 });
    s = act(s, 0, { type: 'next' }, true);
    expect(s.winner).toBe('liebe');
  });

  it('Kleines Mädchen kann entdeckt werden; Hauptmann vererbt und entscheidet Gleichstand', () => {
    let s = game(['werwolf', 'maedchen', 'dorf', 'dorf', 'dorf', 'dorf']);
    s = allReady(s);
    s = act(s, 1, { type: 'peek' }, false, sequence([0, 0.01]));
    expect((werwolf.view(s, 0) as any).girlSpotted).toBe(1);
    expect((werwolf.view(s, 2) as any).girlSpotted).toBeNull();
    s = act(s, 0, { type: 'wolf', target: 5 });
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'elect', target: 2 }, true);
    s = act(s, 0, { type: 'dayVote', target: 3 }); s = act(s, 1, { type: 'dayVote', target: 0 });
    s = act(s, 2, { type: 'dayVote', target: 4 }); s = act(s, 3, { type: 'dayVote', target: 0 });
    s = act(s, 4, { type: 'dayVote', target: 3 });
    // Ada 2, Dia 2, Eli 2 (Hauptmann zählt doppelt) → Hauptmann entscheidet
    expect(s.phase).toBe('trigger');
    expect(s.triggers[0]).toMatchObject({ kind: 'tie', seat: 2 });
    expect(() => act(s, 2, { type: 'tiebreak', target: 1 })).toThrow(/Ungültig/);
    s = act(s, 2, { type: 'tiebreak', target: 4 });
    expect(s.alive[4]).toBe(false);
    s = act(s, 0, { type: 'next' }, true);
    s = act(s, 0, { type: 'wolf', target: 2 });
    s = act(s, 0, { type: 'next' }, true);
    expect(s.phase).toBe('trigger');
    s = act(s, 2, { type: 'successor', target: 3 });
    expect(s.captain).toBe(3);
  });
});

describe('Werwolf – Spielleitung und ein Handy', () => {
  it('Spielleitung steuert alles; Nacht geht erst auf „Weiter“ voran', () => {
    let s = game(['werwolf', 'seherin', 'dorf', 'dorf', 'dorf'], { narrator: true, hauptmann: false });
    s = allReady(s);
    expect(s.phase).toBe('reveal');
    expect(() => act(s, 0, { type: 'next' }, true)).toThrow(/Spielleitung/);
    s = act(s, NARRATOR, { type: 'next' });
    expect(s.steps).toEqual(['seherin', 'werwoelfe']);
    s = act(s, 1, { type: 'see', target: 0 });
    s = act(s, 1, { type: 'ack' });
    expect(s.steps[s.stepIdx]).toBe('seherin');
    s = act(s, NARRATOR, { type: 'next' });
    s = act(s, NARRATOR, { type: 'wolf', target: 2 });
    s = act(s, NARRATOR, { type: 'next' });
    expect(s.lastDeaths).toEqual([{ seat: 2, cause: 'werwolf' }]);
    s = act(s, NARRATOR, { type: 'next' });
    s = act(s, NARRATOR, { type: 'lynch', target: 0 });
    s = act(s, NARRATOR, { type: 'next' });
    expect(s.winner).toBe('dorf');
  });

  it('Ein Handy ohne Spielleitung: Rollen weitergeben, Nacht in zwei Runden', () => {
    let s = game(['werwolf', 'hexe', 'seherin', 'dorf', 'dorf'], { hauptmann: false }, 'local');
    expect(werwolf.status(s).privateFor).toBe(0);
    for (let i = 0; i < 5; i++) s = act(s, i, { type: 'ack' }, true);
    expect(s.steps).toEqual(['pass1', 'pass2']);
    expect(werwolf.status(s).privateFor).toBe(0);
    expect(() => act(s, 0, { type: 'ack' }, true)).toThrow(/Opfer/);
    s = act(s, 0, { type: 'wolf', target: 3 }, true);
    s = act(s, 0, { type: 'ack' }, true);
    s = act(s, 1, { type: 'ack' }, true);
    s = act(s, 2, { type: 'see', target: 0 }, true);
    expect((werwolf.view(s, 2) as any).seerLog).toHaveLength(1);
    s = act(s, 2, { type: 'ack' }, true);
    s = act(s, 3, { type: 'ack' }, true); s = act(s, 4, { type: 'ack' }, true);
    expect(s.steps[s.stepIdx]).toBe('pass2');
    expect(s.wolfTarget).toBe(3);
    s = act(s, 0, { type: 'ack' }, true);
    expect((werwolf.view(s, 1) as any).wolfTarget).toBe(3);
    s = act(s, 1, { type: 'witch', heal: true, poison: null }, true);
    s = act(s, 1, { type: 'ack' }, true);
    for (const i of [2, 3, 4]) s = act(s, i, { type: 'ack' }, true);
    expect(s.phase).toBe('dawn');
    expect(s.lastDeaths).toEqual([]);
    expect(werwolf.status(s).privateFor).toBeNull();
  });

  it('zufällige Partien enden immer (App erzählt, online)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = seeded(seed);
      let s = werwolf.setup(NAMES, cfg(), 'online', rng);
      s = allReady(s);
      for (let i = 0; i < 2000 && s.phase !== 'over'; i++) {
        const liv = s.alive.map((a, k) => (a ? k : -1)).filter((k) => k >= 0);
        const any = (not?: number) => { const c = liv.filter((k) => k !== not); return c[Math.floor(rng() * c.length)]; };
        const st = s.steps[s.stepIdx];
        const by = (r: Role) => s.roles.findIndex((x, k) => x === r && s.alive[k]);
        if (s.phase === 'night') {
          if (st === 'amor') s = act(s, by('amor'), { type: 'amor', a: liv[0], b: liv[1] }, false, rng);
          else if (st === 'lovers') { for (const l of s.lovers!) if (s.alive[l]) s = act(s, l, { type: 'ack' }, false, rng); }
          else if (st === 'heiler') { const t = liv.find((k) => k !== s.lastProtect)!; s = act(s, by('heiler'), { type: 'protect', target: t }, false, rng); }
          else if (st === 'seherin') { const me = by('seherin'); s = act(s, me, { type: 'see', target: any(me) }, false, rng); s = act(s, me, { type: 'ack' }, false, rng); }
          else if (st === 'werwoelfe') { for (const w of liv.filter((k) => s.roles[k] === 'werwolf')) if (s.phase === 'night' && s.steps[s.stepIdx] === 'werwoelfe') s = act(s, w, { type: 'wolf', target: any() }, false, rng); }
          else if (st === 'hexe') s = act(s, by('hexe'), { type: 'witch', heal: false, poison: s.potions.poison && rng() < 0.3 ? any(by('hexe')) : null }, false, rng);
        } else if (s.phase === 'dawn' || s.phase === 'dusk') s = act(s, 0, { type: 'next' }, true, rng);
        else if (s.phase === 'trigger') { const t = s.triggers[0]; const opts = t.kind === 'tie' ? t.options : liv.filter((k) => k !== t.seat); s = act(s, t.seat, { type: t.kind === 'hunter' ? 'shoot' : t.kind === 'captain' ? 'successor' : 'tiebreak', target: opts[0] }, false, rng); }
        else if (s.phase === 'election') { for (const k of liv) if (s.phase === 'election') s = act(s, k, { type: 'electVote', target: any() }, false, rng); }
        else if (s.phase === 'vote') { for (const k of liv) if (s.phase === 'vote') s = act(s, k, { type: 'dayVote', target: any(k) }, false, rng); }
      }
      expect(s.phase).toBe('over');
      expect(['dorf', 'werwolf', 'liebe']).toContain(s.winner);
    }
  });
});
