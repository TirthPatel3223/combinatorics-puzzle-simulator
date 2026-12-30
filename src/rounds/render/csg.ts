/** All the solids of a puzzle: its parts in their order, then what never moves. */
import type { ManifoldToplevel } from 'manifold-3d';
import type { RoundId } from '../ids';
import { CROSSING_OF, crossings } from '../puzzles/arecibo';
import { ELIAC, ELIAC_MIDDLE } from '../puzzles/eliac';
import type { P2, Tile } from '../puzzles/flat';
import { frameOf } from '../puzzles/frames';
import { PRINTS, prints } from '../puzzles/rings';
import { GERANIUM_OF, type GeraniumId, geraniums, middleOf } from '../puzzles/geranium';
import { buildCircles } from './circles';
import { buildCrossing } from './crossing';
import { FLAT_FOOT, FLAT_TOP, flatPiece, plate } from './flat';
import { buildHexShaper } from './hexshaper';
import { buildHungarian } from './hungarian';
import type { BuiltPart } from './mesh';
import { blackRing, ringPiece } from './rings';
import { buildScrew } from './screw';
import { buildSnow } from './snow';
import { buildSuperStar } from './superstar';
import { buildUfo } from './ufo';

/** Pieces in a frame of acrylic; the frame's three colours are the last ones of the puzzle. */
function framed(id: GeraniumId | 'eliac-puzzle', tiles: readonly Tile[], middle: P2, circles: readonly P2[], colors: number): BuiltPart[] {
  return [...tiles.map((t) => flatPiece(t, FLAT_TOP, FLAT_FOOT)), plate(frameOf(id, middle), circles, { acrylic: colors - 3, screw: colors - 2, dark: colors - 1 })];
}

export async function buildParts(id: RoundId, kernel: () => Promise<ManifoldToplevel>): Promise<BuiltPart[]> {
  switch (id) {
    case 'kanyon-2-circle-puzzle':
    case 'kanyon-wavy-2-circle-puzzle':
      return buildCircles(id === 'kanyon-wavy-2-circle-puzzle');
    case 'verypuzzle-seven-star-ufo':
      return buildUfo(await kernel());
    case 'hungarian-rings':
      return buildHungarian(await kernel());
    case 'verypuzzle-hex-shaper':
      return buildHexShaper();
    case 'verypuzzle-snow-mystery':
      return buildSnow();
    case 'verypuzzle-super-star':
      return buildSuperStar();
    case 'verypuzzle-eliac':
      return framed('eliac-puzzle', ELIAC, ELIAC_MIDDLE, [[-ELIAC_MIDDLE[0], 0], ELIAC_MIDDLE], 6);
    case 'oskar-screw-enigma':
      return buildScrew();
    case 'pocket-quatrium':
    case 'pocket-tritium':
    case 'bauhinium':
    case 'bauhinium-plus':
    case 'curvystar':
    case '9p-ring': {
      const { parts, colors } = prints[id];
      const { half } = PRINTS[id];
      return [...(parts as readonly Tile[]).map((t) => ringPiece(t, half, colors.length / 2)), blackRing(PRINTS[id])];
    }
    case 'arecibo':
    case 'arecibo-plus':
    case 'rainbow-arecibo':
    case 'rainbow-arecibo-plus':
    case 'pyramium':
    case 'verypuzzle-algol': {
      const { parts, colors } = crossings[CROSSING_OF[id]];
      return buildCrossing(CROSSING_OF[id], parts as readonly Tile[], colors.length);
    }
    default: {
      const own = GERANIUM_OF[id];
      const { parts, grips, colors } = geraniums[own];
      return framed(own, parts as readonly Tile[], middleOf(own), grips.map(({ at }): P2 => [at[0], -at[2]]), colors.length);
    }
  }
}
