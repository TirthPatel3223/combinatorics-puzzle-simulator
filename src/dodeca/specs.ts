import { type Mat3, type Vec3, add, axisAngleMat3, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import type { Face, Solid } from './cells';
import { FIT } from './config';
import { AJ_DOUBLE, FULL_FUNCTION, PLANETS, PLANET_NAMES, PLANET_TURNS, type Planet, TRIPLE, circleCorner, crazy, planetId, randomTurns } from './crazy';
import { type Axis, CUBE_EDGES, CUBE_FACES, CUBE_GROUP, FIVE_GROUP, HANOI_GROUP, HANOI_HEXAGONS, HANOI_TRIANGLES, DODECA_CORNERS, DODECA_EDGES, DODECA_FACES, DODECA_GROUP, alongEdges, roundFaces } from './frames';
import { HEXBALL } from './hexball';
import type { DodecaId } from './ids';
import type { Region } from './region';

export { DODECA_IDS, type DodecaId } from './ids';

/** What lies in all cuts `within` and in none of `without`; null: nothing. */
export type Takes = { readonly within?: readonly string[]; readonly without?: readonly string[] } | null;
/** One axis that turns. */
export interface GripSpec {
  readonly id: string;
  readonly n: Vec3;
  /** Steps in a full turn; 1 = the axis has no turns of its own, it only stops where cuts line up. */
  readonly order: number;
  /** What it takes along, for the puzzle and for the one inside it, by the names of cuts; the cut of its own name if left out. */
  readonly takes?: readonly Takes[];
  /** The same while it holds the piece of `DodecaSpec.glued`. */
  readonly holding?: readonly Takes[];
  /** Free only when the pieces happen to line up. */
  readonly rare?: boolean;
  /** Places in a full turn where it comes to rest, if there are more of them than `order`. */
  readonly stops?: number;
  /** Crazy puzzles: what becomes of the circles when it turns, src/dodeca/crazy.ts. */
  readonly code?: string;
  /** Heading of its buttons in the panel, when there are several kinds. */
  readonly group?: string;
}
export interface CapSpec {
  readonly id: string;
  readonly n: Vec3;
  readonly cut: Region;
  readonly body?: number;
}
export interface Look {
  readonly body: number;
  /** Coloured plastic without stickers. */
  readonly bare?: boolean;
  /** All lengths here are in units of the frame, as the photo fit gives them: black around a sticker along cuts and along the puzzle's edges. */
  readonly border: number;
  readonly rim: number;
  /** Rounding of the sticker's corners. */
  readonly corner: number;
  /** Rounding of the plastic along the cuts and along the puzzle's edges. */
  readonly groove: number;
  /** Border of the stickers on the middles of the faces, where the maker's is wider, and most of a small tile that its border takes. */
  readonly middle?: number;
  readonly small?: number;
  /** Half the gap between two pieces, where it is wider than `LOOK.gapMm`. */
  readonly gap?: number;
  /** Stickerless: how much darker the bottom of a seam is, 0 to 1. */
  readonly seam?: number;
  readonly edge: number;
  /** Distance from the middle of a sticker to its bays (`DodecaSpec.bays`), their depth and half their width at that depth. */
  readonly bay?: readonly [number, number, number];
  /** Radius of a round black hub on a ball, in the middle of pieces that lie in one cut only. */
  readonly hub?: number;
  /** Corner pieces that lie `low` under the middles of the faces, with an edge and a black rim of their own. */
  readonly corners?: { readonly low: number; readonly edge: number; readonly rim: number };
}
export interface DodecaSpec {
  readonly id: DodecaId;
  readonly name: string;
  readonly maker: string;
  readonly year: number;
  readonly shape: string;
  readonly size?: string;
  /** `sizeMm` on the real puzzle is `unit` in the frame. */
  readonly sizeMm: number;
  readonly unit: number;
  readonly solid: Solid;
  /** A second puzzle inside a hollow one. */
  readonly inner?: Solid;
  /** All cuts, where there are more kinds than one per axis; those that no turn names only divide pieces. */
  readonly caps?: readonly CapSpec[];
  /** Cuts that leave a cell whole, given the cuts it lies in: what the maker did not divide. */
  readonly ignore?: (inside: ReadonlySet<string>) => (cut: string) => boolean;
  /** Pieces the puzzle does without. */
  readonly omit?: (inside: ReadonlySet<string>, body: number) => boolean;
  /** Pieces the maker left out where one looks into the puzzle: they are drawn as the dark bottom of a pit and count for nothing. */
  readonly pits?: (inside: ReadonlySet<string>) => boolean;
  /** A padlock printed on every centre. */
  readonly locks?: boolean;
  /** Faces (by index) on which the piece in these cuts shows bare plastic. */
  readonly blank?: (inside: ReadonlySet<string>, face: number) => boolean;
  /** Lines printed on a sticker, from its middle to these points, for the piece in these cuts. */
  readonly lines?: (inside: ReadonlySet<string>) => readonly Vec3[];
  /** Every face stops this many steps either side of its solved place. */
  readonly limit?: number;
  /** Bays in the edge of a sticker on a ball, towards these points, for the piece in these cuts: how near they come to its middle and how wide they are at the edge, `look.bay`. */
  readonly bays?: (inside: ReadonlySet<string>) => readonly Vec3[];
  /** How many times a scramble brings the pieces round a face into line, so that its half layers come free, and turns one. */
  readonly unlock?: number;
  /** Every turn takes half of the puzzle, so turning the opposite half is the same turn seen from the other side. */
  readonly halves?: boolean;
  /** The corner (named as in `DODECA_CORNERS`) that is one piece with the middle of the puzzle inside: whichever half holds it takes that middle along. */
  readonly glued?: string;
  /** Turn buttons in rings from the top of the puzzle down, each with the colour of the centre that lies on its face now. */
  readonly tinted?: boolean;
  readonly scramble?: { readonly turns: number; readonly algorithms: number; readonly jumble: number };
  /** Colour areas: the faces, or on a ball the directions they lie round; a colour for each. */
  readonly zones: readonly Face[];
  readonly colours: readonly number[];
  readonly group: readonly Mat3[];
  readonly grips: readonly GripSpec[];
  /** What the first axis cuts off; the others the same round their own. `n` is ignored. */
  readonly cut: Region;
  readonly jumbles: boolean;
  /** Spacing of the points that find the pieces, where 0.03 is too coarse. */
  readonly grid?: number;
  readonly look: Look;
  /** Round black buttons on the axes (Helicopter Ball): radius and how far they stand out. */
  readonly knobs?: { readonly r: number; readonly out: number; readonly count: number };
  readonly axisWord: string;
  readonly turnWord: string;
  readonly about: string;
  readonly example: string;
}

const Z: Vec3 = [0, 0, 1];
const EDGE = 0.89806;
const CORNER = 1.258409;
/** A ball that crosses the axis at height `d`, its middle outside; `bend` = 1 / radius. */
const ball = (d: number, bend: number): Region => ({ type: 'ball', n: Z, c: d + 1 / bend, r: 1 / bend });
const flat = (d: number): Region => ({ type: 'half', n: Z, d });
const cone = (angle: number, t: number): Region => ({ type: 'cone', n: Z, angle, t });

const FACES = DODECA_FACES.map((f) => ({ n: f.n, d: 1 }));
const DODECA = { shape: 'dodecahedron', solid: { faces: FACES } as Solid, zones: FACES, group: DODECA_GROUP, unit: EDGE, sizeMm: 35 } as const;

/** Faces in the order U F R BR BL L D DR DBR B DBL DL. The usual twelve colours of mf8's sticker sets. */
const CLASSIC = [0xf4f4f1, 0x0f9a4a, 0xd01c2c, 0x1a4fc4, 0xffd21f, 0x7436b0, 0x8d9096, 0xf6eaa6, 0xf07cba, 0x86d92f, 0xff7a1a, 0x4db9ee];
/** Colours read off the store's photo of the puzzle, the rest filled up from the usual twelve. */
const ANDROMEDA = [0xf5f5f3, 0x0b3f98, 0xf2bd00, 0x12954a, 0xe9812a, 0xf07a72, 0x8d9096, 0x6a2fa0, 0xef8fc0, 0xb3142a, 0x86d92f, 0x5cc2f0];
const YUXIN = [0xf7f5ef, 0xf2dc00, 0x5a1f86, 0x12a03c, 0xe4202c, 0x0d2f9e, 0x9a9c9e, 0xff7a1a, 0x5cc8f0, 0xf489bd, 0x9be11e, 0xf3e6b0];
const MEILONG = [0x1f9fe0, 0xf6f1e8, 0xf01828, 0xf589b8, 0xff7a1a, 0xffd200, 0x9a9c9e, 0x4fe02a, 0xf0e6a6, 0x1f3fa8, 0x118a3e, 0x55237c];

const BLACK = 0x121214;
const stickered = (border: number, rim: number, more: Partial<Look> = {}): Look => ({ body: BLACK, border, rim, corner: 0.03, groove: 0.022, edge: 0.028, ...more });
const bare = (more: Partial<Look> = {}): Look => ({ body: 0x1a1a1c, bare: true, border: 0, rim: 0, corner: 0, groove: 0.009, edge: 0.018, ...more });
const turning = (axes: readonly Axis[], order: number): GripSpec[] => axes.map((a) => ({ ...a, order }));

const FACE_TURN = { axisWord: 'Faces', turnWord: '72°', example: "F R2 U' DL" };
const CORNER_TURN = { axisWord: 'Corners', turnWord: '120°', example: "UFR UFL' URBR" };
const EDGE_TURN = { axisWord: 'Edges', turnWord: '180° and jumbling stops', example: 'UF UR+ UR- UF' };

const evgeniyLine = (): [number, number][] => {
  const { h, r, q, z } = FIT.evgeniy;
  const from = Math.asin((z - h) / r);
  const n = 40;
  return [[0, h], ...Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = from + ((Math.PI - 2 * from) * i) / n;
    return [q - r * Math.cos(a), z - r * Math.sin(a)];
  }), [2.2, h]];
};

const HANOI: Solid = { faces: [...HANOI_HEXAGONS.map((h) => ({ n: h.n, d: 1, r: 1 / FIT.hanoi.bend })), ...HANOI_TRIANGLES.map((t) => ({ n: t.n, d: FIT.hanoi.triangle }))] };
const HANOI_AXES = [...HANOI_HEXAGONS.map((h) => ({ ...h, cut: flat(FIT.hanoi.hexagon), group: 'Hexagons' })), ...HANOI_TRIANGLES.map((t) => ({ ...t, cut: flat(FIT.hanoi.small), group: 'Triangles' }))];
/** F R L D yellow, blue, green, red; a triangle has the colour of the hexagon opposite. */
const hanoi = (body: number, red: number): Omit<DodecaSpec, 'id' | 'name' | 'about' | 'omit'> => ({
  shape: 'truncated tetrahedron', maker: 'Mai Phu Son', year: 2013, sizeMm: 35, unit: 1, axisWord: 'Faces', turnWord: '120°', example: "F U R' DL",
  solid: HANOI, zones: HANOI.faces, colours: [0xffc81e, 0x1f86c8, 0x2fa84a, red, 0xffc81e, 0x1f86c8, 0x2fa84a, red], group: HANOI_GROUP,
  grips: HANOI_AXES.map(({ id, n, group }) => ({ id, n, order: 3, group })), caps: HANOI_AXES.map(({ id, n, cut }) => ({ id, n, cut })), cut: flat(FIT.hanoi.hexagon), jumbles: false,
  look: stickered(0.05, 0.045, { body, corner: 0.05, groove: 0.03, edge: 0.03 }),
  // The big stickers have three lines from the middle towards the triangles.
  lines: (inside) => {
    const own = inside.size === 1 && HANOI_HEXAGONS.find((h) => inside.has(h.id));
    return own ? HANOI_TRIANGLES.filter((t) => dot(t.n, own.n) > 0).map((t) => add(scale(own.n, 1), scale(normalize(sub(t.n, scale(own.n, dot(t.n, own.n)))), 0.6))) : [];
  },
});

/** Rhombic dodecahedron with its pointed corners cut off. */
const LANLAN: Solid = { faces: [...CUBE_EDGES.map((e) => ({ n: e.n, d: 1 })), ...CUBE_FACES.map((f) => ({ n: f.n, d: FIT.lanlan.square }))] };
/**
 * Beside every pointed corner an edge is cut once more: a turn of either face by arccos(1/3) carries the other's cut there,
 * to the same place from both sides.
 */
const LANLAN_EXTRA: CapSpec[] = CUBE_EDGES.flatMap((f, i) => CUBE_EDGES.slice(i + 1).flatMap((j) => {
  if (Math.abs(dot(f.n, j.n) - 0.5) > 1e-6) return [];
  const n = [1, -1].map((s) => mat3Vec(axisAngleMat3(f.n, s * Math.acos(1 / 3)), j.n)).find((m) => !CUBE_EDGES.some((e) => dot(e.n, m) > 0.999))!;
  return [{ id: `${f.id}~${j.id}`, n, cut: ball(FIT.lanlan.d, FIT.lanlan.bend) }];
}));

/** The five neighbours of a face of the dodecahedron, and the window through it: its corners point at the middles of the sides. */
const window = (n: Vec3, half: number, slope: number) => ({
  n,
  walls: DODECA_FACES.filter((g) => dot(g.n, n) > 0.4 && dot(g.n, n) < 0.9).map((g) => {
    const e = normalize(sub(g.n, scale(n, dot(g.n, n))));
    const m = sub(scale(e, -1), scale(n, slope));
    return { n: normalize(m), d: (half - slope) / length(m) };
  }),
});
const ANDROMEDA_AXES = roundFaces(FIT.andromeda.polar, FIT.andromeda.turn);
/**
 * Andromeda Plus: round every axis stand five neighbours, four steps of 61.9 degrees and a gap of 112.5. A turn by one step
 * carries the last of them into the gap, from either side, and the neighbour across the gap's edge carries one to the same
 * place. The maker cut it where those two circles overlap (tools/dodeca/plusarc.py).
 */
const PLUS_OWNERS = new Map<string, string[]>();
const PLUS_EXTRA: CapSpec[] = [];
for (const a of ANDROMEDA_AXES) {
  const near = ANDROMEDA_AXES.filter((b) => dot(a.n, b.n) < 0.9999 && dot(a.n, b.n) > 0.89);
  const flatOn = (b: Vec3) => normalize(sub(b, scale(a.n, dot(a.n, b))));
  const step = Math.min(...near.flatMap((b, i) => near.slice(i + 1).map((c) => Math.acos(dot(flatOn(b.n), flatOn(c.n))))));
  for (const b of near) for (const s of [1, -1]) {
    const n = mat3Vec(axisAngleMat3(a.n, s * step), b.n);
    if (ANDROMEDA_AXES.some((c) => dot(c.n, n) > 1 - 1e-7)) continue;
    const old = PLUS_EXTRA.find((c) => dot(c.n, n) > 1 - 1e-7);
    if (old) PLUS_OWNERS.get(old.id)!.push(a.id);
    else {
      PLUS_EXTRA.push({ id: `${a.id}~${b.id}`, n, cut: cone(FIT.andromeda.angle, FIT.andromeda.tip) });
      PLUS_OWNERS.set(`${a.id}~${b.id}`, [a.id]);
    }
  }
}

/** The hole that the cuts of its neighbours leave in the middle of a face, `inset` further in. */
const sunken = (inset: number) => DODECA_FACES.map((f) => ({
  n: f.n,
  walls: DODECA_FACES.filter((g) => dot(g.n, f.n) > 0.4 && dot(g.n, f.n) < 0.9).map((g) => ({ n: scale(g.n, -1), d: -FIT.multi.cut - inset })),
}));
const shell = (r: number, half: number, slope: number): Solid => ({ faces: FACES, hollow: { r, rim: 0.008, windows: DODECA_FACES.map((f) => window(f.n, half, slope)) } });
const opposite = (n: Vec3): string => DODECA_FACES.find((f) => dot(f.n, n) < -0.999)!.id;
const inner = (depth: number): CapSpec[] => DODECA_FACES.map((f) => ({ id: `${f.id}'`, n: f.n, cut: flat(depth), body: 1 }));

/**
 * AJ Split Megaminx: which of its faces' half cuts divides a corner or an edge, read off the photos. The pattern looks the
 * same after a fifth of a turn about U: U and D divide the edges round them, never a corner.
 */
const SPLIT_BY = new Map<string, string>();
{
  const upper = ['F', 'R', 'BR', 'BL', 'L'];
  const lower = ['DR', 'DBR', 'B', 'DBL', 'DL'];
  const put = (faces: readonly string[], by: string) => SPLIT_BY.set([...faces].sort().join(), by);
  for (let i = 0; i < 5; i++) {
    const [f, next, down, before] = [upper[i], upper[(i + 1) % 5], lower[i], lower[(i + 4) % 5]];
    put(['U', f, next], f);
    put([f, next, down], down);
    put([f, down, before], f);
    put(['D', down, before], down);
    put(['U', f], 'U');
    put(['D', down], 'D');
    put([f, next], next);
    put([f, down], f);
    put([f, before], before);
    put([down, before], before);
  }
}

/** The dark plastic of DaYan and mf8's planets, the maker's pictures of all sides. */
const PLANET_HUES = [0xeceff0, 0x1b6b2c, 0xcf2029, 0x174a9c, 0xf2bd1e, 0x4c2c84, 0xa6a9a7, 0xecd8a2, 0xda688f, 0x2ba43b, 0xff7212, 0x3aa5d6];
const PLANET_ABOUT: Record<Planet, string> = {
  mercury: 'On Mercury only the white and the silver circle turn with their face; the other ten stay.',
  venus: 'On Venus the circles of white, pink and light blue turn with their face, the other nine stay.',
  earth: 'On Earth the circles of white, blue, silver and light blue turn with their face, the other eight stay.',
  mars: 'On Mars six circles turn with their face, white, blue, yellow and their opposites, and six stay.',
  jupiter: 'On Jupiter only the white and the silver circle stay when their face turns; the other ten turn along.',
  saturn: 'On Saturn the circles of white and the five faces round silver stay, the other six turn with their face.',
  uranus: 'On Uranus the circles of white, blue, silver and light blue stay, the other eight turn with their face.',
  neptune: 'On Neptune six circles stay, white, yellow, blue and their opposites, and six turn with their face.',
};
const CIRCLES = 'What stays is still carried off by the five faces around it, which cut through every circle.';
/** mf8's sticker set of 2024. */
const MF8_NEW = [0xf4f4f1, 0x0f8a3c, 0xc4202a, 0x1f55b0, 0xf7c70f, 0x67409a, 0x868a8d, 0xf5e6c0, 0xe878b0, 0x62c48e, 0xf47a1a, 0x55b4e8];

const list: DodecaSpec[] = [
  ...PLANET_NAMES.map((p): DodecaSpec => ({
    ...DODECA, ...FACE_TURN, ...crazy(flat(FIT.crazy.planet.d), FIT.crazy.planet.radii, PLANETS[p]), id: planetId(p), name: `Crazy Megaminx Plus: ${p[0].toUpperCase()}${p.slice(1)}`, maker: 'DaYan + mf8', year: 2010,
    size: '79 mm', sizeMm: 39.5, unit: 1, colours: PLANET_HUES, jumbles: false, look: bare({ groove: 0.016, gap: 0.0035, edge: 0.012, seam: 0.6 }), scramble: randomTurns(PLANET_TURNS[p]), example: "R U R' U'",
    about: `A Megaminx with a circle on every face, by Daqing Bao; one of eight that differ only in which circles turn. ${PLANET_ABOUT[p]} ${CIRCLES}`,
  })),
  {
    ...DODECA, ...FACE_TURN, ...crazy(ball(FIT.crazy.shengshou.d, FIT.crazy.shengshou.bend), FIT.crazy.shengshou.radii, FULL_FUNCTION), id: 'shengshou-crazy-megaminx', name: 'Crazy Megaminx', maker: 'ShengShou', year: 2019,
    size: 'edge 31 mm', sizeMm: 31, colours: [0x1f62c0, 0xf4f3ee, 0xe5242e, 0xf56fa6, 0x86c81e, 0xffde12, 0x55bce8, 0x118a3e, 0xf3dfa8, 0x9a9c9e, 0xff7a1c, 0x6a2a92], jumbles: false, look: bare({ groove: 0.015, gap: 0.0035, edge: 0.012, seam: 0.45 }), pits: circleCorner, scramble: randomTurns(120), example: "R U R' U'",
    about: `A Megaminx whose centre and five lens-shaped edges stay where they are when their face turns, on all twelve faces. ${CIRCLES} The little corners inside the circles are left out: there you look into dark pits.`,
  },
  {
    ...DODECA, ...FACE_TURN, ...crazy(ball(FIT.crazy.shengshou.d, FIT.crazy.shengshou.bend), FIT.crazy.shengshou.radii, FULL_FUNCTION), id: 'calvins-crazy-megaminx', name: "Calvin's Crazy Megaminx", maker: "Calvin's Puzzle", year: 2022,
    size: 'edge 31 mm', sizeMm: 31, colours: [0xf6f6f4, 0x1f9a44, 0xb0303a, 0x2a5cbc, 0xeccf0a, 0x664694, 0xa6aaac, 0xf0e6a0, 0xf57fb4, 0x7ab81c, 0xf08a1c, 0x58c4e2], jumbles: false, look: stickered(0.04, 0.047, { corner: 0.03, groove: 0.02, middle: 0.052, small: 0.36 }), pits: circleCorner, locks: true, scramble: randomTurns(120), example: "R U R' U'",
    about: `Full-function, centre-locking: a padlock on all twelve centres says that the circle under it does not turn with its face. ${CIRCLES} The little corners inside the circles are left out.`,
  },
  {
    ...DODECA, ...FACE_TURN, ...crazy(ball(FIT.crazy.aj.d, FIT.crazy.aj.bend), FIT.crazy.aj.radii, AJ_DOUBLE), id: 'aj-double-crazy-megaminx', name: 'AJ Double Crazy Megaminx', maker: 'AJ', year: 2025,
    size: '90 mm', sizeMm: 40.4, colours: [0xf4f4f2, 0x0a7a38, 0xd4161e, 0x1a32cc, 0xffab1e, 0x9166d0, 0xa4aba7, 0xf0dc12, 0xe03480, 0x12b8ae, 0xff861c, 0x1f98ea], jumbles: false, look: stickered(0.0215, 0.031, { body: 0x5b469c, corner: 0.022, groove: 0.014 }), scramble: randomTurns(200), example: "R U R' U'",
    about: `Two circles on every face, in purple plastic. On four faces everything turns, on four the inner circle stays, on four both stay and only the outer ring turns. ${CIRCLES}`,
  },
  {
    ...DODECA, ...FACE_TURN, ...crazy(ball(FIT.crazy.triple.d, FIT.crazy.triple.bend), FIT.crazy.triple.radii, TRIPLE), id: 'mf8-triple-crazy-megaminx', name: 'Triple-Crazy Megaminx', maker: 'mf8', year: 2024,
    size: '90 mm', sizeMm: 40.4, colours: MF8_NEW, jumbles: false, look: stickered(0.0195, 0.028, { corner: 0.016, groove: 0.012 }), scramble: randomTurns(260), example: "R U R' U'",
    about: `Three circles on every face, by Mr. Fok. The code of a face, read from the inside out, says which of them turn with it: 000 leaves all three behind, 111 takes all of them along; three faces have each code. ${CIRCLES}`,
  },
  {
    ...DODECA, ...FACE_TURN, ...crazy(ball(FIT.crazy.curvy.d, FIT.crazy.curvy.bend), FIT.crazy.curvy.radii, FULL_FUNCTION), id: 'mf8-crazy-curvy-megaminx', name: 'Crazy Curvy Megaminx', maker: 'mf8', year: 2025,
    size: '90 mm', sizeMm: 40.4, colours: MF8_NEW, jumbles: false, look: stickered(0.0295, 0.041, { corner: 0.024, groove: 0.016 }), scramble: randomTurns(120), example: "R U R' U'",
    about: `The full-function edition of mf8's crazy series with curved cuts: no circle turns with its face. ${CIRCLES} On the real one every centre can be reset to take its circle along, which makes the planets.`,
  },
  {
    ...hanoi(0xf4f4f2, 0xe02b2b), id: 'hanoiminx', name: 'Hanoiminx',
    about: 'A truncated tetrahedron with four domed hexagons and four flat triangles, designed by Mai Phu Son of Hanoi. All eight faces turn, on the axes of a Master Tetraminx.',
  },
  {
    ...hanoi(BLACK, 0xf08cc4), id: 'void-hanoiminx', name: 'Void Hanoiminx', omit: (inside) => inside.size === 1 && HANOI_TRIANGLES.some((t) => inside.has(t.id)),
    about: 'The Hanoiminx without the four small pieces in the middle of its triangles: there you look into the puzzle. Also sold as the Free Hanoiminx.',
  },
  {
    ...EDGE_TURN, id: 'lanlan-12-axis-dodecahedron', name: 'LanLan 12-Axis Dodecahedron', maker: 'LanLan', year: 2010, shape: 'rhombic dodecahedron, corners cut off', sizeMm: 33.7, unit: 1,
    axisWord: 'Faces', example: 'UF UR+ UR- UF', solid: LANLAN, zones: LANLAN.faces, group: CUBE_GROUP,
    colours: [0xff7a1a, 0x1a4fc4, 0x8a4bc4, 0xf6eaa6, 0xf4f4f1, 0xd01c2c, 0x86d92f, 0xf07cba, 0x0f8a3e, 0x2ba3ee, 0xffd21f, 0x8d9096, ...CUBE_FACES.map(() => 0xb39a5a)],
    grips: turning(CUBE_EDGES, 2), cut: ball(FIT.lanlan.d, FIT.lanlan.bend), caps: [...CUBE_EDGES.map((e) => ({ ...e, cut: ball(FIT.lanlan.d, FIT.lanlan.bend) })), ...LANLAN_EXTRA],
    ignore: (inside) => (cut) => cut.includes('~') && !cut.split('~').every((id) => inside.has(id)), jumbles: true,
    // The tips of the big middles reach a little way into the squares, between the four tiles.
    blank: (inside, face) => face >= CUBE_EDGES.length && inside.size < 2,
    look: stickered(0.043, 0.038, { corner: 0.04, groove: 0.03, edge: 0.03 }),
    about: "Oskar van Deventer's Crazy Comet, mass-produced by LanLan: twelve rhombic faces turn by half a turn, or by 70.5°, where the cuts of its neighbours line up again and the puzzle jumbles.",
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-constrained-megaminx', name: 'Constrained Megaminx', maker: 'mf8', year: 2012, size: '90 mm', sizeMm: 40.4,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: flat(FIT.constrained), jumbles: false, limit: 1, look: bare({ groove: 0.02 }), example: "F R' F' U",
    about: 'A Megaminx whose faces are on a leash: a lock in every centre lets it stand in only three of its five positions, one step either side of home. From its last position a face can only go back.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'aj-split-megaminx', name: 'AJ Split Megaminx', maker: 'AJ', year: 2023, size: '90 mm', sizeMm: 40.4, turnWord: '72°', example: "R' DR' R DR U2",
    colours: [0x12a5ee, 0xf2502a, 0xf6ea1e, 0xe01f2d, 0x1f7a3a, 0xc9b6d8, 0x9a9c9e, 0xff9a2a, 0x2a8f86, 0xf4f4f1, 0x5a90d8, 0xf07cba], group: FIVE_GROUP,
    grips: [
      ...DODECA_FACES.map((f) => ({ ...f, order: 5, group: 'Faces' })),
      ...DODECA_FACES.map((f) => ({ id: `${f.id}o`, n: f.n, order: 5, takes: [{ within: [`${f.id}o`] }], rare: true, group: 'Outer halves' })),
      ...DODECA_FACES.map((f) => ({ id: `${f.id}i`, n: f.n, order: 5, takes: [{ within: [f.id], without: [`${f.id}o`] }], rare: true, group: 'Inner halves' })),
    ],
    cut: flat(FIT.split.whole), caps: [...DODECA_FACES.map((f) => ({ ...f, cut: flat(FIT.split.whole) })), ...DODECA_FACES.map((f) => ({ id: `${f.id}o`, n: f.n, cut: flat(FIT.split.half) }))],
    ignore: (inside) => {
      const faces = [...inside].filter((c) => !c.endsWith('o')).sort();
      // A centre's cap goes with the outer half; the rest of it stays on the axle, out of sight.
      const by = faces.length === 1 ? faces[0] : SPLIT_BY.get(faces.join());
      return (cut) => cut.endsWith('o') && cut !== `${by}o`;
    },
    jumbles: false, look: stickered(0.028, 0.032, { corner: 0.028 }),
    unlock: 14,
    about: 'A Megaminx whose corners and edges are each split in two, half of them one way and half another. When all ten pieces round a face are split alongside it, its layer comes apart in two halves that turn alone.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-multi-dodecahedron', name: 'Multi Dodecahedron', maker: 'mf8', year: 2018, size: '90 mm', sizeMm: 40.4, turnWord: '72°', example: "F Um2 R' U",
    colours: CLASSIC, solid: { faces: FACES, hollow: { r: FIT.multi.hollow, windows: [] }, sunk: { top: FIT.multi.top, bar: FIT.multi.bar, windows: sunken(FIT.multi.inset) } },
    inner: { faces: [], ball: FIT.multi.ball, dots: FIT.multi.dots, look: { groove: 0.012 } },
    grips: [
      ...DODECA_FACES.map((f) => ({ ...f, order: 5, takes: [{ within: [f.id] }, { within: [`${f.id}'`] }], group: 'Faces' })),
      ...DODECA_FACES.slice(0, 6).map((f) => ({ id: `${f.id}m`, n: f.n, order: 5, takes: [{ without: [f.id, opposite(f.n)] }, { without: [`${f.id}'`, `${opposite(f.n)}'`] }], group: 'Middle layers' })),
    ],
    cut: flat(FIT.multi.cut), caps: [...DODECA_FACES.map((f) => ({ ...f, cut: flat(FIT.multi.cut) })), ...inner(FIT.multi.inner * FIT.multi.ball)],
    jumbles: false, look: stickered(0.026, 0.03, { corner: 0.02 }), grid: 0.022,
    about: "Carl Hoff's idea, brought to life by Tom van der Zanden and mass-produced by mf8: a Master Pentultimate whose middles are sunken rings, and inside it, as a ball with dots, the Megaminx that such a puzzle otherwise hides. Every turn moves both.",
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-skewby-multi-dodecahedron', name: 'Skewby Multi Dodecahedron', maker: 'mf8', year: 2019, size: '90 mm', sizeMm: 40.4, example: "F R2 U' BL",
    colours: CLASSIC, solid: shell(FIT.skewby.hollow, FIT.skewby.window, FIT.skewby.slope), inner: { faces: [], ball: FIT.skewby.ball, look: { border: 0.027, rim: 0, corner: 0.02, groove: 0.01 } }, halves: true, glued: 'LDBLDL', tinted: true,
    grips: DODECA_FACES.map((f) => ({ ...f, order: 5, takes: [{ within: [f.id] }, { within: [`${f.id}'`] }], holding: [{ within: [f.id] }, { without: [`${opposite(f.n)}'`] }] })),
    cut: flat(0), caps: [...DODECA_FACES.map((f) => ({ ...f, cut: flat(0) })), ...inner(FIT.skewby.inner * FIT.skewby.ball)],
    jumbles: false, look: stickered(0.03, 0.036, { corner: 0.03, edge: 0.064, corners: FIT.skewby.corners }),
    about: 'A Pentultimate with windows: every turn takes half of the puzzle. Inside sits a Pyraminx Crystal as a ball. The outside has two layers where the Crystal has three, so the maker glued one corner (purple, orange and light blue) to the Crystal: the half that holds it takes the Crystal’s middle layer along, any other half only the cap under its face. All twelve faces turn. Seven pieces of the Crystal next to the glued corner can never leave it, as on the real puzzle.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'pyraminx-crystal', name: 'Pyraminx Crystal', maker: 'QJ', year: 2008,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: flat(FIT.crystal), jumbles: false, look: stickered(0.032, 0.05, { corner: 0.045 }),
    about: 'A dodecahedron with twelve turning faces whose cuts run through the middles of the neighbouring faces: 20 corners and 30 edges, and no centres. Designed by Aleh Hladzilin in 2006, mass-produced since 2008.',
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'mf8-starminx-1', name: 'Starminx I', maker: 'mf8', year: 2008, sizeMm: 40.4,
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: flat(FIT.star1), jumbles: false, look: stickered(0.044, 0.045, { corner: 0.035 }),
    about: 'The Dino Dodecahedron: the 20 corners turn, each cut runs through the diagonals of three faces. 20 corners and 30 edges move; the twelve pentagons in the middle of the stars never do.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-starminx-2', name: 'Starminx II', maker: 'mf8', year: 2009, sizeMm: 40.4,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: flat(FIT.star2), jumbles: false, look: stickered(0.037, 0.036, { corner: 0.03 }),
    about: 'The same stars as the Starminx I, but the faces turn, and deep: every cut runs through the diagonals of the five faces around it. 12 centres, 30 edges and 60 points.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'mf8-curvy-starminx', name: 'Curvy Starminx', maker: 'mf8', year: 2012, sizeMm: 40.4,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: ball(FIT.curvyStar.d, FIT.curvyStar.bend), jumbles: false, look: stickered(0.036, 0.034, { corner: 0.03 }),
    about: 'A Starminx II with cuts bent into balls, which sets 20 small corners free: 12 centres, 30 edges, 60 points and 20 corners. The faces turn.',
  },
  {
    ...DODECA, ...FACE_TURN, id: 'evgeniy-curvy-megaminx', name: 'Evgeniy Curvy Megaminx', maker: "Calvin's Puzzle", year: 2016,
    colours: CLASSIC, grips: turning(DODECA_FACES, 5), cut: { type: 'lathe', n: Z, profile: evgeniyLine() }, jumbles: false, look: stickered(0.03, 0.032, { corner: 0.02 }),
    about: "Evgeniy Grigoriev's round-cornered Megaminx. It turns and solves like a Megaminx, but a ridge along every cut rounds the corners off and hollows out the edges and the centres.",
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'meilong-rediminx', name: 'MeiLong Rediminx', maker: 'MFJS', year: 2019,
    colours: MEILONG, grips: turning(DODECA_CORNERS, 3), cut: ball(FIT.rediminx.d, FIT.rediminx.bend), jumbles: false, look: bare(),
    about: "Justin Costa's mix of a Redi Cube and a Megaminx: the 20 corners turn and carry three edges each. 20 corners and 30 edges; the little stars in the middle of the faces stay put.",
  },
  {
    ...DODECA, ...CORNER_TURN, id: 'mf8-bauhinia-rex-dodecahedron', name: 'Bauhinia Rex Dodecahedron', maker: 'mf8', year: 2011, sizeMm: 44, size: 'edge 44 mm', example: "UFR UFL' UFR+ UFR-",
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: { type: 'ball', n: Z, c: CORNER, r: EDGE }, jumbles: true, look: stickered(0.03, 0.045, { corner: 0.03 }),
    about: 'Every cut is a ball round a corner that runs through the three corners next to it. The 20 corners turn: 30 edges, 60 petals, 60 small triangles and 12 centres. It also jumbles: 44.5° and 75.5° into a turn, cuts line up with those of corners further off.',
  },
  {
    ...CORNER_TURN, id: 'mf8-bauhinia-ball', name: 'Bauhinia Ball', maker: 'mf8', year: 2022, example: "UFR UFL' UFR+ UFR-", shape: 'ball', size: '75 mm', sizeMm: 75, unit: 2, solid: { faces: [], ball: 1 }, zones: FACES, group: DODECA_GROUP,
    colours: CLASSIC, grips: turning(DODECA_CORNERS, 3), cut: flat(FIT.bauhiniaBall), jumbles: true, grid: 0.022, look: stickered(0.03, 0.03, { corner: 0.025, groove: 0.02 }),
    about: 'The Bauhinia cuts on a ball: 20 axes under the corners of a dodecahedron, flat cuts, and the same stops part way through a turn. The twelve colours lie round the middles of its faces.',
  },
  {
    ...HEXBALL, id: 'verypuzzle-megaminx-ball-c1', name: 'Megaminx Ball C1', maker: 'VeryPuzzle', year: 2020, shape: 'ball', size: '95 mm', sizeMm: 95, unit: 2, solid: { faces: [], ball: 1 },
    ...FACE_TURN, axisWord: 'Faces', example: 'F2 U+3 BR2 U-3 F2', jumbles: false, grid: 0.022, look: stickered(0.027, 0.021, { corner: 0.02, groove: 0.02, bay: [0.172, 0.148, 0.09], hub: 0.078 }),
    about: 'A round Megaminx on which two opposite faces, the hexagons U and D, are cut in sixths, while five neighbours still stand round each of them. A hexagon is in line with one neighbour at a time and only that one can turn. It turns by sixths, and every 12° it is in line with the next neighbour. Three pieces of a hexagon move as one row; in a pentagon they block the faces at both their ends.',
  },
  {
    ...DODECA, ...EDGE_TURN, id: 'mf8-helicopter-dodecahedron', name: 'Helicopter Dodecahedron', maker: 'mf8', year: 2011, size: 'edge 35 mm',
    colours: CLASSIC, grips: turning(DODECA_EDGES, 2), cut: ball(FIT.helicopter.d, FIT.helicopter.bend), jumbles: true, look: stickered(0.029, 0.034, { corner: 0.028 }),
    about: 'The 30 edges turn by half a turn, and also stop part way where the curved cuts of two edges line up; from there the puzzle loses its shape. 20 corners, 30 edges and 60 petals; the centres stay put.',
  },
  {
    ...EDGE_TURN, id: 'mf8-helicopter-ball', name: 'Helicopter Ball', maker: 'mf8', year: 2023, shape: 'ball', size: '53 mm', sizeMm: 53, unit: 2, solid: { faces: [], ball: 1 }, zones: CUBE_FACES.map((f) => ({ n: f.n, d: 1 })), group: CUBE_GROUP,
    colours: [0xf4f4f1, 0xffd21f, 0xe03020, 0xff7a1a, 0x1fae45, 0x1a5fd0], grips: turning(CUBE_EDGES, 2), cut: flat(0.6), jumbles: true, look: stickered(0.03, 0, { corner: 0.02, groove: 0.03 }), knobs: { r: 0.112, out: 0.09, count: 8 },
    about: 'A Helicopter Cube as a ball, with a button on every corner to hold it by. It jumbles like the cube, but a ball has no shape to lose.',
  },
  {
    ...DODECA, ...EDGE_TURN, id: 'yuxin-petal-dodecahedron', name: 'Petal Dodecahedron', maker: 'YuXin', year: 2024, sizeMm: 41, size: '92 mm',
    colours: YUXIN, grips: turning(DODECA_EDGES, 2), cut: cone(FIT.petal.angle, FIT.petal.tip), jumbles: true, look: bare(),
    about: "Eitan Cher's Flower Dodecahedron, mass-produced by YuXin: a Helicopter Dodecahedron with narrower cones. The 30 edges turn by half a turn or stop part way, and then the puzzle loses its shape.",
  },
  {
    ...DODECA, id: 'verypuzzle-clover-dodecahedron', name: 'Clover Dodecahedron', maker: 'VeryPuzzle', year: 2017, size: '110 mm', sizeMm: 43,
    axisWord: 'Circles', turnWord: 'jumbling stops', example: 'UFa+ UFa- URb+',
    colours: CLASSIC, grips: turning(alongEdges(FIT.clover.lean), 1), cut: cone(FIT.clover.angle, FIT.clover.tip), jumbles: true, look: stickered(0.025, 0.024, { corner: 0.012, groove: 0.018 }),
    about: 'Two circles turn on every edge, 60 in all. They have no turns that keep the shape: each one goes on until its cuts line up with those of its neighbours, so every move jumbles. The twelve ten-sided centres stay put.',
  },
  {
    ...DODECA, id: 'andromeda-dodecahedron', name: 'Andromeda Dodecahedron', maker: 'GalaxyPuzzle', year: 2025, size: '130 mm', sizeMm: 58.4,
    axisWord: 'Circles', turnWord: 'jumbling stops', example: 'Ua+ Fb- Ua-',
    colours: ANDROMEDA, grips: turning(roundFaces(FIT.andromeda.polar, FIT.andromeda.turn), 1), cut: cone(FIT.andromeda.angle, FIT.andromeda.tip), jumbles: true, look: stickered(0.0155, 0.017, { corner: 0.015, groove: 0.012, edge: 0.016 }),
    about: "David Pitcher's Andromeda on a dodecahedron: 60 axes, five around every face, at the corners of a snub dodecahedron. Nothing turns by a fixed angle; every move goes on until cuts line up again, and it always jumbles.",
  },
  {
    ...DODECA, id: 'andromeda-dodecahedron-plus', name: 'Andromeda Dodecahedron Plus', maker: 'GalaxyPuzzle', year: 2025, size: '130 mm', sizeMm: 58.4,
    axisWord: 'Circles', turnWord: 'jumbling stops', example: 'Ua+ Ub- Ua-',
    colours: ANDROMEDA, grips: turning(ANDROMEDA_AXES, 1), cut: cone(FIT.andromeda.angle, FIT.andromeda.tip), caps: [...ANDROMEDA_AXES.map((a) => ({ ...a, cut: cone(FIT.andromeda.angle, FIT.andromeda.tip) })), ...PLUS_EXTRA],
    ignore: (inside) => (cut) => !!PLUS_OWNERS.get(cut)?.some((id) => !inside.has(id)),
    jumbles: true, look: stickered(0.0135, 0.015, { corner: 0.012, groove: 0.01, edge: 0.014 }),
    about: 'The Andromeda Dodecahedron with fewer pieces glued together: every petal is cut once more, where a turn by one step brings a neighbour\'s cut. More turns stay free after the first jumble.',
  },
];
export const DODECA_SPECS = Object.fromEntries(list.map((s) => [s.id, s])) as Readonly<Record<DodecaId, DodecaSpec>>;
