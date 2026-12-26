/**
 * MoYu MeiLong Puppet Cube I and II (src/puppet): a 4x4x4 exterior block lattice over an offset 3x3x3 mechanism.
 * Moves, legality (layer-straddle bandaging + the swept collision test) and piece poses all come from PuppetState;
 * nothing of that is re-implemented here.
 *
 * Tokens: for each of the six faces the outer-layer turn (U, U', U2) and the two-layer wide turn (Uw, Uw', Uw2), and
 * for the three middle slices M, E, S a quarter each way and a half turn. Layers are passed explicitly so the engine
 * does not substitute a wide turn for a blocked outer turn. A token the engine blocks in some state apply()s to null
 * (V1 never allows M/E/S in the solved shape; they are listed for V2 and for the odd V1 state that allows one).
 *
 * Stickers: every sticker the engine models (exterior ones plus the inner 3x3 sub-faces that shapeshifts reveal),
 * 45 for V1 and 54 for V2, each at the centroid of its polygon posed by its piece's integer rotation about the core
 * centre. A piece with at least two non-parallel stickers has its orientation fixed by them; the lone-sticker centre
 * pieces are single symmetric voxels, so turning one about its normal changes nothing mechanical and needs no tangent.
 * The engine has no fixed core, so whole-puzzle orientation is part of the state (stickers are reported as stored).
 */
import { FACE_ORDER, type FaceId, type PuppetVariantId, PUPPET_VARIANTS } from '../../../../src/puppet/config';
import { PUPPET_PIECES } from '../../../../src/puppet/pieces';
import { PuppetState, TURN_AXIS_SPEC } from '../../../../src/puppet/state';
import type { TurnAxisId } from '../../../../src/puppet/config';
import { mat3Vec } from '../../../../src/puzzle/vec';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const COLOUR_NAMES = ['blue', 'green', 'white', 'yellow', 'red', 'orange']; // by FACE_ORDER: U D F B R L

type Turns = -2 | -1 | 1 | 2;
interface TokenDef {
  axis: TurnAxisId;
  layers: readonly (-1 | 0 | 1)[];
  turns: Turns;
}

function puppetAdapter(variant: PuppetVariantId, id: string): EngineAdapter<PuppetState> {
  const pieces = PUPPET_PIECES[variant];
  const def: Record<string, TokenDef> = {};
  const inverse: Record<string, string> = {};
  const suffixes: ReadonlyArray<[string, Turns]> = [['', 1], ["'", -1], ['2', 2]];
  const add = (name: string, axis: TurnAxisId, layers: readonly (-1 | 0 | 1)[]) => {
    for (const [s, turns] of suffixes) def[name + s] = { axis, layers, turns };
    inverse[name] = `${name}'`;
    inverse[`${name}'`] = name;
    inverse[`${name}2`] = `${name}2`;
  };
  for (const face of FACE_ORDER) {
    const d = TURN_AXIS_SPEC[face].defaultLayer;
    add(face, face, [d]);
    add(`${face}w`, face, [0, d]);
  }
  for (const sl of ['M', 'E', 'S'] as const) add(sl, sl, [0]);
  const tokens = Object.keys(def);

  // per-piece sticker polygon centroids in the solved shape, computed once
  const stickerDefs = pieces.map((p) => p.stickers.map((st) => ({ centre: polygonCentroid(st.verts3d), normal: st.normal, face: st.face })));

  return {
    id,
    title: PUPPET_VARIANTS[variant].name,
    app: 'puppet',
    colours: COLOUR_NAMES,
    tokens,
    inverse,
    solved: () => PuppetState.solved(variant),
    apply(state, token) {
      const t = def[token];
      const next = state.clone();
      const chk = next.checkTurn(t.axis, t.turns, 'auto', t.layers);
      if (!chk.ok) return null;
      next.apply(chk.move, false);
      return next;
    },
    stickers(state): StickerFrame[] {
      const out: StickerFrame[] = [];
      pieces.forEach((p, i) => {
        stickerDefs[i].forEach((sd, k) => {
          const centre: Vec3 = state.transformPoint(i, sd.centre);
          const normal: Vec3 = mat3Vec(state.matrix(i), sd.normal);
          out.push({ key: `${p.name}:${k}`, colour: FACE_ORDER.indexOf(sd.face as FaceId), centre, normal });
        });
      });
      return out;
    },
    notes: [
      `${variant}: ${pieces.length} pieces, ${pieces.reduce((n, p) => n + p.stickers.length, 0)} stickers (exterior and inner 3x3 faces)`,
      'tokens are outer, wide (two-layer) and middle-slice turns with explicit layers; half turns included',
      'no fixed core: whole-puzzle orientation is part of the state',
    ],
  };
}

export const adapters: EngineAdapter<PuppetState>[] = [
  puppetAdapter('v1', 'moyu-puppet-cube-1'),
  puppetAdapter('v2', 'moyu-puppet-cube-2'),
];
