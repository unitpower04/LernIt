import type { ComponentType } from 'react';
import type { GameId } from '../../shared/types';
import { Busfahrer } from './Busfahrer';
import { KingsCup } from './KingsCup';
import { Maexchen } from './Maexchen';
import { NochNie } from './NochNie';
import { Schocken } from './Schocken';
import { WerEher } from './WerEher';
import { Werwolf } from './Werwolf';
import { Zehntausend } from './Zehntausend';
import type { GameProps } from './types';

export const VIEWS: Record<GameId, ComponentType<GameProps>> = {
  kingscup: KingsCup, werwolf: Werwolf, busfahrer: Busfahrer, maexchen: Maexchen,
  nochnie: NochNie, wereher: WerEher, zehntausend: Zehntausend, schocken: Schocken,
};
