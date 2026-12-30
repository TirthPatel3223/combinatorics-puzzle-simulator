import type { BandagedId } from '../ids';
import type { ScramblePlan, Spec } from '../spec';
import * as big from './big';
import * as boxes from './boxes';
import type { Draft } from './common';
import * as fused from './fused';
import * as hidden from './hidden';
import * as joined from './joined';
import * as joinedShapes from './joinedShapes';
import * as overlapping from './overlapping';
import * as rules from './rules';
import { PLANS } from './scrambles';
import * as shapes from './shapes';
import * as stops from './stops';
import * as tiled from './tiled';

const MAKE: Readonly<Record<BandagedId, (pattern?: string | null) => Draft>> = {
  'tomz-constrained-cube-90': rules.constrained90,
  'tomz-constrained-cube-180': rules.constrained180,
  'tomz-constrained-cube-270': rules.constrained270,
  'tomz-constrained-cube-ultimate': rules.constrainedUltimate,
  'okamoto-quarter-turn-cube': rules.quarterTurn,
  'okamoto-latch-cube': rules.latchCube,
  'okamoto-latch-cube-2': rules.latchCube2,
  'evgeniy-cross-road-cube': rules.crossRoad,
  'evgeniy-edge-road-cube': stops.edgeRoad,
  'evgeniy-corner-road-cube': stops.cornerRoad,
  'evgeniy-belt-road-cube': stops.beltRoad,
  'tomz-constrained-cube-mix-1': stops.mix1,
  'tomz-constrained-cube-mix-2': stops.mix2,
  'tomz-constrained-cube-mix-3': stops.mix3,
  'tomz-constrained-180-hybrid': stops.hybrid180,
  'okamoto-latch-cube-3': stops.latchCube3,
  'tim-button-cube': rules.buttonCube,
  'cubestyle-constrained-3x3x2': rules.constrained332,
  'verypuzzle-slip-3x3': rules.slip,
  'david-tricky-cube': rules.tricky,
  'calvins-padlock-cube': boxes.padlock,
  'calvins-bandaged-2x2-asymmetric': tiled.asymmetric2,
  'calvins-bandaged-2x2-latch': tiled.latch2,
  'calvins-bandaged-2x2-symmetric': tiled.symmetric2,
  'calvins-maze-300-cube': tiled.maze300,
  'evgeniy-spiral-3x3': tiled.spiral3,
  'cubetwist-bandaged-kit': tiled.kit,
  'z-bandaged-cube-a': tiled.zA,
  'z-bandaged-cube-b': tiled.zB,
  'z-bandaged-cube-c': tiled.zC,
  'calvins-4x4-challenger': tiled.challenger,
  'evgeniy-bricks-4x4': tiled.bricks4,
  'evgeniy-fence-4x4': tiled.fence4,
  'evgeniy-spiral-4x4': tiled.spiral4,
  'witeden-ai-bandaged-cube': tiled.aiCube,
  'evgeniy-spiral-5x5': tiled.spiral5,
  'chimera-5x5-asymmetric': tiled.chimera5,
  'harley-jammed-512': tiled.harley512,
  'justin-pocket-change': tiled.pocketChange,
  'cubetwist-4x4-wall-cube': big.wall4,
  'cubetwist-4x4-b234': big.b234,
  'cubetwist-4x4-b334': big.b334,
  'cubetwist-4x4-b443a': big.b443a,
  'cubetwist-4x4-b244': big.b244,
  'cubetwist-bandaged-revenge-3': big.revenge3,
  'calvins-dia-cube-4x4': big.dia4,
  'calvins-burr-cube-5': big.burr5,
  'calvins-master-6x6-ai-bandage': big.master6,
  'cubetwist-bandaged-pyraminx': shapes.pyraminx,
  'okamoto-lattice-cube': shapes.lattice,
  'eitans-tricube': shapes.triCube,
  'calvins-evil-twin-4x4': fused.evilTwin,
  'devil-twin-5x5': fused.devilTwin,
  'muscle-man': fused.muscleMan,
  'x-cube-master': boxes.xCube,
  'witeden-camouflage-3x3x3': boxes.camouflage,
  'witeden-roadblock-1': boxes.roadblock1,
  'witeden-roadblock-2': boxes.roadblock2,
  'troy-3d-star': shapes.star3d,
  'troy-truncated-3d-star': shapes.truncatedStar,
  '3x3-double-cube-1': joined.doubleCube1,
  '3x3-double-cube-2': joined.doubleCube2,
  '3x3-double-cube-3': joined.doubleCube3,
  '3x3-triple-cube-1': joined.tripleCube1,
  '3x3-triple-cube-2': joined.tripleCube2,
  'conjoined-triple-3x3': joined.conjoinedTriple,
  '4x4-double-cube': joined.doubleCube4,
  '5x5-double-cube': joined.doubleCube5,
  'glubicle-double-2x2': joined.glubicle2,
  'glubicle-double-3x3': joined.glubicle3,
  'hybrid-siamese-3x3-2x2': joined.hybrid32,
  'hybrid-siamese-4x4-3x3': joined.hybrid43,
  'double-megaminx': joinedShapes.doubleMegaminx,
  'triple-megaminx': joinedShapes.tripleMegaminx,
  'double-pyraminx-v1': joinedShapes.doublePyraminx1,
  'double-pyraminx-v2': joinedShapes.doublePyraminx2,
  'benjy-siamese-octagon': joinedShapes.benjyOctagon,
  'siamese-octagon-cube': joinedShapes.octagonCube,
  'siamese-cube-octagon-cube': joinedShapes.cubeOctagonCube,
  'siamese-octagon-cube-octagon': joinedShapes.octagonCubeOctagon,
  'siamese-mirror-cube-1': joinedShapes.siameseMirror1,
  'siamese-mirror-cube-2': joinedShapes.siameseMirror2,
  'tony-overlapping-cube': joinedShapes.overlappingCube,
  ...hidden.HIDDEN_MAKE,
  'tony-ball-in-cube': overlapping.ballInCube,
  'tony-v-dome-cube': overlapping.vDome,
  'tony-v-robot-cube': overlapping.vRobot,
  'tony-trophy-infinity-cube': overlapping.trophyInfinity,
};

const PLAN: ScramblePlan = { moves: 40 };
/** Joined puzzles turn freely, so a plain walk mixes them; it has to be longer the more pieces there are, or the more ways are blocked. */
const JOINED: Partial<Record<BandagedId, ScramblePlan>> = {
  '3x3-triple-cube-1': { moves: 60, walks: 4 }, '3x3-triple-cube-2': { moves: 60, walks: 4 }, 'conjoined-triple-3x3': { moves: 60, walks: 4 },
  'siamese-cube-octagon-cube': { moves: 60, walks: 4 }, 'siamese-octagon-cube-octagon': { moves: 60, walks: 4 },
  '4x4-double-cube': { moves: 60, walks: 3 }, '5x5-double-cube': { moves: 80, walks: 2 }, 'hybrid-siamese-4x4-3x3': { moves: 50, walks: 4 },
  'double-megaminx': { moves: 60, walks: 3 }, 'triple-megaminx': { moves: 90, walks: 2 },
  'siamese-mirror-cube-1': { moves: 80, walks: 1 }, 'siamese-mirror-cube-2': { moves: 80, walks: 1 }, 'double-pyraminx-v2': { moves: 40, walks: 2 },
};

/** `pattern` picks one of the ready patterns of the DIY kit. */
export function specOf(id: BandagedId, pattern?: string | null): Spec {
  const draft = MAKE[id](pattern);
  const plan = id === 'cubetwist-bandaged-kit' && pattern && pattern !== 'block' ? undefined : PLANS[id];
  return { id, ...draft, scramble: { ...PLAN, ...JOINED[id], ...draft.scramble, ...plan } };
}
