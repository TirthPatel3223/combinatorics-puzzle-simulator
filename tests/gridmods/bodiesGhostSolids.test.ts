import { GHOST_SOLIDS } from '../../src/gridmods/ghostSolids';
import type { GridModId } from '../../src/gridmods/ids';
import { checkBodies } from './bodies';

checkBodies(Object.keys(GHOST_SOLIDS) as GridModId[]);
