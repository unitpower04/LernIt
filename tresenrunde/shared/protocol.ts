import type { GameId, Status } from './types';

export interface PlayerInfo { id: string; name: string; connected: boolean; isHost: boolean; seat: number | null }
export interface RoomSnapshot {
  code: string;
  gameId: GameId;
  status: 'lobby' | 'playing';
  you: string;
  isHost: boolean;
  /** -2 = Spielleitung (Werwolf). */
  seat: number | null;
  narratorId: string | null;
  players: PlayerInfo[];
  config: any;
  version: number;
  view: any;
  gameStatus: Status | null;
  seatNames: string[];
  min: number;
  max: number;
}
export type Ack<T = {}> = ({ ok: true } & T) | { ok: false; error: string; code?: string };

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
export const normalizeCode = (c: string) => (c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);
export const cleanName = (n: unknown) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 20) : '');
/** Aktionen, die mehrere Personen gleichzeitig abgeben dürfen. */
export const CONCURRENT_ACTIONS = new Set(['vote', 'pick', 'ready', 'ack', 'wolf', 'peek', 'dayVote', 'electVote']);
