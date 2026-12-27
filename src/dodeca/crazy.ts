import type { CapSpec, GripSpec } from './specs';
import type { DodecaId } from './ids';
import { DODECA_FACES } from './frames';
import type { Region } from './region';

/**
 * Crazy Megaminxes: Megaminxes with one to three circles on every face. A code says what a face takes along when it turns,
 * one digit per circle from the inside out: 1 turns with the face, 0 stays where it is. What lies inside a circle that
 * stays is still carried along by the neighbouring faces. docs/crazy-megaminxes.md says where every code comes from.
 */
/** The faces by the first letters of their colours, in the order U F R BR BL L D DR DBR B DBL DL. */
const HUES = ['W', 'G', 'R', 'B', 'Y', 'P', 'Gy', 'LY', 'Pk', 'LG', 'O', 'LB'] as const;
export type Hue = (typeof HUES)[number];
/** Every face has the code `rest`, but for those listed. */
const codes = (rest: string, other: Readonly<Record<string, readonly Hue[]>> = {}): string[] =>
  HUES.map((h) => Object.entries(other).find(([, faces]) => faces.includes(h))?.[0] ?? rest);

/** The eight planets of DaYan and mf8, from the chart on their boxes. */
export const PLANETS = {
  mercury: codes('0', { 1: ['W', 'Gy'] }),
  venus: codes('0', { 1: ['W', 'Pk', 'LB'] }),
  earth: codes('0', { 1: ['W', 'B', 'Gy', 'LB'] }),
  mars: codes('0', { 1: ['W', 'B', 'Y', 'Gy', 'LB', 'LY'] }),
  jupiter: codes('1', { 0: ['W', 'Gy'] }),
  saturn: codes('1', { 0: ['W', 'LG', 'O', 'LB', 'LY', 'Pk'] }),
  uranus: codes('1', { 0: ['W', 'B', 'Gy', 'LB'] }),
  neptune: codes('1', { 0: ['W', 'Y', 'B', 'Gy', 'LB', 'LY'] }),
} as const;
export type Planet = keyof typeof PLANETS;
export const PLANET_NAMES = Object.keys(PLANETS) as Planet[];
/** Random turns until no kind of neighbours stays together more often than now and then, tools/crazyminx/mix.gen.ts. */
export const PLANET_TURNS: Record<Planet, number> = { mercury: 200, venus: 200, earth: 160, mars: 120, jupiter: 260, saturn: 160, uranus: 200, neptune: 120 };
export const randomTurns = (turns: number) => ({ turns, algorithms: 0, jumble: 0 });
export const planetId = (p: Planet): DodecaId => `dayan-crazy-megaminx-${p}`;

export const FULL_FUNCTION = codes('0');
/** AJ: four faces of each kind. White, blue and yellow are seen on photos of half-turned layers, the other nine faces are a guess. */
export const AJ_DOUBLE = codes('01', { 11: ['W', 'B', 'Y', 'R'], '00': ['Gy', 'LB', 'LY', 'O'] });
export const TRIPLE = codes('111', { '000': ['R', 'Y', 'LB'], '001': ['B', 'G', 'Gy'], '011': ['P', 'LY', 'LG'] });

/** What a code means, in words for the panel. */
export function codeText(code: string): string {
  const stay = code.lastIndexOf('0') + 1;
  const n = code.length;
  if (n === 1) return stay ? 'circle stays' : 'circle turns too';
  if (!stay) return 'all circles turn too';
  if (stay === n) return n === 2 ? 'both circles stay' : 'all circles stay';
  return stay === 1 ? 'inner circle stays' : `inner ${stay} circles stay`;
}

const circle = (face: string, j: number) => `${face}:${j}`;
const layerOf = (cut: string) => cut.split(':')[0];

/** The cuts and turns of a crazy Megaminx: `radii` are those of the circles on a face, which lies 1 from the centre. */
export function crazy(layer: Region, radii: readonly number[], code: readonly string[]) {
  const caps: CapSpec[] = [
    ...DODECA_FACES.map((f) => ({ ...f, cut: layer })),
    // Cones from the centre of the puzzle: no two faces' cones meet.
    ...DODECA_FACES.flatMap((f) => radii.map((r, j) => ({ id: circle(f.id, j), n: f.n, cut: { type: 'cone', n: f.n, angle: Math.atan(r), t: 0 } as Region }))),
  ];
  const grips: GripSpec[] = DODECA_FACES.map((f, i) => {
    const stay = code[i].lastIndexOf('0');
    if (code[i].length !== radii.length || code[i].slice(0, stay + 1).includes('1')) throw new Error(`No such face: ${code[i]}`);
    return { ...f, order: 5, code: code[i], takes: [{ within: [f.id], without: stay < 0 ? [] : [circle(f.id, stay)] }] };
  });
  return {
    caps, grips, cut: layer,
    // A circle only divides the layer of its own face, not what lies below it.
    ignore: (inside: ReadonlySet<string>) => (cut: string) => cut.includes(':') && !inside.has(layerOf(cut)),
  };
}
/** The small three-sided pieces where two cuts cross within a circle, which some makers leave out. */
export const circleCorner = (inside: ReadonlySet<string>): boolean => [...inside].filter((c) => !c.includes(':')).length === 3 && inside.size > 3;
