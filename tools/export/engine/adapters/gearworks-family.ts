/**
 * The gear puzzles of src/gearworks: the Gear Cube and its kin (Speed Gear Cube, Gear Cube Extreme, Crazy Gear Cube, Geary
 * Cube), Timur's Gear Cube Extreme, the 2x2 Gear Cube and Gear Ball, and the four Gear Orbits.
 *
 * They share one contract, the engine's `Machine`: a row of small numbers for a state, `blocked`, `apply`, and `place`, which
 * says where every rigid body stands. The adapter plays that and nothing else:
 *   tokens    every move of the machine's own buttons (`groups`), named by `format`; both ways are listed there.
 *   legality  `blocked(state, move)`: only the City Cube and the Bandaged Gear Orbits ever block.
 *   stickers  laid on each body where it stands on the solved puzzle and carried by how the body has moved since:
 *             x -> m m0^T (x - at0) + at, with (m0, at0) the body's pose on the solved puzzle and (m, at) its pose now.
 *
 * Which stickers a body gets follows the machine's own solved test, so that exactly the states it calls alike look alike:
 *   gear cubes   corner: 3 in the face colours; centre: 1, with a tangent only where the way it points matters (Crazy);
 *                edge gear: 2 crowns that ride the gear (a flipped edge with its gear half round is the same body pose);
 *                plain edge: 2; bracket under a gear: none (the solved test never looks at it).
 *                The Crazy Gear Cube is exported in the frame of its mechanism, as the cube it is inside.
 *   Timur        corner tiles: 3; corner gear: 1 with a tangent (nine stops); edge carrier: 2; edge cog: 2 that ride the cog
 *                (eight stops); centres: 1, they never move.
 *   2x2 gears    one sticker with a tangent per gear (nine or six stops); on the Gear Ball the small gears look the same at
 *                every tooth and get no tangent.
 *   Gear Orbits  the 26 cubies as a 3x3x3 (a centre has no tangent), and one sticker per quarter of a disc piece, in the
 *                colour of the face it belongs to: quarters of one colour are alike. A half disc or a tower is two quarters.
 */
import { CORNER_SLOTS, EDGE_SLOTS, FACE_NORMAL, FACES } from '../../../../src/gear3/geometry';
import { PIECES } from '../../../../src/gearworks/gearcube';
import { GEARWORKS, type GearworkId } from '../../../../src/gearworks/ids';
import { type Machine, type Move, type Pose, type State, invertMove } from '../../../../src/gearworks/machine';
import { CUT } from '../../../../src/gearworks/orbit';
import { CRAZY_CORE, specOf } from '../../../../src/gearworks/specs';
import { type Mat3, type Vec3, IDENTITY3, add, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** A sticker where it is on the solved puzzle. */
interface Home {
  readonly body: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
  readonly part: string;
}

const unit = (axis: number, sign: number): Vec3 => [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
const faceIndex = (n: Vec3): number => FACES.findIndex((f) => dot(FACE_NORMAL[f], n) > 0.99);
const perp = (n: Vec3): Vec3 => normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));

/** Stickers of a cubie at `pos` (entries -1, 0, 1), `along` of the way out from the middle of each face it shows. */
function cubie(body: number, pos: Vec3, along: number, part: string, tag = ''): Home[] {
  const axes = [0, 1, 2].filter((a) => Math.abs(pos[a]) > 0.5);
  return axes.map((a) => {
    const centre = axes.length === 1 ? pos : (pos.map((x, b) => (b === a ? x : x * along)) as unknown as Vec3);
    const normal = unit(a, pos[a]);
    return { body, key: `${body}:${tag}${a}`, colour: faceIndex(normal), centre, normal, part };
  });
}

class Puzzle {
  readonly machine: Machine;
  readonly colours: string[] = FACES.map((f) => `${f}`);
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  private readonly moves = new Map<string, Move>();
  private readonly homes: Home[] = [];
  private readonly start: Pose[];
  private readonly startT: Mat3[];
  /** Into the frame the stickers are given in, and back. */
  private readonly core: Mat3;
  private readonly back: Mat3;

  constructor(readonly id: GearworkId) {
    const spec = specOf(id);
    const k = (this.machine = spec.machine());
    for (const group of k.groups) for (const row of group.rows) for (const m of row) {
      const name = k.format(m);
      if (this.moves.has(name)) continue;
      this.moves.set(name, m);
      this.tokens.push(name);
      this.inverse[name] = k.format(invertMove(m));
    }
    const home = k.solved();
    this.start = k.bodies.map((b) => k.place(home, b.id));
    this.startT = this.start.map((p) => mat3Transpose(p.m));
    this.core = id === 'qiyi-crazy-gear-cube' ? CRAZY_CORE : IDENTITY3;
    this.back = mat3Transpose(this.core);
    const colour = (name: string) => (this.colours.includes(name) ? this.colours.indexOf(name) : this.colours.push(name) - 1);
    const kind = spec.body.kind;
    if (kind === 'cones' || kind === 'geary') {
      // one body per piece, and a bracket after a gear that has one
      let piece = -1;
      for (const b of k.bodies) {
        if (b.part === 'bracket') continue;
        const p = PIECES[++piece];
        if (p.kind === 'centre') this.homes.push({ body: b.id, key: `${b.id}:0`, colour: faceIndex(p.home), centre: p.home, normal: p.home, part: 'centre', ...(id === 'qiyi-crazy-gear-cube' ? { tangent: perp(p.home) } : {}) });
        else this.homes.push(...cubie(b.id, p.home, p.kind === 'corner' ? 0.7 : 0.75, p.kind));
      }
      if (piece !== PIECES.length - 1) throw new Error(`${id}: ${piece + 1} bodies for ${PIECES.length} pieces`);
    } else if (kind === 'timur') {
      let [c, g, e, cog, centre] = [0, 0, 0, 0, 0];
      const CENTRES: readonly Vec3[] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
      for (const b of k.bodies) {
        if (b.part === 'corner') this.homes.push(...cubie(b.id, CORNER_SLOTS[c++].pos, 0.7, 'corner'));
        else if (b.part === 'gear') {
          const n = CORNER_SLOTS[g++].dir;
          this.homes.push({ body: b.id, key: `${b.id}:g`, colour: colour('corner gear'), centre: scale(n, 1.2), normal: n, tangent: perp(n), part: 'gear' });
        } else if (b.part === 'edge') this.homes.push(...cubie(b.id, EDGE_SLOTS[e++].pos, 0.45, 'edge'));
        else if (b.part === 'cog') this.homes.push(...cubie(b.id, EDGE_SLOTS[cog++].pos, 0.75, 'cog'));
        else {
          const n = CENTRES[centre++];
          this.homes.push({ body: b.id, key: `${b.id}:0`, colour: faceIndex(n), centre: n, normal: n, part: 'centre' });
        }
      }
    } else if (kind === 'shift') {
      k.bodies.forEach((b, i) => {
        const n = CORNER_SLOTS[i].dir;
        const plain = b.part === 'small' && id === 'qiyi-gear-ball';
        this.homes.push({ body: b.id, key: `${b.id}`, colour: colour(`gear ${CORNER_SLOTS[i].name}`), centre: CORNER_SLOTS[i].pos, normal: n, part: b.part, ...(plain ? {} : { tangent: perp(n) }) });
      });
    } else {
      // Gear Orbit: the cubies first, then the disc pieces, drawn as the quarter of the first disc of the front face
      const quarters: readonly Vec3[] = [[CUT + 0.1, CUT + 0.1, 1], [CUT - 0.1, CUT + 0.1, 1]];
      const halves: readonly Vec3[] = [[CUT + 0.12, CUT + 0.12, 1], [CUT - 0.12, CUT + 0.12, 1]];
      k.bodies.forEach((b) => {
        if (b.id < PIECES.length) {
          const p = PIECES[b.id];
          if (p.kind === 'centre') this.homes.push({ body: b.id, key: `${b.id}:0`, colour: faceIndex(p.home), centre: p.home, normal: p.home, part: 'centre' });
          else this.homes.push(...cubie(b.id, p.home, 0.8, p.kind));
          return;
        }
        const at = this.start[b.id];
        const normal = mat3Vec(at.m, [0, 0, 1]);
        if (b.part === 'quarter') {
          this.homes.push({ body: b.id, key: `${b.id}:0`, colour: faceIndex(normal), centre: add(mat3Vec(at.m, quarters[0]), at.at ?? [0, 0, 0]), normal, part: b.part });
          return;
        }
        // two quarters in one piece: each points at the other, so that the shape tells which quarters are joined
        halves.forEach((q, j) => {
          const tangent = mat3Vec(at.m, [j ? 1 : -1, 0, 0]);
          this.homes.push({ body: b.id, key: `${b.id}:${j}`, colour: faceIndex(normal), centre: add(mat3Vec(at.m, q), at.at ?? [0, 0, 0]), normal, tangent, part: b.part });
        });
      });
    }
    this.notes.push(
      `${spec.title}: ${k.bodies.length} bodies, ${this.homes.length} stickers, ${this.tokens.length} tokens (${this.tokens.join(' ')})`,
      'played through the engine\'s Machine: blocked / apply / place; stickers ride the bodies',
      'stickers follow the machine\'s own solved test: what it does not look at carries no sticker or no tangent',
      ...(id === 'qiyi-crazy-gear-cube' ? ['exported in the frame of its mechanism (the cube turned by 60 degrees about a diagonal is only cut from it)'] : []),
      ...(kind === 'orbit' ? ['quarters of discs carry the colour of their face and are alike; a half disc or tower is two quarters and blocks a turn when it lies across the cut'] : []),
    );
  }

  solved(): State {
    return this.machine.solved();
  }

  apply(state: State, token: string): State | null {
    const m = this.moves.get(token)!;
    if (this.machine.blocked(state, m)) return null;
    const next = [...state];
    this.machine.apply(next, m);
    return next;
  }

  stickers(state: State): StickerFrame[] {
    const k = this.machine;
    const poses = k.bodies.map((b) => k.place(state, b.id));
    const turn: Mat3[] = poses.map((p, i) => mat3Mul(this.back, mat3Mul(mat3Mul(p.m, this.startT[i]), this.core)));
    return this.homes.map((h) => {
      const d = turn[h.body];
      const [from, to] = [this.start[h.body].at, poses[h.body].at];
      let centre = mat3Vec(d, from ? sub(h.centre, from) : h.centre);
      if (to) centre = add(centre, to);
      return { key: h.key, colour: h.colour, centre, normal: mat3Vec(d, h.normal), ...(h.tangent ? { tangent: mat3Vec(d, h.tangent) } : {}), part: h.part };
    });
  }
}

const built = new Map<string, Puzzle>();
function puzzleOf(id: GearworkId): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id)));
  return p;
}

function adapterOf(id: GearworkId, title: string): EngineAdapter<State> {
  return {
    id,
    title,
    app: 'gearworks',
    get colours() {
      return puzzleOf(id).colours;
    },
    get tokens() {
      return puzzleOf(id).tokens;
    },
    get inverse() {
      return puzzleOf(id).inverse;
    },
    get notes() {
      return puzzleOf(id).notes;
    },
    solved: () => puzzleOf(id).solved(),
    apply: (state, token) => puzzleOf(id).apply(state, token),
    stickers: (state) => puzzleOf(id).stickers(state),
  };
}

export const adapters: EngineAdapter<State>[] = GEARWORKS.map((e) => adapterOf(e.id, e.title));
