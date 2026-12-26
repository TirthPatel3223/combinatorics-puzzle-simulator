import { describe, expect, it } from 'vitest';
import { GROUP } from '../../src/megaminx/geometry';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Vec3, dot, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import { SCRAMBLE } from '../../src/sunminx/config';
import { BALL_CENTRES, BALL_RADIUS, FACES, inSolid, signature } from '../../src/sunminx/geometry';
import { formatMove, formatSequence, invertSequence, parseSequence } from '../../src/sunminx/notation';
import { PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT } from '../../src/sunminx/pieces';
import { scramble } from '../../src/sunminx/scramble';
import { type Move, SunminxState, invertMove, normalizeTenths } from '../../src/sunminx/state';
import { EXAMPLES } from '../../src/sunminx/ui/panel';

const run = (text: string, state = SunminxState.solved()): SunminxState => {
  for (const m of parseSequence(text)) expect(state.apply(m), `${formatMove(m)} in "${text}"`).not.toBeNull();
  return state;
};
const blocked = (s: SunminxState) => FACES.map((f) => f.name).filter((_, i) => !s.canTurn(i));

describe('pieces', () => {
  it('are 302 pieces with 372 stickers, and 210 hidden ones', () => {
    expect(PIECE_COUNT).toBe(302);
    expect(STICKER_COUNT).toBe(372);
    expect(PIECES.length - PIECE_COUNT).toBe(210);
    const byKind: Record<string, number> = {};
    for (const p of PIECES) byKind[SHAPES[p.shape].kind] = (byKind[SHAPES[p.shape].kind] ?? 0) + 1;
    expect(byKind).toEqual({ centre: 12, kite: 120, sliver: 120, edge: 30, corner: 20, hidden: 210 });
  });

  it('put 31 stickers on every face: a decagon, 10 slivers, 10 kites, 5 edges, 5 corners', () => {
    for (let face = 0; face < 12; face++) {
      const counts: Record<string, number> = {};
      for (const p of PIECES) {
        const kind = SHAPES[p.shape].kind;
        counts[kind] = (counts[kind] ?? 0) + p.colors.filter((c) => c === face).length;
      }
      expect(counts).toEqual({ centre: 1, sliver: 10, kite: 10, edge: 5, corner: 5, hidden: 0 });
    }
  });

  it('fill the solid: nearly every point lies in exactly one piece or the core', () => {
    const keys = new Set(PIECES.map((p) => signature(mat3Vec(p.home, SHAPES[p.shape].seed))));
    expect(keys.size).toBe(PIECES.length);
    const rand = mulberry32(7);
    let total = 0;
    let lost = 0;
    let core = 0;
    while (total < 20000) {
      const p: Vec3 = [rand() * 2.6 - 1.3, rand() * 2.6 - 1.3, rand() * 2.6 - 1.3];
      if (!inSolid(p)) continue;
      total++;
      if (BALL_CENTRES.every((c) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) >= BALL_RADIUS)) core++;
      else if (!keys.has(signature(p))) lost++;
    }
    expect(core / total).toBeGreaterThan(0.15);
    // the slivers of plastic between two cuts that share a groove
    expect(lost / total).toBeLessThan(0.004);
  });
});

describe('turning', () => {
  it('leaves every face free when solved, and 72° turns keep the dodecahedron', () => {
    const s = SunminxState.solved();
    expect(s.isSolved()).toBe(true);
    expect(blocked(s)).toEqual([]);
    run("R U R' F2 DBL", s);
    expect(blocked(s)).toEqual([]);
    expect(s.isDodecahedron()).toBe(true);
    expect(s.isSolved()).toBe(false);
  });

  it('turns a face back to where it was after ten 36° steps, or five 72°', () => {
    expect(run('(R+)10').isSolved()).toBe(true);
    expect(run('(R)5').isSolved()).toBe(true);
    expect(run('R5+ R5-').isSolved()).toBe(true);
  });

  it('jumbles: a 36° turn changes the shape and lets neighbours turn', () => {
    const s = run('R+');
    expect(s.isDodecahedron()).toBe(false);
    expect(blocked(s)).toEqual([]);
    run('U R-', s);
    expect(s.isSolved()).toBe(false);
  });

  it('blocks a face while a piece lies across its cut', () => {
    const s = run('R+ U+');
    expect(blocked(s)).toEqual(['F', 'R']);
    const before = [...PIECES.keys()].map((id) => s.orientation(id).join());
    expect(s.apply({ face: 2, k: -1 })).toBeNull();
    expect([...PIECES.keys()].map((id) => s.orientation(id).join())).toEqual(before);
    expect(s.checkTurn(2).straddlers.length).toBeGreaterThan(0);
  });

  it('never puts two pieces in one place, however jumbled', () => {
    const s = SunminxState.solved();
    const rand = mulberry32(3);
    const keys = PIECES.map((p) => signature(SHAPES[p.shape].seed));
    for (const step of scramble(11, 40)) s.carry(step.move, step.moving);
    const near = 0.025;
    const inside = (p: Vec3) =>
      PIECES.map((_, id) => id).filter((id) => {
        if (SHAPES[PIECES[id].shape].kind === 'hidden') return false;
        const q = mat3Vec(mat3Transpose(s.orientation(id)), p);
        // well inside: not within `near` of a cut
        return (
          [[near, 0, 0], [-near, 0, 0], [0, near, 0], [0, -near, 0], [0, 0, near], [0, 0, -near]].every((d) => {
            const r: Vec3 = [q[0] + d[0], q[1] + d[1], q[2] + d[2]];
            return inSolid(r) && signature(r) === keys[id];
          })
        );
      });
    let hits = 0;
    for (let i = 0; i < 600; i++) {
      const p: Vec3 = [rand() * 2.4 - 1.2, rand() * 2.4 - 1.2, rand() * 2.4 - 1.2];
      if (Math.hypot(...p) < 0.6 || Math.hypot(...p) > 1.1) continue;
      const n = inside(p).length;
      expect(n).toBeLessThanOrEqual(1);
      hits += n;
    }
    expect(hits).toBeGreaterThan(20);
  });

  it('undoes any legal sequence exactly', () => {
    const s = SunminxState.solved();
    const steps = scramble(5, 60);
    for (const { move } of steps) expect(s.apply(move)).not.toBeNull();
    for (let i = steps.length - 1; i >= 0; i--) expect(s.apply(invertMove(steps[i].move))).toEqual(steps[i].moving);
    expect(s.isSolved()).toBe(true);
  });

  it('72° turns carry every piece to another piece’s home', () => {
    const s = run("R U' F2");
    const homes = new Set(PIECES.map((p) => signature(mat3Vec(p.home, SHAPES[p.shape].seed))));
    PIECES.forEach((p, id) => {
      expect(GROUP.some((g) => g.every((v, i) => Math.abs(v - s.orientation(id)[i]) < 1e-6))).toBe(true);
      expect(homes.has(signature(mat3Vec(s.orientation(id), SHAPES[p.shape].seed)))).toBe(true);
    });
  });
});

describe('notation', () => {
  const every: Move[] = [-4, -3, -2, -1, 1, 2, 3, 4, 5].flatMap((k) => FACES.map((_, face) => ({ face, k })));

  it('round-trips every move', () => {
    expect(parseSequence(formatSequence(every))).toEqual(every);
  });

  it('reads angles, groups and commutators', () => {
    expect(parseSequence("R+ R- R R' R3+ R3- R2 R2' R5+")).toEqual(
      [1, -1, 2, -2, 3, -3, 4, -4, 5].map((k) => ({ face: 2, k })),
    );
    expect(parseSequence('(R U)2')).toEqual(parseSequence('R U R U'));
    expect(parseSequence("(R U)'")).toEqual(parseSequence("U' R'"));
    expect(parseSequence('[R+, U]')).toEqual(parseSequence("R+ U R- U'"));
    expect(parseSequence('DBR B R')).toHaveLength(3);
    expect(invertSequence(parseSequence('R+ U5'))).toEqual(parseSequence('U5 R-'));
    expect(normalizeTenths(-5)).toBe(5);
  });

  it('rejects what it cannot read', () => {
    expect(parseSequence('R5')).toEqual([]);
    for (const bad of ['X', 'R2+', 'R++', '(R', 'R]', 'y', 'R6']) expect(() => parseSequence(bad), bad).toThrow();
  });

  it('can play every example, and the block example ends blocked', () => {
    for (const e of EXAMPLES) run(e.text);
    expect(blocked(run(EXAMPLES.find((e) => e.name === 'Block')!.text)).length).toBeGreaterThan(0);
  });
});

describe('scramble', () => {
  it('is the same for the same seed, and every turn of it is legal', () => {
    const a = scramble(1);
    expect(a).toHaveLength(SCRAMBLE.moves);
    expect(scramble(1)).toEqual(a);
    expect(scramble(2)).not.toEqual(a);
    const s = SunminxState.solved();
    for (const step of a) {
      expect(s.apply(step.move)).toEqual(step.moving);
    }
    expect(s.freeFaces().length).toBeGreaterThanOrEqual(SCRAMBLE.minFreeFaces);
  });

  it('mixes: most stickers leave their face and the shape changes', () => {
    for (const seed of [21, 22, 23]) {
      const s = SunminxState.solved();
      for (const step of scramble(seed)) s.carry(step.move, step.moving);
      expect(s.wrongStickers()).toBeGreaterThan(280);
      expect(s.isDodecahedron()).toBe(false);
      for (const shape of SHAPES.map((_, i) => i)) {
        if (!SHAPES[shape].faces.length) continue;
        let off = 0;
        let all = 0;
        PIECES.forEach((p, id) => {
          if (p.shape !== shape || SHAPES[shape].kind === 'centre') return;
          s.stickerNormals(id).forEach((n, i) => {
            all++;
            if (dot(n, FACES[p.colors[i]].n) < 0.999) off++;
          });
        });
        if (all) expect(off / all, SHAPES[shape].name).toBeGreaterThan(SHAPES[shape].name === 'sliver-deep' ? 0.25 : 0.7);
      }
    }
  });
});
