import * as THREE from 'three';
import type { Ladder, StickerSpot } from './data';

/** One thing the puzzle's app draws: a mesh, or one copy of an instanced mesh. */
export interface Part {
  readonly mesh: THREE.Mesh;
  readonly instance: number;
  /** Placement in the stage's root. */
  readonly matrix: THREE.Matrix4;
  /** The solver's piece it belongs to, or -1: the core, or a piece that never moves. */
  piece: number;
}

export interface MatchReport {
  readonly stickers: number;
  /** Stickers with nothing at their place. */
  readonly lost: readonly StickerSpot[];
  /** Stickers with something else than their colour at their place. */
  readonly wrongColour: number;
  /** Colour numbers that stand for black plastic. */
  readonly black: readonly number[];
  /** Those of them with nothing at all at their places, though their pieces are on the model: the frame does not fit. */
  readonly empty: readonly number[];
  /** Pieces of the solver with no mesh at all. */
  readonly missing: readonly number[];
  /** The same, but black all over: parts of the mechanism that the model does not show. */
  readonly hidden: readonly number[];
  /** Two pieces of the solver drawn as one, though they can move apart. */
  readonly torn: readonly (readonly [number, number])[];
  /** Meshes that belong to no piece, by name. */
  readonly loose: readonly string[];
  /** The frame used, for the checks. */
  readonly fit: string;
  readonly tries: readonly string[];
}

export interface Match {
  readonly parts: readonly Part[];
  /** From the solver's coordinates to those of the stage's root. */
  readonly frame: THREE.Matrix4;
  /** The piece that stands for each piece: itself, unless two are drawn as one. */
  readonly stands: readonly number[];
  readonly report: MatchReport;
}

const DARK = 0.045;
const material = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;

/** The colour a mesh has on screen, at one of its vertices if it has vertex colours. */
function colourOf(mesh: THREE.Mesh, instance: number, vertex: number, out: THREE.Color): THREE.Color {
  out.copy(material(mesh).color ?? out.set('#fff'));
  const c = new THREE.Color();
  if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor) {
    mesh.getColorAt(instance, c);
    out.multiply(c);
  }
  const attribute = mesh.geometry.getAttribute('color');
  if (material(mesh).vertexColors && attribute && vertex >= 0) out.multiply(c.fromBufferAttribute(attribute as THREE.BufferAttribute, vertex));
  return out;
}

const isDark = (c: THREE.Color) => Math.max(c.r, c.g, c.b) < DARK;

interface Drawn {
  readonly mesh: THREE.Mesh;
  readonly instance: number;
  /** Placement in the stage's root. */
  readonly local: THREE.Matrix4;
  /** What moves as one with it, from the outermost group in: groups, then itself. */
  readonly path: readonly string[];
}

/** Everything the camera can see under the root. */
function drawnUnder(root: THREE.Object3D, camera: THREE.Camera): Drawn[] {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const out: Drawn[] = [];
  const walk = (o: THREE.Object3D, path: readonly string[]) => {
    if (!o.visible) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.layers.test(camera.layers) && material(mesh).visible !== false) {
      const local = back.clone().multiply(mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh) {
        for (let i = 0; i < mesh.count; i++) {
          const m = new THREE.Matrix4();
          mesh.getMatrixAt(i, m);
          const unit = `${o.parent?.uuid}/${mesh.userData.unit ?? mesh.uuid}/${i}`;
          out.push({ mesh, instance: i, local: local.clone().multiply(m), path: [...path, unit] });
        }
      } else {
        out.push({ mesh, instance: -1, local, path: [...path, o.uuid] });
      }
    }
    for (const c of o.children) walk(c, o === root ? path : [...path, o.uuid]);
  };
  walk(root, []);
  return out;
}

interface Target {
  readonly drawn: Drawn;
  readonly box: THREE.Box3;
  /** Its triangles in the stage's root: nine numbers for the corners, four for a ball round them. Made when first needed. */
  triangles: { readonly corners: Float32Array; readonly balls: Float32Array } | null;
}

function trianglesOf(t: Target): NonNullable<Target['triangles']> {
  if (t.triangles) return t.triangles;
  const { index } = t.drawn.mesh.geometry;
  const position = t.drawn.mesh.geometry.getAttribute('position');
  const n = index ? index.count : position.count;
  const out = new Float32Array(3 * n);
  const m = t.drawn.local.elements;
  for (let i = 0; i < n; i++) {
    const k = index ? index.getX(i) : i;
    const x = position.getX(k);
    const y = position.getY(k);
    const z = position.getZ(k);
    out[3 * i] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[3 * i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[3 * i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  const balls = new Float32Array((4 * n) / 3);
  for (let i = 0, b = 0; i < out.length; i += 9, b += 4) {
    const x = (out[i] + out[i + 3] + out[i + 6]) / 3;
    const y = (out[i + 1] + out[i + 4] + out[i + 7]) / 3;
    const z = (out[i + 2] + out[i + 5] + out[i + 8]) / 3;
    let far = 0;
    for (let k = i; k < i + 9; k += 3) far = Math.max(far, (out[k] - x) ** 2 + (out[k + 1] - y) ** 2 + (out[k + 2] - z) ** 2);
    balls[b] = x;
    balls[b + 1] = y;
    balls[b + 2] = z;
    balls[b + 3] = Math.sqrt(far);
  }
  return (t.triangles = { corners: out, balls });
}

/** A triangle seen along a sticker's normal: corners as [across, up, height] around the sticker's place, and its first vertex. */
interface Facet {
  readonly target: Target;
  readonly c: readonly number[];
  readonly vertex: number;
}

/** The triangles near a line that face along it. */
function facetsAt(targets: readonly Target[], at: THREE.Vector3, n: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, wide: number, low: number, high: number, facing: number): Facet[] {
  const out: Facet[] = [];
  for (const target of targets) {
    // Nothing of a target is near the line if the ball round its box is not.
    const { min, max } = target.box;
    const [bx, by, bz] = [(min.x + max.x) / 2 - at.x, (min.y + max.y) / 2 - at.y, (min.z + max.z) / 2 - at.z];
    const along = bx * n.x + by * n.y + bz * n.z;
    const ball = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2 + 1.42 * wide;
    if (bx * bx + by * by + bz * bz - along * along > ball * ball) continue;
    const { corners: t, balls } = trianglesOf(target);
    for (let i = 0, j = 0; i < t.length; i += 9, j += 4) {
      const dx = balls[j] - at.x;
      const dy = balls[j + 1] - at.y;
      const dz = balls[j + 2] - at.z;
      const h = dx * n.x + dy * n.y + dz * n.z;
      const far = balls[j + 3] + 1.42 * wide;
      if (h < low - far || h > high + far || dx * dx + dy * dy + dz * dz - h * h > far * far) continue;
      const c: number[] = [];
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let k = i; k < i + 9; k += 3) {
        const [x, y, z] = [t[k] - at.x, t[k + 1] - at.y, t[k + 2] - at.z];
        const [a, b] = [x * u.x + y * u.y + z * u.z, x * v.x + y * v.y + z * v.z];
        c.push(a, b, x * n.x + y * n.y + z * n.z);
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        y0 = Math.min(y0, b);
        y1 = Math.max(y1, b);
      }
      if (x0 > wide || x1 < -wide || y0 > wide || y1 < -wide) continue;
      if (Math.max(c[2], c[5], c[8]) < low || Math.min(c[2], c[5], c[8]) > high) continue;
      const [ax, ay, az, bx, by, bz] = [c[3] - c[0], c[4] - c[1], c[5] - c[2], c[6] - c[0], c[7] - c[1], c[8] - c[2]];
      const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      if (nz < facing * Math.hypot(nx, ny, nz) || nz < 1e-14) continue;
      const { index } = target.drawn.mesh.geometry;
      out.push({ target, c, vertex: index ? index.getX(i / 3) : i / 3 });
    }
  }
  return out;
}

/** The height of a facet above a point of the plane, or null beside it. */
function heightAt({ c }: Facet, x: number, y: number): number | null {
  const d = (c[3] - c[0]) * (c[7] - c[1]) - (c[4] - c[1]) * (c[6] - c[0]);
  const a = ((x - c[0]) * (c[7] - c[1]) - (y - c[1]) * (c[6] - c[0])) / d;
  const b = ((c[3] - c[0]) * (y - c[1]) - (c[4] - c[1]) * (x - c[0])) / d;
  return a < -1e-6 || b < -1e-6 || a + b > 1 + 1e-6 ? null : c[2] + a * (c[5] - c[2]) + b * (c[8] - c[2]);
}

interface Hit {
  readonly drawn: Drawn;
  readonly colour: THREE.Color;
  readonly dark: boolean;
  /** How far from the sticker's place. */
  readonly d: number;
}

/** Where the solver's coordinates lie on the model. `round`: only the direction from the middle counts, not the depth. */
interface Fit {
  readonly frame: THREE.Matrix4;
  readonly round: boolean;
}

const key = (h: Hit) => [h.colour.r, h.colour.g, h.colour.b].map((x) => Math.round(Math.sqrt(x) * 12)).join();

/** How far around a sticker's place to look, as parts of the puzzle's size. */
const RADII = [0, 0.012, 0.03, 0.055, 0.09, 0.13, 0.17];

/** What is drawn at a sticker's place, the nearest first. */
function hitsAt(targets: readonly Target[], s: StickerSpot, { frame, round }: Fit, size: number): Hit[] {
  const at = new THREE.Vector3(s[0], s[1], s[2]).applyMatrix4(frame);
  const n = round ? at.clone().normalize() : new THREE.Vector3(s[3], s[4], s[5]).applyMatrix3(new THREE.Matrix3().getNormalMatrix(frame)).normalize();
  const reach = (round ? 1.2 : 0.12) * size;
  const u = new THREE.Vector3(Math.abs(n.x) < 0.6 ? 1 : 0, Math.abs(n.x) < 0.6 ? 0 : 1, 0).cross(n).normalize();
  const v = n.clone().cross(u);
  const low = round ? -at.length() : -reach;
  const near = round ? targets : targets.filter((t) => t.box.distanceToPoint(at) < reach);
  const around = (wide: number) => facetsAt(near, at, n, u, v, wide * size, low, reach, round ? 0.1 : 0.8);
  let facets = around(0);
  const out: Hit[] = [];
  // The middle first; a gear or a hollow sticker may have nothing there, so then a little around it.
  for (const r of RADII) {
    if (r === RADII[1]) facets = around(RADII[RADII.length - 1]);
    for (let k = 0; k < (r ? 8 : 1); k++) {
      const a = (k * Math.PI) / 4;
      const start = out.length;
      for (const f of facets) {
        const h = heightAt(f, r * size * Math.cos(a), r * size * Math.sin(a));
        if (h === null || h < low || h > reach) continue;
        const { drawn } = f.target;
        const colour = colourOf(drawn.mesh, drawn.instance, f.vertex, new THREE.Color());
        out.push({ drawn, colour, dark: isDark(colour), d: (round ? reach - h : Math.abs(h)) + 0.25 * r * size });
      }
      if (round) {
        // Only the outside of a ball: what lies behind it is some other piece.
        const first = Math.min(...out.slice(start).map((h) => h.d));
        for (let i = out.length - 1; i >= start; i--) if (out[i].d > first + 0.03 * size) out.splice(i, 1);
      }
    }
    // A sticker right here settles it. One deeper down may be seen through a hole, so look around that first.
    if (out.some((h) => !h.dark && (round || h.d < 0.02 * size + 0.25 * r * size))) break;
    if (r > 0.05 && out.some((h) => !h.dark && h.d < 0.06 * size)) break;
  }
  return out.sort((x, y) => x.d - y.d);
}

interface Seen {
  /** The sticker found at every spot, if any. */
  readonly hits: readonly (Hit | null)[];
  /** The colour every colour number is seen with most; null for the solver's names for black plastic. */
  readonly colours: ReadonlyMap<number, string | null>;
  readonly wrong: number;
}

/** Finds the coloured sticker at every spot. A colour number must be one colour on screen, and no two numbers the same one. */
function look(spots: readonly StickerSpot[], all: readonly (readonly Hit[])[]): Seen {
  const coloured = all.map((hs) => hs.filter((h) => !h.dark));
  const votes = new Map<number, Map<string, number>>();
  const none = new Map<number, number>();
  const total = new Map<number, number>();
  spots.forEach((s, i) => {
    total.set(s[6], (total.get(s[6]) ?? 0) + 1);
    if (!coloured[i].length) {
      none.set(s[6], (none.get(s[6]) ?? 0) + 1);
      return;
    }
    const m = votes.get(s[6]) ?? new Map<string, number>();
    for (const k of new Set(coloured[i].filter((h) => h.d === coloured[i][0].d).map(key))) m.set(k, (m.get(k) ?? 0) + 1);
    votes.set(s[6], m);
  });
  // The clearest first, so that a number for black plastic does not take the colour of a sticker it is seen near.
  const colours = new Map<number, string | null>();
  const taken = new Set<string>();
  const strength = (c: number) => Math.max(0, ...(votes.get(c)?.values() ?? [])) / total.get(c)!;
  for (const c of [...total.keys()].sort((x, y) => strength(y) - strength(x))) {
    const free = [...(votes.get(c) ?? [])].filter(([k]) => !taken.has(k) || total.get(c) === 1).sort((x, y) => y[1] - x[1])[0];
    const real = free && free[1] >= 0.4 * total.get(c)!;
    colours.set(c, real ? free[0] : null);
    if (real) taken.add(free[0]);
  }
  let wrong = 0;
  const hits = spots.map((s, i) => {
    const want = colours.get(s[6]);
    if (!want) return null;
    const right = coloured[i].find((h) => key(h) === want);
    if (!right && coloured[i].length) wrong++;
    return right ?? null;
  });
  return { hits, colours, wrong };
}

/** The owner of everything that never moves. */
const FRAME = -2;

/** Whether a sticker that turns with a piece looks the same wherever the piece goes. */
function staysPut(ladder: Ladder, piece: number, s: StickerSpot): boolean {
  const at = new THREE.Vector3(s[0], s[1], s[2]);
  const used = new Set(ladder.rungs.flatMap((r) => [r.before[piece], r.example.at[piece]]));
  return [...used].every((m) => {
    const [x, y, z, w, a, b, c] = ladder.motions[m];
    return at.clone().applyQuaternion(new THREE.Quaternion(x, y, z, w)).add(new THREE.Vector3(a, b, c)).distanceTo(at) < 0.05;
  });
}

/**
 * Finds the solver's pieces in the model on the stage, which must be solved. The two share nothing but space: every sticker of
 * the solver has a place, so what is drawn there belongs to that sticker's piece, and what is grouped with it moves along.
 */
export function matchPieces(ladder: Ladder, root: THREE.Object3D, camera: THREE.Camera): Match {
  const drawn = drawnUnder(root, camera);
  const targets: Target[] = [];
  const whole = new THREE.Box3();
  for (const d of drawn) {
    if (!d.mesh.geometry.boundingBox) d.mesh.geometry.computeBoundingBox();
    const box = d.mesh.geometry.boundingBox!.clone().applyMatrix4(d.local);
    whole.union(box);
    targets.push({ drawn: d, box: box.expandByScalar(1e-3), triangles: null });
  }
  const spots = [...ladder.stickers.flat(), ...ladder.fixed];
  const owner = ladder.stickers.flatMap((s, p) => s.map(() => p));
  const size = whole.getSize(new THREE.Vector3()).length() / Math.sqrt(3);

  // The solver's coordinates are the model's but for a scale, or a scale and a shift per axis for the cuboids.
  const fits: Fit[] = [];
  const add = (frame: THREE.Matrix4, round = false) => {
    if (!fits.some((f) => f.round === round && f.frame.elements.every((x, i) => Math.abs(x - frame.elements[i]) < 1e-3))) fits.push({ frame, round });
  };
  const groups = new Set<THREE.Object3D>();
  for (const d of drawn) for (let o = d.mesh.parent; o && o !== root.parent; o = o.parent) if (o.children.length > 3 || o === root) groups.add(o);
  for (const g of groups) {
    if (fits.length > 5) break;
    const s = new THREE.Vector3().setFromMatrixScale(root.matrixWorld.clone().invert().multiply(g.matrixWorld));
    add(new THREE.Matrix4().makeScale(s.x, s.y, s.z));
  }
  const even = stickerExtent(targets) / Math.max(...spots.map((s) => s[0] * s[3] + s[1] * s[4] + s[2] * s[5]));
  add(new THREE.Matrix4().makeScale(even, even, even));
  const side = (axis: 0 | 1 | 2, sign: number) => {
    const at = spots.filter((s) => s[3 + axis] * sign > 0.999).map((s) => s[axis] * sign);
    return at.length ? Math.max(...at) * sign : NaN;
  };
  const low = ([0, 1, 2] as const).map((a) => side(a, -1));
  const high = ([0, 1, 2] as const).map((a) => side(a, 1));
  let sized: THREE.Matrix4 | null = null;
  if (![...low, ...high].some(Number.isNaN)) {
    const min = whole.min.toArray();
    const max = whole.max.toArray();
    const k = min.map((_, a) => (max[a] - min[a]) / (high[a] - low[a]));
    sized = new THREE.Matrix4().makeScale(k[0], k[1], k[2]).setPosition(min[0] - low[0] * k[0], min[1] - low[1] * k[1], min[2] - low[2] * k[2]);
    add(sized);
  }
  for (const f of fits.slice(0, 1)) add(f.frame, true);
  // A cube is as wide as its solver's cube, so the last scale is the right one. Another can look right: next to a sticker of a big
  // cube there is one of the same colour.
  if (ladder.series?.shape === 'cube' && sized) fits.sort((a, b) => Number(b.frame === sized) - Number(a.frame === sized));

  const tries: string[] = [];
  const sample = spots.filter((_, i) => i % Math.ceil(spots.length / 90) === 0);
  let fit = fits[0];
  let top = -Infinity;
  for (const f of fits) {
    const found = sample.map((s) => hitsAt(targets, s, f, size));
    const { hits, wrong, colours } = look(sample, found);
    const score = hits.filter(Boolean).length - 2 * wrong;
    tries.push(`${f.round ? 'round ' : ''}${f.frame.elements[0].toFixed(3)}:${score}/${sample.length}`);
    if (score > top) [fit, top] = [f, score];
    // Good enough when the only stickers not found are the solver's names for black plastic, and there is black plastic there.
    if (!wrong && score > 0.75 * sample.length && sample.every((s, i) => hits[i] || (!colours.get(s[6]) && found[i].length))) break;
  }
  const named = byName(ladder, targets);
  const all = spots.map((s, i) => named?.[i] ?? hitsAt(targets, s, fit, size));
  const { hits, colours, wrong } = look(spots, all);

  // Pieces drawn by one mesh are one piece on screen: the first of them stands for all.
  const stands = ladder.stickers.map((_, p) => p);
  const find = (p: number): number => (stands[p] === p ? p : (stands[p] = find(stands[p])));
  const onMesh = new Map<Drawn, number>();
  const torn: [number, number][] = [];
  hits.forEach((h, i) => {
    if (!h || i >= owner.length) return;
    const p = find(owner[i]);
    const q = onMesh.get(h.drawn);
    if (q === undefined) onMesh.set(h.drawn, p);
    else if (find(q) !== p) {
      if (ladder.rungs.some((r) => r.before[p] !== r.before[find(q)])) torn.push([find(q), p]);
      stands[Math.max(p, find(q))] = Math.min(p, find(q));
    }
  });
  // What moves as one: the outermost group that holds stickers of one piece only.
  const inside = new Map<string, Set<number>>();
  const hold = (path: readonly string[], p: number) => {
    for (const g of path) inside.set(g, (inside.get(g) ?? new Set()).add(p));
  };
  hits.forEach((h, i) => h && i < owner.length && hold(h.drawn.path, find(owner[i])));
  // A sticker that never moves is on the frame, or it is on the axis of a piece that only turns on the spot.
  hits.forEach((h, i) => {
    if (!h || i < owner.length) return;
    const piece = h.drawn.path.map((g) => inside.get(g)).find((s) => s?.size === 1);
    const p = piece ? [...piece][0] : FRAME;
    hold(h.drawn.path, p !== FRAME && staysPut(ladder, p, spots[i]) ? p : FRAME);
  });
  const unitOf = (d: Drawn) => d.path.find((g) => inside.get(g)?.size === 1);

  // Pieces that are black all over get what no sticker has claimed.
  const has = new Set(drawn.map((d) => unitOf(d)).flatMap((g) => (g ? [...inside.get(g)!] : [])));
  const claims: [number, Hit][] = [];
  owner.forEach((p, i) => {
    if (has.has(find(p))) return;
    const h = all[i].find((x) => !unitOf(x.drawn));
    if (h) claims.push([find(p), h]);
  });
  claims.sort((x, y) => x[1].d - y[1].d);
  const claimed = new Set<Drawn>();
  for (const [p, h] of claims) {
    if (claimed.has(h.drawn)) continue;
    claimed.add(h.drawn);
    hold(h.drawn.path, p);
  }

  const parts = drawn.map((d): Part => {
    const unit = unitOf(d);
    return { mesh: d.mesh, instance: d.instance, matrix: d.local, piece: unit ? Math.max(-1, [...inside.get(unit)!][0]) : -1 };
  });
  const seen = new Set(parts.map((p) => p.piece));
  const without = ladder.stickers.flatMap((_, p) => (seen.has(find(p)) ? [] : [p]));
  const black = (p: number) => ladder.stickers[p].every((s) => !colours.get(s[6]));
  const lost = spots.filter((s, i) => !hits[i] && colours.get(s[6]));
  const report: MatchReport = {
    stickers: spots.length,
    lost,
    wrongColour: wrong,
    black: [...colours].filter(([, c]) => !c).map(([c]) => c),
    empty: [...colours].filter(([c, seen]) => !seen && spots.every((s, i) => s[6] !== c || !all[i].length) && spots.some((s, i) => s[6] === c && !without.includes(owner[i]))).map(([c]) => c),
    missing: without.filter((p) => !black(p)),
    hidden: without.filter(black),
    torn,
    loose: drawn.flatMap((d) => (unitOf(d) ? [] : [d.mesh.name || d.mesh.parent?.name || 'unnamed'])),
    fit: `${fit.round ? 'round ' : ''}${[0, 5, 10, 12, 13, 14].map((i) => Number(fit.frame.elements[i].toFixed(3))).join(' ')}`,
    tries,
  };
  return { parts, frame: fit.frame, stands: stands.map((_, p) => find(p)), report };
}

/**
 * The Gear Ball, Egg and Mastermorphix are cubes to the solver, whatever their outside looks like, so their stickers are not where
 * it has them. The app names their parts by place, which says the same: "piece-0-corner-UFR", "piece-14-edge-UF", "cog-0-UF".
 */
function byName(ladder: Ladder, targets: readonly Target[]): (readonly Hit[] | undefined)[] | null {
  if (!['gear-ball', 'gear-egg', 'gear-mastermorphix'].includes(ladder.puzzle)) return null;
  const groups = new Map<string, Hit[]>();
  for (const t of targets) {
    const m = /^(?:piece-\d+-(corner|edge|centre)|(cog)-\d+)-([UDFBLR]+)$/.exec(t.drawn.mesh.parent?.name ?? '');
    if (!m) continue;
    const id = `${m[1] ?? m[2]} ${[...m[3]].sort().join('')}`;
    const colour = colourOf(t.drawn.mesh, t.drawn.instance, 0, new THREE.Color());
    groups.set(id, [...(groups.get(id) ?? []), { drawn: t.drawn, colour, dark: isDark(colour), d: 0 }]);
  }
  const place = (s: readonly number[]) => ['LR', 'DU', 'BF'].map((ab, a) => (Math.abs(s[a]) < 0.1 ? '' : ab[s[a] > 0 ? 1 : 0])).join('');
  return [...ladder.stickers, ...ladder.fixed.map((s) => [s])].flatMap((stickers) => {
    const middle = [0, 1, 2].map((a) => stickers.reduce((n, s) => n + s[a], 0) / stickers.length);
    const whole = place(middle);
    return stickers.map((s) => {
      // Two centres of the Gear Ball are one piece; its two halves are found one by one.
      const at = [...(whole || place(s))].sort().join('');
      const kind = at.length === 3 ? 'corner' : at.length === 1 ? 'centre' : Math.min(...s.slice(0, 3).map(Math.abs).filter((x) => x > 0.1)) > 0.6 ? 'cog' : 'edge';
      return groups.get(`${kind} ${at}`);
    });
  });
}

/** The farthest a flat sticker lies out along its own normal. */
function stickerExtent(targets: readonly Target[]): number {
  let far = 0;
  const a = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const t of targets) {
    const position = t.drawn.mesh.geometry.getAttribute('position');
    const normal = t.drawn.mesh.geometry.getAttribute('normal');
    if (!position || !normal) continue;
    const step = Math.max(1, Math.floor(position.count / 12));
    for (let i = 0; i < position.count; i += step) {
      a.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(t.drawn.local);
      n.fromBufferAttribute(normal as THREE.BufferAttribute, i).transformDirection(t.drawn.local);
      far = Math.max(far, a.dot(n));
    }
  }
  return far;
}
