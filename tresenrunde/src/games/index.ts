import type { ComponentType } from 'react';
import type { GameId } from '../../shared/types';
import { Busfahrer } from './Busfahrer';
import { KingsCup } from './KingsCup';
import { Maexchen } from './Maexchen';
import { NochNie } from './NochNie';
import { Pferderennen } from './Pferderennen';
import { Schocken } from './Schocken';
import { WerEher } from './WerEher';
import { Zehntausend } from './Zehntausend';
import type { GameProps } from './types';

export const VIEWS: Record<GameId, ComponentType<GameProps>> = {
  kingscup: KingsCup, pferderennen: Pferderennen, busfahrer: Busfahrer, maexchen: Maexchen,
  nochnie: NochNie, wereher: WerEher, zehntausend: Zehntausend, schocken: Schocken,
};
