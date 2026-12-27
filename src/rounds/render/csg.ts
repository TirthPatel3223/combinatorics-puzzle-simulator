/** All the solids of a puzzle: its parts in their order, then what never moves. */
import type { ManifoldToplevel } from 'manifold-3d';
import type { RoundId } from '../ids';
import { buildCircles } from './circles';
import type { BuiltPart } from './mesh';
import { buildUfo } from './ufo';

export const buildParts = async (id: RoundId, kernel: () => Promise<ManifoldToplevel>): Promise<BuiltPart[]> => (id === 'verypuzzle-seven-star-ufo' ? buildUfo(await kernel()) : buildCircles(id === 'kanyon-wavy-2-circle-puzzle'));
