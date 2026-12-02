import type { GameDef, GameId } from '../types';
import { kingscup } from './kingscup';
import { werwolf } from './werwolf';
import { busfahrer } from './busfahrer';
import { maexchen } from './maexchen';
import { nochnie } from './nochnie';
import { wereher } from './wereher';
import { zehntausend } from './zehntausend';
import { schocken } from './schocken';

export const GAMES: Record<GameId, GameDef> = {
  kingscup, werwolf, busfahrer, maexchen, nochnie, wereher, zehntausend, schocken,
};
