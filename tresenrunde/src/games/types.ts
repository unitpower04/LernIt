import type { Mode, Status } from '../../shared/types';

export interface GameProps<V = any> {
  v: V;
  /** Eigener Sitz (online) bzw. die Person, die gerade das Gerät hält (lokal). */
  seat: number | null;
  act: (action: any) => void;
  mode: Mode;
  isHost: boolean;
  busy: boolean;
  status: Status;
  names: string[];
}
export const you = (p: GameProps, i: number | null) => (i === null ? '' : p.mode === 'online' && p.seat === i ? 'Du' : p.names[i]);
export const canAct = (p: GameProps) => !p.busy && p.status.actor !== null && p.seat === p.status.actor;
