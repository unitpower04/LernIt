import { seeded, type Rng } from '../shared/rng';
import type { Ctx, GameDef } from '../shared/types';

export const ctx = (rng: Rng = seeded(42), isHost = true): Ctx => ({ rng, isHost });

/** Spielt automatisch, bis das Spiel vorbei ist (mit Zugbegrenzung gegen Endlosschleifen). */
export function playUntilOver<S>(def: GameDef<S>, state: S, choose: (s: S, actor: number) => { seat?: number; action: any }, rng: Rng, maxSteps = 5000) {
  let s = state;
  for (let i = 0; i < maxSteps; i++) {
    const st = def.status(s);
    if (st.over) return { state: s, steps: i };
    const { seat, action } = choose(s, st.actor ?? 0);
    s = def.action(s, seat ?? st.actor ?? 0, action, ctx(rng));
  }
  throw new Error('Spiel endet nicht');
}
