/**
 * The seven LanLan gear shapes of src/gear3 (Gear Octahedron, Rhombic Dodecahedron, Hexadecahedron, Tetrakaidecahedron,
 * Hexagonal Prism, Hexagonal Dipyramid, Tetra-Pyramid) and the LanLan Gear Megaminx, which plays the same engine. They are the Gear Cube mechanism in another body: the same
 * pieces, the same twelve half turns X2 / X2' as gear3-catalog.ts, never blocked.
 *
 * The bodies are not modelled here. What a solved one must show is taken from the engine's own test
 * (Gear3State.isSolved), and the stickers are laid on the cube so that exactly the states that test calls alike look
 * alike:
 *   corner   three stickers in the cube's face colours; where the corners look alike (`lookAlike: 'corners'`) one sticker
 *            on the corner's diagonal, in one colour.
 *   centre   one sticker in its face colour, with a tangent where its turn shows (`supercubeCentres`), folded to a line
 *            where a half turn does not (`halfTurnCentres`); where the centres look alike, one colour and no tangent.
 *   gear     two crown stickers that ride the cog (base and spin), and two bracket stickers on the edge base where the
 *            bases are told apart (`stickeredEdgeBases`, and the centres do not look alike).
 *            `flatGears`: the gear lies whole on one face, neither its spin nor a flip of its base shows: two stickers on
 *            the base in one colour of that gear's own, none on the cog.
 * So the count of visible states is the count of what the engine's solved test can tell apart; the true colours of the
 * body (eight on the octahedron, twelve on the rhombic dodecahedron) split the states the same way if that test is right.
 */
import { GEAR3_CATALOG, type Gear3Spec } from '../../../../src/gear3/catalog';
import { CUBE_GROUP, FACE_NORMAL, FACES } from '../../../../src/gear3/geometry';
import { buildGear3Model } from '../../../../src/gear3/model';
import { GEAR_MEGAMINX_SPEC } from '../../../../src/gearmegaminx/model';
import { type Gear3Move } from '../../../../src/gear3/moves';
import { formatMove } from '../../../../src/gear3/notation';
import { Gear3State } from '../../../../src/gear3/state';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const MOVES: Gear3Move[] = FACES.flatMap((face) => [
  { face, amount: 2 },
  { face, amount: -2 },
]);
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m, false), m]));
const TOKENS = [...BY_TOKEN.keys()];
const INVERSE: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`]));

const COG_CROWN = 0.75;
const BASE_BRACKET = 0.45;
const unit = (axis: number, sign: number): Vec3 => [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
const faceIndex = (n: Vec3): number => FACES.findIndex((f) => dot(FACE_NORMAL[f], n) > 0.99);

interface Home {
  readonly key: string;
  readonly piece: number;
  readonly part: 'base' | 'cog';
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
  /** The tangent is a line: its angle is doubled. */
  readonly line?: boolean;
}

/** Two unit vectors across a cube-face normal, a function of the normal alone. */
function planeOf(n: Vec3): [Vec3, Vec3] {
  const a = n.findIndex((x) => Math.abs(x) > 0.5);
  return [unit((a + 1) % 3, 1), unit((a + 2) % 3, n[a] > 0 ? 1 : -1)];
}

function lanlan(spec: Gear3Spec): EngineAdapter<Gear3State> {
  let made: { model: ReturnType<typeof buildGear3Model>; homes: Home[]; homeT: Mat3[]; colours: string[] } | undefined;
  const get = () => {
    if (made) return made;
    const model = buildGear3Model(spec);
    const colours = FACES.map((f) => `${f}`);
    const colour = (name: string) => (colours.includes(name) ? colours.indexOf(name) : colours.push(name) - 1);
    const homes: Home[] = [];
    const bases = spec.stickeredEdgeBases && spec.lookAlike !== 'centres';
    for (const p of model.pieces) {
      const pos = p.homePos;
      if (p.kind === 'corner') {
        if (spec.lookAlike === 'corners') {
          const n = normalize(pos);
          homes.push({ key: `${p.id}:0`, piece: p.id, part: 'base', colour: colour('corner'), centre: pos, normal: n });
        } else
          for (let k = 0; k < 3; k++) {
            const c = scale(pos, 0.7);
            const centre: Vec3 = [k === 0 ? pos[0] : c[0], k === 1 ? pos[1] : c[1], k === 2 ? pos[2] : c[2]];
            const normal = unit(k, pos[k]);
            homes.push({ key: `${p.id}:${k}`, piece: p.id, part: 'base', colour: faceIndex(normal), centre, normal });
          }
      } else if (p.kind === 'centre') {
        const alike = spec.lookAlike === 'centres';
        const axis = pos.findIndex((x) => Math.abs(x) > 0.5);
        homes.push({
          key: `${p.id}:0`,
          piece: p.id,
          part: 'base',
          colour: alike ? colour('centre') : faceIndex(pos),
          centre: pos,
          normal: pos,
          ...(spec.supercubeCentres && !alike ? { tangent: unit(axis === 1 ? 0 : 1, 1), line: !!spec.halfTurnCentres } : {}),
        });
      } else {
        const axes = [0, 1, 2].filter((a) => Math.abs(pos[a]) > 0.5);
        const mk = (part: 'cog' | 'base', along: number, own?: number) => {
          axes.forEach((a, i) => {
            const b = axes[1 - i];
            const centre: Vec3 = [0, 0, 0];
            (centre as number[])[a] = pos[a];
            (centre as number[])[b] = pos[b] * along;
            const normal = unit(a, pos[a]);
            homes.push({ key: `${p.id}:${part}${i}`, piece: p.id, part, colour: own ?? faceIndex(normal), centre, normal });
          });
        };
        if (spec.flatGears && p.geared) mk('base', BASE_BRACKET, colour(`gear ${p.edgeIndex}`));
        else {
          if (p.geared) mk('cog', COG_CROWN);
          if (bases || !p.geared) mk('base', BASE_BRACKET);
        }
      }
    }
    return (made = { model, homes, homeT: model.pieces.map((p) => mat3Transpose(CUBE_GROUP.elements[p.homeOri])), colours });
  };
  return {
    id: spec.id,
    title: `${spec.name} (3x3x3 gear family)`,
    app: 'gear3',
    get colours() {
      return get().colours;
    },
    tokens: TOKENS,
    inverse: INVERSE,
    solved: () => Gear3State.solved(get().model),
    apply(state, token) {
      const m = BY_TOKEN.get(token);
      if (!m) throw new Error(`unknown token ${token}`);
      if (!state.isMoveLegal(m)) return null;
      const next = state.clone();
      next.apply(m);
      return next;
    },
    stickers(state): StickerFrame[] {
      const { model, homes, homeT } = get();
      const delta: Mat3[] = model.pieces.map((p) => mat3Mul(CUBE_GROUP.elements[state.ori[p.id]], homeT[p.id]));
      const cogDelta: (Mat3 | undefined)[] = model.pieces.map((p) => (p.kind === 'edge' && p.geared ? mat3Mul(state.cogMatrix(p.edgeIndex), homeT[p.id]) : undefined));
      return homes.map((h) => {
        const d = h.part === 'cog' ? cogDelta[h.piece]! : delta[h.piece];
        const normal = mat3Vec(d, h.normal);
        let tangent: Vec3 | undefined;
        if (h.tangent) {
          tangent = mat3Vec(d, h.tangent);
          if (h.line) {
            const [u, w] = planeOf(normal);
            const phi = 2 * Math.atan2(dot(tangent, w), dot(tangent, u));
            tangent = [0, 1, 2].map((a) => u[a] * Math.cos(phi) + w[a] * Math.sin(phi)) as unknown as Vec3;
          }
        }
        return { key: h.key, colour: h.colour, centre: mat3Vec(d, h.centre), normal, ...(tangent ? { tangent } : {}), part: h.part };
      });
    },
    notes: [
      'the Gear Cube mechanism in another body: tokens X2 / X2 prime, never blocked, one shape',
      'stickers are laid on the cube so that the states the engine\'s solved test calls alike look alike; the body and its true colours are not modelled',
      spec.lookAlike ? `the ${spec.lookAlike} look alike and carry one colour` : 'corners and centres in the cube\'s six face colours',
      spec.flatGears ? 'flat gears: neither the spin nor a flip of an edge base shows; two stickers in one colour per gear' : 'cog crowns ride the cog (base and spin)',
      spec.supercubeCentres ? (spec.halfTurnCentres ? 'centres show quarter turns only (a line for a tangent)' : 'centres show their turn (a tangent)') : 'centres carry no tangent',
      'no fixed core: whole-puzzle turns are part of the state',
    ],
  };
}

// The Gear Megaminx (src/gearmegaminx) is the same engine with a spec of its own.
export const adapters: EngineAdapter<Gear3State>[] = [...GEAR3_CATALOG.filter((s) => !s.unreleased && s.family === 'lanlan'), GEAR_MEGAMINX_SPEC].map(lanlan);
