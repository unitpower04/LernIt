import type { Rng } from './rng';

export type GameId =
  | 'kingscup' | 'werwolf' | 'busfahrer' | 'maexchen'
  | 'nochnie' | 'wereher' | 'zehntausend' | 'schocken';

export type Mode = 'local' | 'online';

export interface Ctx {
  rng: Rng;
  /** Darf Moderationsaktionen ausführen (lokal immer true, online nur der Host). */
  isHost: boolean;
}

export interface Status {
  /** Sitz, der jetzt handeln muss (null = jeder / Host moderiert). */
  actor: number | null;
  /** Sitz, dessen private Inhalte gerade gezeigt werden (lokal: Weitergabebildschirm). */
  privateFor: number | null;
  over: boolean;
  /** Kurzer Text: was als Nächstes passiert. */
  hint: string;
}

export interface GameDef<S = any, A = any, C = any> {
  id: GameId;
  defaultConfig: C;
  setup(names: string[], config: C, mode: Mode, rng: Rng): S;
  /** Wirft GameError bei ungültigen Aktionen. Darf state nicht verändern. */
  action(state: S, seat: number, action: A, ctx: Ctx): S;
  /** Sicht für einen Sitz (null = öffentliche Sicht ohne Privates). */
  view(state: S, seat: number | null): unknown;
  status(state: S): Status;
  /** Spielt der Host als Spielleitung ohne eigenen Sitz mit? */
  usesNarrator?(config: C): boolean;
}

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}

export function fail(msg: string): never {
  throw new GameError(msg);
}

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
