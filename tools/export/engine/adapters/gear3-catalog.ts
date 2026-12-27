/**
 * The Unified 3x3x3 Gear Family (src/gear3), one adapter per catalog model: Gear Ball, Gear Barrel, Gear Egg and
 * Gear Mastermorphix. All four share one mechanism (all 12 edges geared), so they share one move set: the twelve
 * 180 degree turns X2 and X2' (X in U D F B L R). A 90 degree turn jams the gears; X4 is two X2, not a token. The
 * engine never blocks a token, so there is one shape. `legality` is therefore trivially "always legal"
 * (Gear3State.isMoveLegal is still consulted, never re-implemented).
 *
 * State: `ori[piece]` (24 cube rotations) for 8 corners, 6 centres and 12 edge bases, and `spin[edge]` (0..5, 60
 * degree steps of the cog about the edge's radial axis). A cog's world pose is `cogMatrix = base * R(spin)`; a base
 * flipped 180 degrees about its radial axis together with a spin of 3 steps gives the same cog pose, which is why
 * an unstickered base needs no frames of its own (the cog's frames already show base-flip-plus-spin).
 *
 * Frames: a piece's stickers are given in the solved pose and carried by delta = (current matrix) * (home matrix)^T,
 * so a sticker follows its piece exactly, including the edge cog, which rides the cog matrix (it tilts 60 degrees
 * per spin step) while the edge base rides the base matrix.
 *   corner  : 3 stickers, one on each cube face of the corner
 *   centre  : 1 sticker (Ball: plain square, no tangent; Barrel / Egg: a supercube centre, so a tangent shows its
 *             quarter-turn orientation, matching Gear3State.isSolved's exact centre test)
 *   cog     : 2 crown stickers, one on each face of the edge, near the edge (the cog turns with spin)
 *   base    : 2 bracket stickers, one on each face, nearer the centre (Ball only: stickeredEdgeBases)
 *
 * Models:
 *   gear-ball          6 colours, 78 stickers (13 per face), centres plain, edge bases stickered (165,888 states).
 *   gear-barrel        6 colours, 54 stickers, supercube centres.
 *   gear-egg           really monochrome ("shape only"); modelled with the 6 face-zone colours so a piece's slot
 *                      and orientation (which its ovoid curvature shows) are visible, matching the engine's exact
 *                      isSolved. 54 stickers, supercube centres.
 *   gear-mastermorphix 4 colours, the pillowed tetrahedron's face zones, found the way the renderer does it: the zone
 *                      is the tetrahedron face whose normal (-1,1,1), (1,-1,1), (1,1,-1), (-1,-1,-1) is most aligned;
 *                      a tile lies in every zone its piece touches. Corners on a face centre (UFL DFR UBR DBL) are
 *                      one tile, the other four corners are three tiles (one per adjacent zone), each cube centre
 *                      sits on a tetrahedral edge and so has two tiles, each edge cog has its two crowns.
 */
import { GEAR3_CATALOG, type Gear3Spec } from '../../../../src/gear3/catalog';
import { CUBE_GROUP, FACE_NORMAL, FACES } from '../../../../src/gear3/geometry';
import { buildGear3Model, type Gear3Model } from '../../../../src/gear3/model';
import { formatMove } from '../../../../src/gear3/notation';
import { type Gear3Move } from '../../../../src/gear3/moves';
import { Gear3State } from '../../../../src/gear3/state';
import {
  type Mat3,
  type Vec3,
  add,
  dot,
  mat3Mul,
  mat3Transpose,
  mat3Vec,
  normalize,
  scale,
  sub,
} from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const MOVES: Gear3Move[] = FACES.flatMap((face) => [
  { face, amount: 2 },
  { face, amount: -2 },
]);
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m, false), m]));
const TOKENS = [...BY_TOKEN.keys()];
const INVERSE: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`]));

// Where stickers sit on a cube face (distance from the face centre along the other axis, in model units).
const COG_CROWN = 0.75; // near the edge, on the cog
const BASE_BRACKET = 0.45; // between the cog and the centre, on the edge base

const axisOf = (v: Vec3): number => v.findIndex((x) => Math.abs(x) > 0.5);
const unit = (axis: number, sign: number): Vec3 => [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
const faceIndex = (n: Vec3): number => FACES.findIndex((f) => dot(FACE_NORMAL[f], n) > 0.99);

/** A sticker in the solved pose; `part` says which rigid body carries it. */
interface HomeSticker {
  readonly key: string;
  readonly piece: number;
  readonly part: 'base' | 'cog';
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
}

// ---- Mastermorphix zones -------------------------------------------------------------------------------------
const TET_N: readonly Vec3[] = [
  [-1, 1, 1],
  [1, -1, 1],
  [1, 1, -1],
  [-1, -1, -1],
];
const TET_UNIT = TET_N.map((n) => normalize(n));
const TET_OFFSET = 1.66; // sphere centre = -n * offset, radius 2.65 (src/gear3/render/envelopes.ts)
const TET_COLOURS = ['F-green', 'R-red', 'B-blue', 'D-yellow'];

const zoneOf = (p: Vec3): number => TET_N.reduce((best, n, i) => (dot(n, p) > dot(TET_N[best], p) ? i : best), 0);
const capNormal = (zone: number, p: Vec3): Vec3 => normalize(add(p, scale(TET_UNIT[zone], TET_OFFSET)));
const perp = (v: Vec3, along: Vec3): Vec3 => sub(v, scale(along, dot(v, along)));

function zonesAt(dir: Vec3): number[] {
  const d = TET_N.map((n) => dot(n, dir));
  const m = Math.max(...d);
  return d.map((x, i) => (x > m - 1e-9 ? i : -1)).filter((i) => i >= 0);
}

// ---- Home stickers ---------------------------------------------------------------------------------------------
function homeStickers(model: Gear3Model): HomeSticker[] {
  const spec = model.spec;
  const morphix = spec.shape === 'mastermorphix';
  const out: HomeSticker[] = [];
  for (const p of model.pieces) {
    if (p.kind === 'corner') {
      const pos = p.homePos;
      if (morphix) {
        const u = normalize(pos);
        const zs = zonesAt(pos);
        for (const z of zs) {
          let c: Vec3;
          if (zs.length === 1) c = scale(u, 1.2);
          else c = scale(normalize(add(u, scale(normalize(perp(TET_UNIT[z], u)), 0.5))), 1.3);
          out.push({ key: `${p.id}:z${z}`, piece: p.id, part: 'base', colour: z, centre: c, normal: capNormal(z, c) });
        }
      } else {
        for (let k = 0; k < 3; k++) {
          const c = scale(pos, 0.7);
          const centre: Vec3 = [k === 0 ? pos[0] : c[0], k === 1 ? pos[1] : c[1], k === 2 ? pos[2] : c[2]];
          const normal = unit(k, pos[k]);
          out.push({ key: `${p.id}:${k}`, piece: p.id, part: 'base', colour: faceIndex(normal), centre, normal });
        }
      }
    } else if (p.kind === 'centre') {
      const v = p.homePos;
      if (morphix) {
        const zs = zonesAt(v);
        const mean = scale(zs.reduce((s, z) => add(s, TET_UNIT[z]), [0, 0, 0] as Vec3), 1 / zs.length);
        for (const z of zs) {
          const d = normalize(perp(sub(TET_UNIT[z], mean), v));
          const c = add(scale(v, 1.1), scale(d, 0.25));
          out.push({ key: `${p.id}:z${z}`, piece: p.id, part: 'base', colour: z, centre: c, normal: capNormal(z, c) });
        }
      } else {
        const axis = axisOf(v);
        const t = unit(axis === 1 ? 0 : 1, 1);
        out.push({
          key: `${p.id}:0`,
          piece: p.id,
          part: 'base',
          colour: faceIndex(v),
          centre: v,
          normal: v,
          ...(spec.supercubeCentres ? { tangent: t } : {}),
        });
      }
    } else {
      // edge: two faces, along the axes where homePos is non-zero
      const axes = [0, 1, 2].filter((a) => Math.abs(p.homePos[a]) > 0.5);
      const mk = (part: 'cog' | 'base', along: number) => {
        axes.forEach((a, i) => {
          const b = axes[1 - i];
          const centre: Vec3 = [0, 0, 0];
          const c = centre as number[];
          c[a] = p.homePos[a];
          c[b] = p.homePos[b] * along;
          const normal = unit(a, p.homePos[a]);
          const colour = morphix ? zoneOf(centre) : faceIndex(normal);
          out.push({ key: `${p.id}:${part}${i}`, piece: p.id, part, colour, centre, normal });
        });
      };
      mk('cog', COG_CROWN);
      if (spec.stickeredEdgeBases) mk('base', BASE_BRACKET);
    }
  }
  return out;
}

function gear3Adapter(spec: Gear3Spec): EngineAdapter<Gear3State> {
  const model = buildGear3Model(spec);
  const homes = homeStickers(model);
  const homeT: Mat3[] = model.pieces.map((p) => mat3Transpose(CUBE_GROUP.elements[p.homeOri]));
  const morphix = spec.shape === 'mastermorphix';
  return {
    id: spec.id,
    title: `${spec.name} (3x3x3 gear family)`,
    app: 'gear3',
    colours: morphix ? TET_COLOURS : FACES.map((f) => `${f}`),
    tokens: TOKENS,
    inverse: INVERSE,
    solved: () => Gear3State.solved(model),
    apply(state, token) {
      const m = BY_TOKEN.get(token);
      if (!m) throw new Error(`unknown token ${token}`);
      if (!state.isMoveLegal(m)) return null;
      const next = state.clone();
      next.apply(m);
      return next;
    },
    stickers(state): StickerFrame[] {
      const delta: Mat3[] = model.pieces.map((p) => mat3Mul(CUBE_GROUP.elements[state.ori[p.id]], homeT[p.id]));
      const cogDelta: (Mat3 | undefined)[] = model.pieces.map((p) =>
        p.kind === 'edge' && p.geared ? mat3Mul(state.cogMatrix(p.edgeIndex), homeT[p.id]) : undefined,
      );
      return homes.map((h) => {
        const d = h.part === 'cog' ? cogDelta[h.piece]! : delta[h.piece];
        return {
          key: h.key,
          colour: h.colour,
          centre: mat3Vec(d, h.centre),
          normal: mat3Vec(d, h.normal),
          ...(h.tangent ? { tangent: mat3Vec(d, h.tangent) } : {}),
        };
      });
    },
    notes: [
      'tokens X2 / X2 prime only: every face is geared, 90 degree turns jam; never blocked, one shape',
      'cog crowns ride the cog matrix (base * spin), edge-base brackets ride the base matrix; hidden base flip + spin 3 equals the same cog pose',
      spec.stickeredEdgeBases ? 'Gear Ball: edge bases carry bracket stickers (78 tiles)' : 'edge bases carry no stickers; only cog crowns show',
      spec.supercubeCentres && !morphix ? 'supercube centres: a tangent shows the centre quarter-turn orientation' : 'centres carry no tangent',
      spec.id === 'gear-egg' ? 'real egg is monochrome; the 6 face-zone colours stand in for the shape cues that identify each piece slot and orientation (engine isSolved is exact)' : '',
      morphix ? 'colours = the 4 tetrahedron face zones, tiles per (piece, zone) as the renderer cuts them' : '',
      'no fixed core: whole-cube rotation is part of the state (opposite layer stays put), as the engine stores it',
    ].filter((s) => s.length > 0),
  };
}

// The LanLan shapes have no solver ladder yet: their sticker places are not modelled here.
export const adapters: EngineAdapter<Gear3State>[] = GEAR3_CATALOG.filter((s) => !s.unreleased && s.family !== 'lanlan').map(gear3Adapter);
