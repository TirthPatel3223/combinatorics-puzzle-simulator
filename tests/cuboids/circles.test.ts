import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Stage } from '../../src/render/scene';
import { CUBOID_CATALOG, getCuboidSpec } from '../../src/cuboids/catalog';
import { type PrismPart, discFace, sideAxes } from '../../src/cuboids/circles';
import { AXIS_INDEX, CUBE_GROUP, FACE_AXIS, FACE_NORMAL, type FaceId, type Vec3, boxCenter } from '../../src/cuboids/geometry';
import { type CuboidModel, buildCuboidModel } from '../../src/cuboids/model';
import { invertMove, parseAlgorithm } from '../../src/cuboids/notation';
import { buildCuboidSceneAssets, setPieceTransform } from '../../src/cuboids/render/meshes';
import { CuboidPicker } from '../../src/cuboids/render/picking';
import { buildCuboidGeometry, shapeKey } from '../../src/cuboids/render/pieces';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { type CuboidMove, CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const SPECS = CUBOID_CATALOG.filter((c) => c.circles);
const IDS = SPECS.map((s) => s.id);
const modelOf = (id: string) => buildCuboidModel(getCuboidSpec(id));

function run(model: CuboidModel, alg: string): CuboidState {
  const st = CuboidState.solved(model);
  const p = parseAlgorithm(alg, st.catalog);
  if (!p.ok) throw new Error(p.error);
  return st.applyAll(p.moves, true);
}

/** The faces of the circle pieces and of the other pieces that a turn takes along. */
function taken(st: CuboidState, token: string, amount: 1 | 2 = 1) {
  const c = st.checkMove(token, amount);
  if (!c.ok) throw new Error(c.reason);
  const discs: Partial<Record<FaceId, number>> = {};
  let bodies = 0;
  for (const i of c.moving) {
    const f = discFace(st, i);
    if (f) discs[f] = (discs[f] ?? 0) + 1;
    else bodies++;
  }
  return { discs, bodies };
}

function randomTurn(st: CuboidState, rng: () => number): CuboidMove | null {
  const s = st.catalog.primary[Math.floor(rng() * st.catalog.primary.length)];
  const amount = s.quarterAllowed ? ([1, -1, 2] as const)[Math.floor(rng() * 3)] : 2;
  return st.checkMove(s.token, amount).ok ? { token: s.token, amount } : null;
}

// ------------------------------------------------------------------------------------------------ solids

/** Whether a point of the solved puzzle is inside a piece, `skin` away from its surface. */
function inside(model: CuboidModel, i: number, p: Vec3, skin: number): boolean {
  const piece = model.pieces[i];
  const parts = piece.circle?.parts ?? [];
  if (parts.length === 0) {
    const b = piece.homeBox;
    return [0, 1, 2].every((k) => p[k] > b[2 * k] + skin && p[k] < b[2 * k + 1] - skin);
  }
  const rho = model.spec.circles!.rho * 2;
  return parts.some((q) => {
    const { axis, sign } = FACE_AXIS[q.face];
    const h = p[AXIS_INDEX[axis]] * sign;
    const [u, v] = sideAxes(q.face);
    const r = Math.hypot(p[u], p[v]);
    return (
      h > q.from + skin && h < q.to - skin &&
      p[u] > q.rect[0] + skin && p[u] < q.rect[1] - skin && p[v] > q.rect[2] + skin && p[v] < q.rect[3] - skin &&
      (q.disc === undefined || (q.disc === 'in' ? r < rho - skin : r > rho + skin))
    );
  });
}

const samplesOf = new Map<string, Vec3[][]>();
/** Points all over every piece, in the solved puzzle's coordinates. */
function samples(model: CuboidModel): Vec3[][] {
  let out = samplesOf.get(model.spec.id);
  if (!out) {
    out = model.pieces.map((piece, i) => {
      const parts: readonly PrismPart[] = piece.circle?.parts ?? [];
      const pts: Vec3[] = [];
      const add = (lo: Vec3, hi: Vec3) => {
        const n = [0, 1, 2].map((k) => Math.max(2, Math.ceil((hi[k] - lo[k]) / 0.45)));
        for (let a = 0; a <= n[0]; a++) for (let b = 0; b <= n[1]; b++) for (let c = 0; c <= n[2]; c++) {
          const p: Vec3 = [a / n[0], b / n[1], c / n[2]].map((t, k) => lo[k] + 0.03 + t * (hi[k] - lo[k] - 0.06)) as unknown as Vec3;
          if (inside(model, i, p, 0.02)) pts.push(p);
        }
      };
      if (parts.length === 0) {
        const b = piece.homeBox;
        add([b[0], b[2], b[4]], [b[1], b[3], b[5]]);
      }
      for (const q of parts) {
        const { axis, sign } = FACE_AXIS[q.face];
        const lo = [0, 0, 0];
        const hi = [0, 0, 0];
        const a = AXIS_INDEX[axis];
        const [u, v] = sideAxes(q.face);
        [lo[a], hi[a]] = sign === 1 ? [q.from, q.to] : [-q.to, -q.from];
        [lo[u], hi[u], lo[v], hi[v]] = q.rect;
        add(lo as unknown as Vec3, hi as unknown as Vec3);
      }
      return pts;
    });
    samplesOf.set(model.spec.id, out);
  }
  return out;
}

/** The smallest box round points. */
function hull(pts: readonly Vec3[]): number[] {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const p of pts) for (let k = 0; k < 3; k++) {
    if (p[k] < b[2 * k]) b[2 * k] = p[k];
    if (p[k] > b[2 * k + 1]) b[2 * k + 1] = p[k];
  }
  return b;
}

/** Puts every piece where it is `degrees` into the turn and looks for a point that two pieces claim. */
function collision(st: CuboidState, moving: ReadonlySet<number>, axis: number, degrees: number): string | null {
  const { model } = st;
  const local = samples(model);
  const a = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const spin = (p: Vec3, s: number): Vec3 => {
    const q: [number, number, number] = [0, 0, 0];
    q[axis] = p[axis];
    q[u] = p[u] * cos - s * p[v] * sin;
    q[v] = s * p[u] * sin + p[v] * cos;
    return q;
  };
  const place = model.pieces.map((p, i) => ({ m: CUBE_GROUP.mats[st.ori[i]], h: boxCenter(p.homeBox), c: boxCenter(st.boxes[i]) }));
  /** From the solved puzzle to where the piece is now. */
  const out = (j: number, p: Vec3): Vec3 => {
    const { m, h, c } = place[j];
    const d: Vec3 = [p[0] - h[0], p[1] - h[1], p[2] - h[2]];
    return [0, 1, 2].map((k) => c[k] + m[k][0] * d[0] + m[k][1] * d[1] + m[k][2] * d[2]) as unknown as Vec3;
  };
  const back = (j: number, w: Vec3): Vec3 => {
    const { m, h, c } = place[j];
    const d: Vec3 = [w[0] - c[0], w[1] - c[1], w[2] - c[2]];
    return [0, 1, 2].map((k) => h[k] + m[0][k] * d[0] + m[1][k] * d[1] + m[2][k] * d[2]) as unknown as Vec3;
  };
  const world = local.map((pts, i) => pts.map((p) => out(i, p)));
  const boxes = world.map(hull);
  const goes = world.map((_, i) => i).filter((i) => moving.has(i));
  const stays = world.map((_, i) => i).filter((i) => !moving.has(i));
  const test = (from: readonly number[], to: readonly number[], s: number) => {
    for (const i of from) {
      const pts = world[i].map((p) => spin(p, s));
      const h = hull(pts);
      for (const j of to) {
        const b = boxes[j];
        if (h[0] > b[1] || h[1] < b[0] || h[2] > b[3] || h[3] < b[2] || h[4] > b[5] || h[5] < b[4]) continue;
        for (const w of pts) {
          if (w[0] < b[0] || w[0] > b[1] || w[1] < b[2] || w[1] > b[3] || w[2] < b[4] || w[2] > b[5]) continue;
          if (inside(model, j, back(j, w), 0.05)) return `${i} in ${j} at ${w.map((x) => x.toFixed(2))}`;
        }
      }
    }
    return null;
  };
  return test(goes, stays, 1) ?? test(stays, goes, -1);
}

describe('cuboids with circles: what a turn takes along', () => {
  it('type 0 circles stay with the core, type 1 circles go with the ring', () => {
    for (const spec of SPECS.filter((x) => x.circles!.style === 'locked')) {
      const st = CuboidState.solved(buildCuboidModel(spec));
      for (const [face, type] of Object.entries(spec.circles!.faces) as [FaceId, 0 | 1][]) {
        const slice = st.catalog.byAxis.Y.filter((x) => x.face === face && !x.beyond).sort((a, b) => a.depth - b.depth);
        // The layer the circle lies in: the outermost one there, past the tower's own caps on the two-storey ends.
        const at = slice.find((x) => st.checkMove(x.token, 1).ok && Object.keys(taken(st, x.token).discs).length === type);
        expect(at, `${spec.id} ${face}`).toBeDefined();
      }
    }
    expect(taken(CuboidState.solved(modelOf('3x3x3-super-00')), 'U')).toEqual({ discs: {}, bodies: 8 });
    expect(taken(CuboidState.solved(modelOf('3x3x4-super-01')), 'U')).toEqual({ discs: { U: 9 }, bodies: 8 });
    expect(taken(CuboidState.solved(modelOf('3x3x4-super-01')), 'D')).toEqual({ discs: {}, bodies: 8 });
  });

  it('the types change ends with their centre pieces', () => {
    const m = modelOf('3x3x4-super-01');
    const before = CuboidState.solved(m);
    const after = run(m, 'R2 F2 L2 B2');
    const goes = (s: CuboidState, f: 'U' | 'D') => (taken(s, f).discs[f] ?? 0) > 0;
    expect(goes(before, 'U')).not.toBe(goes(before, 'D'));
    // A half turn of both the slice and the sides takes the whole end over.
    const centreAt = (s: CuboidState) => m.pieces.flatMap((p, i) => (p.circle?.centre === 1 ? [discFace(s, i)] : []));
    expect(centreAt(before)).toHaveLength(1);
    expect(centreAt(after)).toHaveLength(1);
    for (const s of [before, after]) expect(goes(s, centreAt(s)[0] as 'U' | 'D')).toBe(true);
  });

  it("Calvin's circles turn by themselves, nine pieces at a time", () => {
    for (const s of SPECS.filter((x) => x.circles!.style === 'free')) {
      const st = CuboidState.solved(buildCuboidModel(s));
      const slots = st.catalog.primary.filter((x) => x.slot && x.token.endsWith('o'));
      expect(slots.map((x) => x.slot).sort(), s.id).toEqual(Object.keys(s.circles!.faces).sort());
      for (const x of slots) expect(taken(st, x.token), `${s.id} ${x.token}`).toEqual({ discs: { [x.slot!]: 9 }, bodies: 0 });
    }
  });

  it("only the Semi-Super's circles can be blocked: a whole piece on such a face holds them", () => {
    const blocked = (id: string) => {
      const st = CuboidState.solved(modelOf(id));
      const rng = mulberry32(11);
      let n = 0;
      for (let k = 0; k < 400; k++) {
        const m = randomTurn(st, rng);
        if (m) st.apply(m, false);
        else n++;
      }
      return n;
    };
    for (const s of SPECS.filter((x) => x.circles!.style === 'free')) {
      if (s.id === '3x3x5-super-semi') expect(blocked(s.id)).toBeGreaterThan(50);
      else expect(blocked(s.id), s.id).toBe(0);
    }
  });
});

describe('cuboids with circles: solids', () => {
  it.each(IDS)('%s: no two pieces share room, at rest or on the way, and every turn can be undone', (id) => {
    const model = modelOf(id);
    const st = CuboidState.solved(model);
    expect(collision(st, new Set([0]), 0, 0), 'solved').toBeNull();
    const rng = mulberry32(3);
    const done: CuboidMove[] = [];
    for (let k = 0; done.length < 30 && k < 900; k++) {
      const m = randomTurn(st, rng);
      if (!m) continue;
      const c = st.checkMove(m.token, m.amount);
      if (!c.ok) continue;
      const slice = st.sliceFor(m.token);
      const moving = new Set(c.moving);
      for (const deg of [17, 45]) {
        expect(collision(st, moving, AXIS_INDEX[slice.axis], deg), `${id} ${done.map((x) => x.token + x.amount).join(' ')} then ${m.token}, ${deg}°`).toBeNull();
      }
      st.apply(m, false);
      done.push(m);
      expect(st.hasOverlaps(), `${id} after ${done.length}`).toBe(false);
    }
    expect(done.length).toBe(30);
    st.applyAll(done.slice().reverse().map(invertMove), true);
    expect(st.isSolved()).toBe(true);
  }, 30_000);

  it('a turn that is refused would push pieces through each other', () => {
    let seen = 0;
    for (const id of ['3x3x3-super', '3x3x5-super-i']) {
      const model = modelOf(id);
      const st = CuboidState.solved(model);
      const rng = mulberry32(21);
      for (let k = 0; k < 300 && seen < 24; k++) {
        const slice = st.catalog.primary[Math.floor(rng() * st.catalog.primary.length)];
        const c = st.checkMove(slice.token, slice.quarterAllowed ? 1 : 2);
        if (c.ok) {
          st.apply({ token: slice.token, amount: slice.quarterAllowed ? 1 : 2 }, false);
          continue;
        }
        if (!/jam/.test(c.reason)) continue;
        // What lies past the cut, with the circle of that end and without it: neither turns freely.
        const ai = AXIS_INDEX[slice.axis];
        const past = st.boxes.flatMap((b, i) => ((slice.side === 1 ? b[2 * ai] >= slice.cut : b[2 * ai + 1] <= slice.cut) ? [i] : []));
        const face = (slice.side === 1 ? { X: 'R', Y: 'U', Z: 'F' } : { X: 'L', Y: 'D', Z: 'B' })[slice.axis] as FaceId;
        const disc = st.boxes.flatMap((_, i) => (discFace(st, i) === face ? [i] : []));
        const withIt = new Set([...past, ...disc]);
        const without = new Set(past.filter((i) => !disc.includes(i)));
        const type = model.pieces[disc.find((i) => model.pieces[i].circle?.centre !== undefined) ?? disc[0]]?.circle?.centre;
        const set = type === 0 ? without : withIt;
        expect(collision(st, set, ai, 45), `${id} ${slice.token}: ${c.reason}`).not.toBeNull();
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(10);
  }, 30_000);
});

describe('cuboids with circles: meshes', () => {
  it.each(IDS)('%s: bodies face outwards and every sticker keeps one margin to straight and round sides', (id) => {
    const model = modelOf(id);
    const geo = buildCuboidGeometry(model, true);
    const unit = model.halfUnitScale;
    const rho = model.spec.circles!.rho * geo.cubiePitch;
    for (const [key, shape] of geo.shapes) {
      const { positions: p, normals: n, indices } = shape.body;
      expect(indices.length, key).toBeGreaterThan(0);
      let agree = 0;
      let volume = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(p, 3 * indices[t + k]));
        const cross = b.clone().sub(a).cross(c.clone().sub(a));
        volume += a.dot(cross) / 6;
        if (cross.length() < 1e-9) continue;
        const mean = new THREE.Vector3();
        for (let k = 0; k < 3; k++) mean.add(new THREE.Vector3().fromArray(n, 3 * indices[t + k]));
        if (cross.dot(mean) < -1e-9) agree++;
      }
      expect(agree, `${id} ${key}: triangles against their normals`).toBe(0);
      expect(volume, `${id} ${key} volume`).toBeGreaterThan(0);
      for (let i = 0; i < n.length; i += 3) expect(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1)).toBeLessThan(1e-4);
    }
    let checked = 0;
    for (const piece of model.pieces) {
      const shape = geo.shapes.get(shapeKey(model, piece))!;
      piece.circle?.stickerDisc.forEach((disc, k) => {
        if (!disc) return;
        const { face } = piece.stickers[k];
        const s = shape.stickers[face];
        const [u, v] = sideAxes(face);
        const c = boxCenter(piece.homeBox);
        const b = piece.homeBox;
        const normal = FACE_NORMAL[face];
        const depth = (i: number) => s.positions[i] * normal[0] + s.positions[i + 1] * normal[1] + s.positions[i + 2] * normal[2];
        const top = Math.max(...Array.from({ length: s.positions.length / 3 }, (_, i) => depth(3 * i)));
        let round = Infinity;
        let straight = Infinity;
        for (let i = 0; i < s.positions.length; i += 3) {
          if (top - depth(i) > 1e-6) continue;
          const pu = s.positions[i + u] + c[u] * unit;
          const pv = s.positions[i + v] + c[v] * unit;
          round = Math.min(round, (disc === 'in' ? 1 : -1) * (rho - Math.hypot(pu, pv)));
          straight = Math.min(straight, pu - b[2 * u] * unit, b[2 * u + 1] * unit - pu, pv - b[2 * v] * unit, b[2 * v + 1] * unit - pv);
        }
        expect(straight, `${id} ${piece.id} ${face} straight`).toBeCloseTo(geo.stickerMargin, 4);
        // The middle piece of a circle is a plain square: the round side is far away.
        if (disc === 'in' && piece.circle!.centre === undefined && round > geo.stickerMargin * 2) return;
        if (round < geo.stickerMargin * 2) {
          expect(round, `${id} ${piece.id} ${face} round`).toBeGreaterThan(geo.stickerMargin - 2e-3);
          checked++;
        }
      });
    }
    expect(checked, id).toBeGreaterThan(0);
  });
});

describe('cuboids with circles: clicking', () => {
  it.each(['3x3x5-super-cuboid', '3x3x4-super', '2x2x4-super'])('%s: a click turns what is under it', (id) => {
    const model = modelOf(id);
    const assets = buildCuboidSceneAssets(model, buildCuboidGeometry(model, true));
    const st = CuboidState.solved(model);
    const root = new THREE.Group();
    for (const v of assets.visuals) {
      setPieceTransform(v, model, st.boxes[v.pieceId], st.ori[v.pieceId]);
      root.add(v.group);
    }
    root.updateMatrixWorld(true);
    const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
    const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }), addEventListener() {}, style: {} };
    const stage = { renderer: { domElement: el }, camera, root } as unknown as Stage;
    const picker = new CuboidPicker(stage, assets.visuals, () => st, { onHover() {}, onTurn() {} });
    const u = model.halfUnitScale;
    /** Look straight at a face and click (x, y) half cubies from its middle. */
    const click = (face: FaceId, x: number, y: number) => {
      const n = new THREE.Vector3(...FACE_NORMAL[face]);
      camera.position.copy(n).multiplyScalar(30);
      camera.up.set(0, Math.abs(n.y) > 0.5 ? 0 : 1, Math.abs(n.y) > 0.5 ? -1 : 0);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      return picker.tokenAt(400 + x * u * 100, 400 - y * u * 100);
    };
    if (id === '2x2x4-super') {
      // The quarter circles are the tops of the inner pieces, so a click there turns the inner layer.
      expect(click('U', 0.3, 0.3)).toBe('2U');
      expect(click('U', 1.8, 1.8)).toBe('U');
      expect(click('F', 0.5, 0.5)).toBe('F');
    } else if (id === '3x3x5-super-cuboid') {
      expect(click('F', 0, 0)).toBe('Fo');
      expect(click('F', 1.5, 0)).toBe('Fo');
      expect(click('F', 2.7, 2.7)).toBe('F');
      expect(click('U', 0, 0)).toBe('U');
    } else {
      expect(click('U', 0.3, 0.3)).toBe('U');
      expect(click('U', model.bounds[1] - 0.2, model.bounds[1] - 0.2)).toBe('U');
      expect(click('F', 0.5, 0.5)).toBe('F');
    }
    assets.dispose();
  });
});

describe('cuboids with circles: scrambles', () => {
  /** Share of neighbours that still lie side by side the same way round, over ten scrambles. Three times the turns do not lower it. */
  const LIMIT: Record<string, number> = { locked: 0.22, stem: 0.1, free: 0.09 };

  it.each(IDS)('%s: every layer and circle turns often and the pieces are mixed', (id) => {
    const model = modelOf(id);
    const homes = model.pieces.map((p) => boxCenter(p.homeBox));
    const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const near = homes.flatMap((a, i) => homes.flatMap((b, j) => (j > i && dist(a, b) < 2.3 ? [[i, j, dist(a, b)]] : [])));
    const N = 10;
    const used = new Map<string, number>();
    let kept = 0;
    let home = 0;
    for (let seed = 1; seed <= N; seed++) {
      const { moves } = generateDetailedScramble(model, mulberry32(seed * 31));
      expect(moves.length).toBeLessThan(140);
      for (const m of moves) used.set(m.token, (used.get(m.token) ?? 0) + 1);
      const s = CuboidState.solved(model).applyAll(moves, true);
      for (const [i, j, d] of near) if (s.ori[i] === s.ori[j] && Math.abs(dist(boxCenter(s.boxes[i]), boxCenter(s.boxes[j])) - d) < 1e-6) kept++;
      s.boxes.forEach((b, i) => s.ori[i] === 0 && String(b) === String(model.pieces[i].homeBox) && home++);
    }
    for (const slice of CuboidState.solved(model).catalog.primary) {
      expect((used.get(slice.token) ?? 0) / N, `${id} ${slice.token} per scramble`).toBeGreaterThan(4);
    }
    expect(kept / N / near.length, `${id} neighbours left`).toBeLessThan(LIMIT[model.spec.circles!.style]);
    expect(home / N / model.pieces.length, `${id} at home`).toBeLessThan(0.32);
  });
});
