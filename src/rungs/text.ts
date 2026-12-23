import type { Ladder, PieceKind, Rung } from './data';

const many = (name: string) => (name === 'edge or centre' ? 'edges and centres' : name === 'opposite pair' ? 'opposite pairs' : `${name}s`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const count = (n: number, one: string, more: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

/** The name of every rung, numbered where the same pieces take several: "Edges, part 2 of 3". */
export function rungNames(ladder: Pick<Ladder, 'rungs' | 'kinds'>): string[] {
  const names = ladder.rungs.map((r) => capital(list([...new Set(r.parts.map(([k]) => many(ladder.kinds[k].name)))])) + layersText(r));
  return names.map((name, i) => {
    const total = names.filter((n) => n === name).length;
    return total === 1 ? name : `${name}, part ${names.slice(0, i + 1).filter((n) => n === name).length} of ${total}`;
  });
}

const layersText = ({ layers }: Pick<Rung, 'layers'>) => (layers?.length ? `, ${layers.length > 1 ? 'layers' : 'layer'} ${list(layers.map(String))}` : '');

/** The types of piece of a cube or a minx: where they are, and their colour in the picture of all types. */
export const PIECE_TYPES: Readonly<Record<string, { readonly where: string; readonly colour: string }>> = {
  corner: { where: 'the tips, where three faces meet', colour: '#f2c230' },
  edge: { where: 'the middle of a side', colour: '#e4572e' },
  wing: { where: 'on a side, beside its middle', colour: '#2f7de1' },
  'x-centre': { where: 'on the lines from a face’s middle to its corners', colour: '#2fa36b' },
  't-centre': { where: 'on the lines from a face’s middle to its sides', colour: '#8e5bd0' },
  'oblique centre': { where: 'on neither line', colour: '#e58fb8' },
};

/** Which layers a rung of a cube or a minx is about, for someone who looks at the puzzle. Nothing for other puzzles. */
export function placeText(ladder: Pick<Ladder, 'kinds' | 'series'>, rung: Pick<Rung, 'parts' | 'layers'>): string {
  if (!ladder.series || !rung.parts.length) return '';
  const { name } = ladder.kinds[rung.parts[0][0]];
  const start = `${capital(many(name))}: ${PIECE_TYPES[name].where}.`;
  if (!rung.layers?.length) return start;
  const mirror = rung.layers.length > 1 ? ` Layers ${list(rung.layers.map(String))} and layers ${list([...rung.layers].reverse().map(String))} are mirror images.` : '';
  return `${start} Layer 1 is the outer one, layer 2 the next one in.${mirror}`;
}

/** The rungs that one network solves together with rung i, itself included. */
export function sharedRungs(ladder: Pick<Ladder, 'rungs'>, i: number): number[] {
  const { type } = ladder.rungs[i];
  return ladder.rungs.flatMap((r, j) => (j === i || (type !== undefined && r.type === type) ? [j] : []));
}

/** How the ladder of a cube or a minx goes on for bigger ones. */
export function seriesText({ series, rungs }: Pick<Ladder, 'series' | 'rungs'>): string {
  if (!series) return '';
  const used = new Set(rungs.map((r) => r.type)).size;
  const all = series.shape === 'cube' ? 'Cubes of every size are' : 'Megaminxes of every size are';
  const here = rungs.length === used ? `This one needs ${used === series.rungs ? 'each of them once' : used === 1 ? 'one of them' : `${used} of them`}.` : `This one uses ${used === series.rungs ? 'all' : used} of them, some more than once, which makes ${rungs.length}.`;
  return `${all} solved with the same ${series.rungs} rungs, one for each type of piece, used again for every inner layer. ${here}`;
}

type Goal = 'place' | 'both' | 'turn';
const goal = (kind: PieceKind): Goal => (kind.n === 1 ? 'turn' : kind.turns > 1 ? 'both' : 'place');

/** "Puts 10 of the 30 edges in place and turns them the right way." */
export function solvesText(ladder: Pick<Ladder, 'kinds'>, rung: Pick<Rung, 'parts'>): string {
  const groups = new Map<string, { name: string; goal: Goal; solved: number; all: number }>();
  for (const [k, solved] of rung.parts) {
    const kind = ladder.kinds[k];
    const key = `${kind.name} ${goal(kind)}`;
    const g = groups.get(key) ?? { name: kind.name, goal: goal(kind), solved: 0, all: 0 };
    g.solved += solved;
    g.all += kind.n;
    groups.set(key, g);
  }
  const sentences = [...groups.values()].map((g) => {
    // Pieces of one name can be of several kinds that never mix, such as the 60 centre pieces next to a big dodecahedron's edges.
    const every = ladder.kinds.reduce((n, k) => n + (k.name === g.name ? k.n : 0), 0);
    const names = count(g.all, g.name, many(g.name));
    const which =
      g.solved < g.all
        ? every > g.all
          ? `${count(g.solved, g.name, many(g.name))} from a set of ${g.all}`
          : `${g.solved} of the ${names}`
        : every > g.all
          ? names
          : g.all === 1
            ? `the ${g.name}`
            : g.all === 2
              ? `both ${many(g.name)}`
              : `all ${names}`;
    if (g.goal === 'turn') return `Turns ${which} the right way.`;
    return `Puts ${which} in place${g.goal === 'both' ? ` and turns ${g.solved === 1 ? 'it' : 'them'} the right way` : ''}.`;
  });
  return sentences.join(' ');
}

/** Some solvers track black parts of the mechanism. */
export function hiddenText(hidden: number, all: number): string {
  if (!hidden) return '';
  return ` ${hidden === all ? (all === 1 ? 'It is' : 'They are') : `${hidden} of them ${hidden === 1 ? 'is' : 'are'}`} inside the puzzle, where you can’t see ${hidden === 1 ? 'it' : 'them'}.`;
}

/** What the rung's moves do to the other pieces. */
export function affectsText(ladder: Pick<Ladder, 'rungs'>, i: number): string {
  const rung = ladder.rungs[i];
  const later = ladder.rungs.slice(i + 1).reduce((n, r) => n + r.pieces.length, 0);
  const kept = i === 0 ? '' : `Everything from ${i === 1 ? 'rung 1' : `rungs 1 to ${i}`} stays solved. `;
  if (!later) return `${kept}No pieces are left after this rung, so the puzzle is solved.`;
  if (!rung.touched.length) return `${kept}The ${count(later, 'piece', 'pieces')} of later rungs ${later === 1 ? 'is' : 'are'} not touched.`;
  const some = Math.min(rung.touched.length, later);
  return `${kept}Its moves also disturb ${some === later ? (later === 1 ? 'the one piece' : `all ${later} pieces`) : `${some} of the ${later} pieces`} that later rungs solve.`;
}

/** One of the rung's moves. */
export function exampleText(rung: Rung): string {
  const { turns, moved } = rung.example;
  return `${turns === 1 ? 'One turn' : `A sequence of ${turns.toLocaleString('en-US')} turns`}, played on the solved puzzle. It moves ${count(moved, 'piece', 'pieces')}.`;
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** A number of positions from its log10: "3.7 million" or "5 × 10²²". */
export function positionsText(log10: number): string {
  if (log10 < 6) return Math.max(1, Number((10 ** log10).toPrecision(log10 < 2 ? 2 : 1))).toLocaleString('en-US');
  if (log10 < 9) return `${Number((10 ** (log10 - 6)).toPrecision(1)).toLocaleString('en-US')} million`;
  const exponent = Math.floor(log10 + 1e-9);
  const lead = Math.round(10 ** (log10 - exponent));
  const [m, e] = lead === 10 ? [1, exponent + 1] : [lead, exponent];
  const power = `10${String(e).split('').map((d) => SUPERSCRIPT[Number(d)]).join('')}`;
  return m === 1 ? power : `${m} × ${power}`;
}
