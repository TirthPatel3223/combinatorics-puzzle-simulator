import { describe, expect, it } from 'vitest';
import { resolveAlgorithm } from '../../src/octahedra/notation';
import { octaModel } from '../../src/octahedra/pieces';
import { capGeometries } from '../../src/octahedra/render/stickerless';
import { pieceGeometry, shrink } from '../../src/octahedra/render/meshes';
import { generateScramble } from '../../src/octahedra/scramble';
import { OCTA_SPECS } from '../../src/octahedra/specs';
import { OctaState } from '../../src/octahedra/state';
import { polygonArea } from '../../src/puzzle/polyhedron';
import { dot } from '../../src/puzzle/vec';
import { colours, seen, slots } from './dualSeen';
import { octaSuite } from './suite';

const ID = 'diansheng-dual-octahedron';
octaSuite(ID, { pieces: 26, stickers: 56, grips: 9, angles: ['90.0'] });

const spec = OCTA_SPECS[ID];
const model = octaModel(ID);
const outside = model.pieces.slice(0, model.surface);
const play = (text: string) => {
  const s = OctaState.solved(model);
  const r = resolveAlgorithm(s, text);
  expect(r.error).toBeNull();
  for (const t of r.turns) expect(s.apply(t).ok).toBe(true);
  return s;
};

describe(`${ID} as photographed`, () => {
  it('is a 3x3x3: six corners of four colours, twelve edges of two, eight face triangles of one', () => {
    const count = (n: number) => outside.filter((p) => p.stickers.length === n).length;
    expect([count(4), count(2), count(1)]).toEqual([6, 12, 8]);
    for (let f = 0; f < 8; f++) expect(slots(model).filter((s) => s.face === f)).toHaveLength(7);
  });

  it('has the colours of the pictures, handedness and opposite faces too', () => {
    const colour = (key: string) => spec.faces.find((f) => f.key === key)!.color;
    // Opposite faces: white and yellow, red and orange, blue and green, purple and grey.
    expect([colour('DFL'), colour('UBR')]).toEqual([0xf1f1ee, 0xf8d71c]);
    expect([colour('DBL'), colour('UFR')]).toEqual([0xd3121c, 0xff8426]);
    expect([colour('DFR'), colour('UBL')]).toEqual([0x2763c9, 0x27ab45]);
    expect([colour('UFL'), colour('DBR')]).toEqual([0x7d35c4, 0x8b8d91]);
    // Round the F corner, clockwise from outside: orange, blue, white, purple.
    expect(['UFR', 'DFR', 'DFL', 'UFL'].map(colour)).toEqual([0xff8426, 0x2763c9, 0xf1f1ee, 0x7d35c4]);
  });

  it('shows how its corners are turned, as a Rubik cube does not for its centres', () => {
    expect(play("R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'").isSolved()).toBe(true);
    // (R U)105 is nothing on a Rubik's Cube but for two centres turned a quarter.
    const s = play(Array(105).fill('R U').join(' '));
    const turned = outside.filter((p) => s.orients[p.id] !== 0);
    expect(turned.map((p) => p.stickers.length)).toEqual([4, 4]);
    expect(s.isSolved()).toBe(false);
  });

  it('cannot show a twisted face triangle', () => {
    const triangles = slots(model).map((s, i) => [s, i] as const).filter(([s]) => s.kind === 'triangle');
    expect(triangles).toHaveLength(8);
    expect(colours(OctaState.solved(model)).every((c, i) => c === slots(model)[i].face)).toBe(true);
  });

  it('scrambles until seams and slots look like chance (one in eight)', () => {
    const sum: Record<string, number> = {};
    const runs = 150;
    for (let i = 0; i < runs; i++) {
      for (const [k, v] of Object.entries(seen(generateScramble(model, 900 + i).state))) sum[k] = (sum[k] ?? 0) + v / runs;
    }
    expect(Object.keys(sum).sort()).toEqual(['home:corner', 'home:edge', 'home:triangle', 'same:corner-edge', 'same:edge-triangle']);
    for (const [k, v] of Object.entries(sum)) expect(v, k).toBeLessThan(0.16);
  });
});

describe(`${ID} stickerless pieces`, () => {
  const mm = model.mm;
  const style = spec.stickerless!;

  it('gives every outer face a cap of its own colour, inside its piece and no deeper than the real one', () => {
    for (const p of outside) {
      const body = shrink(model, p);
      const caps = capGeometries(model, p.atom, body, p.stickers.map((s) => s.face));
      expect([...new Set(caps.map((c) => c.face))].sort(), `piece ${p.id}`).toEqual(p.stickers.map((s) => s.face).sort());
      for (const c of caps) {
        const f = model.faces[c.face];
        const at = c.geometry.getAttribute('position');
        for (let k = 0; k < at.count; k++) {
          const v = [at.getX(k), at.getY(k), at.getZ(k)] as const;
          // The floor under a cap reaches the piece's cut; the cap itself stops half a gap short of it.
          for (const q of c.shade < 0.2 ? p.atom.planes : body.planes) expect(dot(q.n, v)).toBeLessThan(q.d + 1e-6);
          expect(f.d - dot(f.n, v)).toBeLessThan(style.depthMm * mm + 1e-6);
        }
      }
    }
  });

  it('leaves no border: the flat top of a cap covers nearly all of its face', () => {
    for (const p of outside) {
      const body = shrink(model, p);
      for (const cap of pieceGeometry(model, p).stickers.filter((s) => s.shade === 1)) {
        const f = model.faces[cap.face];
        const face = body.faces.find((x) => dot(x.plane.n, f.n) > 1 - 1e-9)!;
        const all = polygonArea(face.verts.map((i) => body.vertices[i]), f.n);
        const at = cap.geometry.getAttribute('position');
        // Area of the hull's triangles that lie in the face itself.
        let top = 0;
        for (let k = 0; k < at.count; k += 3) {
          const t = [0, 1, 2].map((j) => [at.getX(k + j), at.getY(k + j), at.getZ(k + j)] as const);
          if (t.every((v) => Math.abs(dot(f.n, v) - f.d) < 1e-6)) top += Math.abs(polygonArea(t, f.n));
        }
        expect(top / all, `piece ${p.id}`).toBeGreaterThan(0.72);
      }
    }
  });

  it('draws the caps darker down their walls, and the plastic under them pale', () => {
    const geo = pieceGeometry(model, outside[0]);
    expect(new Set(geo.stickers.map((s) => s.shade))).toEqual(new Set([1, 0.4, 0.14]));
    expect(style.coreColor).toBeGreaterThan(0x808080);
  });
});
