import { type Vec3, add, dot, mat3Vec, scale } from '../puzzle/vec';
import { cornersOf, to3 } from './geom';
import type { Spec } from './spec';
import { type Motion, Motions, move } from './state';

const text = (p: Vec3) => p.map((x) => Math.round(x * 500) + 0).join();

/** One coloured thing on a piece: which colour shows where. */
export class Feature {
  constructor(
    private readonly name: string,
    private readonly p: Vec3,
    private readonly n: Vec3,
  ) {}

  look(m: Motion): Feature {
    return new Feature(this.name, move(m, this.p), mat3Vec(m.r, this.n));
  }

  back(m: Motion): string {
    return `${this.name}:${text(move(m, this.p))}:${text(mat3Vec(m.r, this.n))}`;
  }
}

/** A puzzle with everything the state needs worked out. */
export class Model {
  readonly motions = new Motions();
  /** Per part: the side a piece in a given place is on. */
  readonly sides: Map<number, number>[];
  /** Corner points of every piece. */
  readonly hulls: readonly (readonly Vec3[])[];
  readonly features: readonly (readonly Feature[])[];
  readonly solvedLook: ReadonlySet<string>;
  readonly radius: number;
  readonly stickerCount: number;
  readonly visible: number;
  /** The ends of the axes, for the labels. */
  readonly ends: readonly { readonly axis: Vec3; readonly grips: readonly number[] }[];

  readonly pieces: Spec['pieces'];

  constructor(readonly spec: Spec) {
    this.pieces = spec.pieces;
    const { pieces, grips } = spec;
    this.sides = grips.map(() => new Map());
    this.hulls = pieces.map((p) => [...p.cells.flatMap(cornersOf), ...(p.reach ?? [])]);
    this.features = pieces.map((p) => {
      const zero: Motion = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
      const own = p.tiles.map((t) => {
        const mid = scale(t.outline.map((q) => to3(t.plane, q)).reduce(add), 1 / t.outline.length);
        return new Feature(`${t.color}/${t.outline.length}/${size(t.outline)}`, mid, to3({ ...t.plane, o: [0, 0, 0] }, [0, 0], 1));
      });
      if (spec.look.paint) for (const c of p.cells) for (const f of c) if (f.tag >= 0) own.push(new Feature(`f${f.tag}`, scale(f.pts.reduce(add), 1 / f.pts.length), f.n));
      for (const m of p.marks ?? []) own.push(new Feature(`m${p.signature ?? p.kind}`, m, [0, 0, 0]));
      return own.map((f) => f.look(zero));
    });
    const zero = this.motions.get(0);
    this.solvedLook = new Set(this.features.flatMap((own) => own.map((f) => f.back(zero))));
    const c = spec.middle ?? [0, 0, 0];
    this.radius = Math.max(...this.hulls.flat().map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
    this.stickerCount = spec.look.paint ? 0 : pieces.reduce((n, p) => n + p.tiles.length, 0);
    this.visible = pieces.filter((p) => !p.hidden).length;
    const ends: { axis: Vec3; grips: number[] }[] = [];
    grips.forEach((g, i) => {
      if (g.frame !== undefined || g.quiet) return;
      const end = ends.find((e) => dot(e.axis, g.axis) / Math.hypot(...e.axis) / Math.hypot(...g.axis) > 0.9999);
      if (end) end.grips.push(i);
      else ends.push({ axis: scale(g.axis, 1 / Math.hypot(...g.axis)), grips: [i] });
    });
    this.ends = ends;
  }

  gripNamed(name: string): number {
    const i = this.spec.grips.findIndex((g) => g.name === name);
    if (i < 0) throw new Error(`No part ${name}`);
    return i;
  }
}

const size = (o: readonly (readonly [number, number])[]) => {
  let a = 0;
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length];
    a += p[0] * q[1] - q[0] * p[1];
  });
  return Math.round(a * 50);
};
