import { describe, expect, it } from 'vitest';
import { RoomManager } from '../server/rooms';
import { seeded } from '../shared/rng';

function setup(game = 'kingscup') {
  const rm = new RoomManager(seeded(3));
  const h = rm.create(game, 'Host');
  if (!h.ok) throw new Error();
  const room = rm.get(h.code)!;
  rm.connect(room, h.playerId);
  return { rm, room, h };
}

describe('Lobbys', () => {
  it('falscher Code, Name fehlt, Name doppelt', () => {
    const { rm, room } = setup();
    expect(rm.join('ZZZZ', 'Bo')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(rm.join('AB', 'Bo')).toMatchObject({ ok: false, code: 'CODE' });
    expect(rm.join(room.code, '  ')).toMatchObject({ ok: false, code: 'NAME' });
    expect(rm.join(room.code.toLowerCase(), 'host')).toMatchObject({ ok: false, code: 'NAME_TAKEN' });
  });
  it('volle Lobby', () => {
    const { rm, room } = setup('busfahrer');
    for (let i = 1; i < 8; i++) expect(rm.join(room.code, `P${i}`).ok).toBe(true);
    expect(rm.join(room.code, 'Zu viel')).toMatchObject({ ok: false, code: 'FULL' });
  });
  it('Start mit zu wenigen Personen wird abgelehnt, nur Host darf starten', () => {
    const { rm, room, h } = setup();
    expect(rm.start(room, h.playerId)).toMatchObject({ ok: false, code: 'TOO_FEW' });
    const b = rm.join(room.code, 'Bo');
    if (!b.ok) throw new Error();
    expect(rm.start(room, h.playerId)).toMatchObject({ ok: false, code: 'TOO_FEW' }); // Bo nicht verbunden
    rm.connect(room, b.playerId);
    expect(rm.start(room, b.playerId)).toMatchObject({ ok: false, code: 'HOST' });
    expect(rm.start(room, h.playerId).ok).toBe(true);
  });
  it('Wiederverbindung per Token und per Name, wenn offline', () => {
    const { rm, room } = setup();
    const b = rm.join(room.code, 'Bo');
    if (!b.ok) throw new Error();
    expect(rm.join(room.code, undefined, b.token)).toMatchObject({ ok: true, playerId: b.playerId });
    expect(rm.join(room.code, 'bo')).toMatchObject({ ok: true, playerId: b.playerId }); // offline → übernehmen
    rm.connect(room, b.playerId);
    expect(rm.join(room.code, 'Bo')).toMatchObject({ ok: false, code: 'NAME_TAKEN' });
  });
  it('Doppelklick und verspätete Aktionen werden abgewiesen; private Daten bleiben beim Server', () => {
    const { rm, room, h } = setup();
    const b = rm.join(room.code, 'Bo');
    if (!b.ok) throw new Error();
    rm.connect(room, b.playerId);
    rm.start(room, h.playerId);
    const v = room.version;
    expect(rm.action(room, h.playerId, { type: 'draw' }, v).ok).toBe(true);
    expect(rm.action(room, h.playerId, { type: 'draw' }, v)).toMatchObject({ ok: false, code: 'STALE' });
    expect(rm.action(room, h.playerId, { type: 'draw' }, room.version)).toMatchObject({ ok: false, code: 'INVALID' });
    expect(rm.action(room, b.playerId, { type: 'draw' }, v)).toMatchObject({ ok: false, code: 'STALE' });
    expect(rm.action(room, b.playerId, { type: 'draw' }, room.version).ok).toBe(true);
    const snap = rm.snapshot(room, b.playerId);
    expect(JSON.stringify(snap)).not.toContain('"deck"');
  });
  it('gleichzeitige Stimmen werden angenommen, doppelte nicht', () => {
    const { rm, room, h } = setup('wereher');
    const ids = [h.playerId];
    for (const n of ['B', 'C']) { const r = rm.join(room.code, n); if (!r.ok) throw new Error(); rm.connect(room, r.playerId); ids.push(r.playerId); }
    rm.start(room, h.playerId);
    const v = room.version;
    expect(rm.action(room, ids[0], { type: 'vote', target: 1 }, v).ok).toBe(true);
    expect(rm.action(room, ids[1], { type: 'vote', target: 1 }, v).ok).toBe(true);
    expect(rm.action(room, ids[1], { type: 'vote', target: 2 }, v)).toMatchObject({ ok: false, code: 'STALE' });
    expect(rm.action(room, ids[2], { type: 'vote', target: 0 }, v).ok).toBe(true);
    expect(room.state.phase).toBe('result');
    const snapC = rm.snapshot(room, ids[2]);
    expect(snapC.view.votes).toBeUndefined();
  });
  it('Revanche mit derselben Gruppe und Spielwechsel', () => {
    const { rm, room, h } = setup();
    const b = rm.join(room.code, 'Bo');
    if (!b.ok) throw new Error();
    rm.connect(room, b.playerId);
    rm.start(room, h.playerId);
    rm.action(room, h.playerId, { type: 'draw' }, room.version);
    expect(rm.start(room, h.playerId).ok).toBe(true);
    expect(room.state.drawn).toBe(0);
    expect(rm.setGame(room, h.playerId, 'schocken').ok).toBe(true);
    expect(room.status).toBe('lobby');
    expect(rm.setConfig(room, b.playerId, {})).toMatchObject({ ok: false, code: 'HOST' });
  });
});
