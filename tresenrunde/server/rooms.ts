import { randomBytes } from 'node:crypto';
import { META, defaultConfigFor } from '../shared/catalog';
import { sanitizeConfig } from '../shared/config';
import { GAMES } from '../shared/games';
import { CODE_ALPHABET, CODE_LENGTH, CONCURRENT_ACTIONS, cleanName, normalizeCode, type Ack, type RoomSnapshot } from '../shared/protocol';
import { randomRng, type Rng } from '../shared/rng';
import { GameError, type GameId } from '../shared/types';

export interface Player {
  id: string;
  token: string;
  name: string;
  connections: number;
  lastSeen: number;
}
export interface Room {
  code: string;
  gameId: GameId;
  hostId: string;
  players: Player[];
  status: 'lobby' | 'playing';
  config: any;
  /** Spieler-IDs in Sitzreihenfolge der laufenden Runde. */
  seats: string[];
  /** Spielleitung ohne Sitz (nur Werwolf mit Erzähler). */
  narratorId: string | null;
  state: any;
  version: number;
  barrier: number;
  lastActedAt: Map<string, number>;
  createdAt: number;
  touchedAt: number;
}

const err = (error: string, code?: string): Ack<any> => ({ ok: false, error, code });

export class RoomManager {
  rooms = new Map<string, Room>();
  constructor(private rng: Rng = randomRng, private now: () => number = Date.now) {}

  private newCode(): string {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < CODE_LENGTH; i++) c += CODE_ALPHABET[Math.floor(this.rng() * CODE_ALPHABET.length)];
      if (!this.rooms.has(c)) return c;
    }
    throw new Error('Keine freien Codes');
  }
  private newPlayer(name: string): Player {
    return { id: randomBytes(6).toString('hex'), token: randomBytes(18).toString('base64url'), name, connections: 0, lastSeen: this.now() };
  }

  get(code: string) { return this.rooms.get(normalizeCode(code)); }

  create(gameId: unknown, rawName: unknown): Ack<{ code: string; token: string; playerId: string }> {
    const name = cleanName(rawName);
    if (!name) return err('Bitte gib einen Namen ein.', 'NAME');
    if (typeof gameId !== 'string' || !(gameId in GAMES)) return err('Unbekanntes Spiel.', 'GAME');
    const p = this.newPlayer(name);
    const code = this.newCode();
    const t = this.now();
    this.rooms.set(code, {
      code, gameId: gameId as GameId, hostId: p.id, players: [p], status: 'lobby',
      config: defaultConfigFor(gameId as GameId), seats: [], narratorId: null, state: null, version: 0, barrier: 0,
      lastActedAt: new Map(), createdAt: t, touchedAt: t,
    });
    return { ok: true, code, token: p.token, playerId: p.id };
  }

  join(rawCode: unknown, rawName: unknown, token?: unknown): Ack<{ code: string; token: string; playerId: string }> {
    const code = normalizeCode(String(rawCode ?? ''));
    if (code.length !== CODE_LENGTH) return err('Der Code hat vier Buchstaben.', 'CODE');
    const room = this.rooms.get(code);
    if (!room) return err(`Keine Lobby mit dem Code ${code} gefunden. Vielleicht wurde sie beendet oder der Server neu gestartet.`, 'NOT_FOUND');
    // Wiederverbindung per Token
    if (typeof token === 'string' && token) {
      const p = room.players.find((x) => x.token === token);
      if (p) return { ok: true, code, token: p.token, playerId: p.id };
    }
    const name = cleanName(rawName);
    if (!name) return err('Bitte gib einen Namen ein.', 'NAME');
    const same = room.players.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same) {
      // Gleicher Name und offline → Platz übernehmen (z. B. nach geschlossenem Tab).
      if (same.connections === 0) return { ok: true, code, token: same.token, playerId: same.id };
      return err(`Der Name „${name}“ ist in dieser Lobby schon vergeben.`, 'NAME_TAKEN');
    }
    if (room.players.length >= META[room.gameId].max) return err(`Die Lobby ist voll (höchstens ${META[room.gameId].max} Personen).`, 'FULL');
    const p = this.newPlayer(name);
    room.players.push(p);
    room.touchedAt = this.now();
    return { ok: true, code, token: p.token, playerId: p.id };
  }

  connect(room: Room, playerId: string) {
    const p = room.players.find((x) => x.id === playerId);
    if (p) { p.connections++; p.lastSeen = this.now(); }
  }
  disconnect(room: Room, playerId: string) {
    const p = room.players.find((x) => x.id === playerId);
    if (p) { p.connections = Math.max(0, p.connections - 1); p.lastSeen = this.now(); }
  }

  leave(room: Room, playerId: string) {
    const seated = room.status === 'playing' && room.seats.includes(playerId);
    if (!seated) room.players = room.players.filter((p) => p.id !== playerId);
    else { const p = room.players.find((x) => x.id === playerId); if (p) p.connections = 0; }
    if (room.hostId === playerId) this.passHost(room);
    if (room.players.length === 0) this.rooms.delete(room.code);
  }

  private passHost(room: Room) {
    const next = room.players.find((p) => p.connections > 0 && p.id !== room.hostId) ?? room.players.find((p) => p.id !== room.hostId);
    if (next) room.hostId = next.id;
  }

  setGame(room: Room, playerId: string, gameId: unknown): Ack {
    if (room.hostId !== playerId) return err('Nur der Host wählt das Spiel.', 'HOST');
    if (typeof gameId !== 'string' || !(gameId in GAMES)) return err('Unbekanntes Spiel.', 'GAME');
    if (room.players.length > META[gameId as GameId].max) return err(`Für dieses Spiel sind höchstens ${META[gameId as GameId].max} Personen erlaubt.`, 'FULL');
    room.gameId = gameId as GameId;
    room.config = defaultConfigFor(room.gameId);
    room.status = 'lobby';
    room.state = null;
    this.bump(room, true);
    return { ok: true };
  }

  setConfig(room: Room, playerId: string, config: unknown): Ack {
    if (room.hostId !== playerId) return err('Nur der Host ändert die Regeln.', 'HOST');
    if (room.status !== 'lobby') return err('Regeln lassen sich nur in der Lobby ändern.', 'STATE');
    room.config = sanitizeConfig(room.gameId, config);
    this.bump(room, true);
    return { ok: true };
  }

  start(room: Room, playerId: string): Ack {
    if (room.hostId !== playerId) return err('Nur der Host startet die Runde.', 'HOST');
    const meta = META[room.gameId];
    const narrator = GAMES[room.gameId].usesNarrator?.(room.config) ? room.hostId : null;
    const active = room.players.filter((p) => p.connections > 0 && p.id !== narrator);
    if (active.length < meta.min) return err(`${meta.name} braucht mindestens ${meta.min} verbundene Mitspielende${narrator ? ' plus Spielleitung' : ''} (gerade ${active.length}).`, 'TOO_FEW');
    if (active.length > meta.max) return err(`${meta.name} erlaubt höchstens ${meta.max} Personen.`, 'FULL');
    // Wer offline ist, verlässt die Lobby beim Start.
    room.players = room.players.filter((p) => p.connections > 0 || p.id === room.hostId);
    room.seats = active.map((p) => p.id);
    room.narratorId = narrator;
    room.state = GAMES[room.gameId].setup(active.map((p) => p.name), room.config, 'online', this.rng);
    room.status = 'playing';
    room.lastActedAt.clear();
    this.bump(room, true);
    return { ok: true };
  }

  toLobby(room: Room, playerId: string): Ack {
    if (room.hostId !== playerId) return err('Nur der Host kann zurück zur Lobby.', 'HOST');
    room.status = 'lobby';
    room.state = null;
    room.seats = [];
    room.narratorId = null;
    this.bump(room, true);
    return { ok: true };
  }

  action(room: Room, playerId: string, action: any, clientVersion: unknown): Ack {
    if (room.status !== 'playing' || !room.state) return err('Gerade läuft keine Runde.', 'STATE');
    const seat = room.narratorId === playerId ? -2 : room.seats.indexOf(playerId);
    if (seat === -1) return err('Du schaust in dieser Runde nur zu.', 'SPECTATOR');
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') return err('Ungültige Aktion.', 'INVALID');
    const v = typeof clientVersion === 'number' ? clientVersion : -1;
    const concurrent = CONCURRENT_ACTIONS.has(action.type);
    const own = room.lastActedAt.get(playerId) ?? -1;
    if (v > room.version || v < own || (!concurrent && v < room.version) || v < room.barrier) {
      return err('Diese Aktion kam zu spät – das Spiel ist schon weiter.', 'STALE');
    }
    const def = GAMES[room.gameId];
    try {
      room.state = def.action(room.state, seat, action, { rng: this.rng, isHost: room.hostId === playerId });
    } catch (e) {
      if (e instanceof GameError) return err(e.message, 'INVALID');
      throw e;
    }
    this.bump(room, !concurrent);
    room.lastActedAt.set(playerId, room.version);
    return { ok: true };
  }

  private bump(room: Room, barrier: boolean) {
    room.version++;
    if (barrier) room.barrier = room.version;
    room.touchedAt = this.now();
  }

  snapshot(room: Room, playerId: string): RoomSnapshot {
    const def = GAMES[room.gameId];
    const seat = room.seats.indexOf(playerId);
    const mySeat = room.status !== 'playing' ? null : room.narratorId === playerId ? -2 : seat >= 0 ? seat : null;
    const meta = META[room.gameId];
    return {
      code: room.code,
      gameId: room.gameId,
      status: room.status,
      you: playerId,
      isHost: room.hostId === playerId,
      seat: mySeat,
      narratorId: room.status === 'playing' ? room.narratorId : null,
      players: room.players.map((p) => ({
        id: p.id, name: p.name, connected: p.connections > 0, isHost: p.id === room.hostId,
        seat: room.status === 'playing' && room.seats.includes(p.id) ? room.seats.indexOf(p.id) : null,
      })),
      config: room.config,
      version: room.version,
      // Nur die für diesen Sitz erlaubte Sicht – private Daten anderer verlassen den Server nie.
      view: room.state ? def.view(room.state, mySeat) : null,
      gameStatus: room.state ? def.status(room.state) : null,
      seatNames: room.seats.map((id) => room.players.find((p) => p.id === id)?.name ?? '?'),
      min: meta.min,
      max: meta.max,
    };
  }

  /** Host-Wechsel und Aufräumen. Gibt geänderte Räume zurück. */
  sweep(): Room[] {
    const t = this.now();
    const changed: Room[] = [];
    for (const room of this.rooms.values()) {
      const anyone = room.players.some((p) => p.connections > 0);
      const lastSeen = Math.max(...room.players.map((p) => p.lastSeen), room.touchedAt);
      if ((!anyone && t - lastSeen > 30 * 60_000) || t - room.touchedAt > 12 * 3600_000) {
        this.rooms.delete(room.code);
        continue;
      }
      const host = room.players.find((p) => p.id === room.hostId);
      if (host && host.connections === 0 && t - host.lastSeen > 30_000 && anyone) {
        this.passHost(room);
        this.bump(room, false);
        changed.push(room);
      }
      // In der Lobby verschwinden Personen, die länger als 2 Minuten offline sind.
      if (room.status === 'lobby') {
        const before = room.players.length;
        room.players = room.players.filter((p) => p.connections > 0 || t - p.lastSeen < 120_000 || p.id === room.hostId);
        if (room.players.length !== before) { this.bump(room, false); changed.push(room); }
      }
    }
    return changed;
  }
}
