import * as THREE from 'three';
import type { Stage } from '../render/scene';
import type { Ladder } from './data';
import type { Match, Part } from './match';
import { PIECE_TYPES } from './text';

/**
 * How a piece is drawn: `now` this rung solves it, `done` an earlier rung has, `moved` a later rung will but this one disturbs
 * it, `idle` a later rung will and this one leaves it alone, `plain` its own colours.
 */
export type Look = 'now' | 'done' | 'moved' | 'idle' | 'plain';

/** Before the rung, after it, one of its moves played on the solved puzzle, or the solved puzzle with every type of piece in a
 * colour of its own (cubes and minxes). */
export type Moment = 'before' | 'after' | 'example' | 'types';

/** Sticker and plastic of the pieces that are not in colour. The legend in rungs.css uses the same values. */
const GREY: Readonly<Record<'moved' | 'idle', readonly [string, string]>> = {
  moved: ['#7f8b9c', '#3c4552'],
  idle: ['#c9d0da', '#98a3b2'],
};
const NOW_BODY = '#6db3ff';
const TRAVEL_MS = 900;
const TURN_MS = 700;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const dark = (c: THREE.Color) => Math.max(c.r, c.g, c.b) < 0.045;

/** A solved piece's colour: paler and greyer, so that it reads as settled. */
function settle(c: THREE.Color): THREE.Color {
  if (dark(c)) return c;
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return c.lerp(new THREE.Color(l, l, l), 0.5).multiplyScalar(0.62);
}

interface Drawn {
  readonly part: Part;
  readonly own: THREE.Color;
  readonly mesh: THREE.Mesh;
  /** Vertex colours that are the sticker colours themselves, not just shading: [as they are, settled]. */
  readonly tints: readonly [THREE.BufferAttribute, THREE.BufferAttribute] | null;
}

/** Draws the puzzle's own pieces wherever a rung has them. The app's puzzle stays as it is, hidden. */
export class RungView {
  private readonly board = new THREE.Group();
  private readonly groups: THREE.Group[];
  private readonly drawn: Drawn[] = [];
  private readonly motions: readonly { q: THREE.Quaternion; t: THREE.Vector3 }[];
  private readonly q: THREE.Quaternion[];
  private readonly t: THREE.Vector3[];
  private from: { q: THREE.Quaternion; t: THREE.Vector3 }[] = [];
  private to: readonly number[];
  private travel: { start: number; ms: number } | null = null;
  private turn: { a: THREE.Quaternion; b: THREE.Quaternion; start: number } | null = null;
  private readonly rungOf: number[];
  private readonly corner: THREE.Quaternion;
  private readonly origin = new THREE.Vector3();
  private readonly middle: readonly THREE.Vector3[];

  constructor(private readonly stage: Stage, private readonly ladder: Ladder, private readonly match: Match) {
    const n = ladder.kindOf.length;
    this.motions = ladder.motions.map((m) => ({ q: new THREE.Quaternion(m[0], m[1], m[2], m[3]).normalize(), t: new THREE.Vector3(m[4], m[5], m[6]) }));
    this.q = Array.from({ length: n }, () => new THREE.Quaternion());
    this.t = Array.from({ length: n }, () => new THREE.Vector3());
    this.to = new Array<number>(n).fill(0);
    this.rungOf = new Array<number>(n).fill(-1);
    ladder.rungs.forEach((r, i) => r.pieces.forEach((p) => (this.rungOf[p] = i)));
    this.corner = stage.root.quaternion.clone();

    // Every piece turns about the solver's origin and is then shifted, so that its middle ends up where the solver has it.
    // The shift is none where the solver's coordinates are the model's but for one scale.
    this.origin.setFromMatrixPosition(match.frame);
    this.middle = ladder.stickers.map((s) => {
      const c = new THREE.Vector3();
      s.forEach((x) => c.add(new THREE.Vector3(x[0], x[1], x[2])));
      return c.divideScalar(Math.max(1, s.length));
    });
    this.groups = Array.from({ length: n + 1 }, () => {
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      this.board.add(g);
      return g;
    });
    const copies = new Map<THREE.Mesh, THREE.InstancedMesh>();
    for (const part of match.parts) this.drawn.push(this.copy(part, copies));
    this.hideApp();
    stage.root.add(this.board);
  }

  private copy(part: Part, copies: Map<THREE.Mesh, THREE.InstancedMesh>): Drawn {
    const source = part.mesh;
    const material = ((Array.isArray(source.material) ? source.material[0] : source.material) as THREE.MeshPhysicalMaterial).clone();
    material.emissive?.set('#000');
    const own = material.color.clone();
    if (source instanceof THREE.InstancedMesh) {
      if (source.instanceColor) source.getColorAt(part.instance, own);
      let mesh = copies.get(source);
      if (!mesh) {
        mesh = new THREE.InstancedMesh(source.geometry, material, source.count);
        mesh.frustumCulled = false;
        copies.set(source, mesh);
        this.board.add(mesh);
      }
      return { part, own, mesh, tints: null };
    }
    let geometry = source.geometry;
    let tints: Drawn['tints'] = null;
    const colours = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (material.vertexColors && colours && Math.min(own.r, own.g, own.b) > 0.95) {
      const settled = colours.clone();
      const c = new THREE.Color();
      for (let i = 0; i < settled.count; i++) {
        settle(c.fromBufferAttribute(settled, i));
        settled.setXYZ(i, c.r, c.g, c.b);
      }
      geometry = geometry.clone();
      tints = [colours, settled];
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(part.matrix);
    this.groups[part.piece < 0 ? this.groups.length - 1 : part.piece].add(mesh);
    return { part, own, mesh, tints };
  }

  private hideApp(): void {
    for (const c of this.stage.root.children) if (c !== this.board) c.visible = false;
  }

  /** Shows one moment of a rung, or the solved puzzle in its own colours for null. */
  show(rung: number | null, moment: Moment = 'after', animate = true): void {
    const { rungs } = this.ladder;
    const home = this.to.map(() => 0);
    if (moment === 'types') {
      const colours = this.ladder.kindOf.map((k) => PIECE_TYPES[this.ladder.kinds[k].name]?.colour);
      this.paint(() => 'plain', (p) => (p < 0 ? GREY.idle[0] : colours[p]));
      this.go(home, animate);
      return;
    }
    const at = rung === null ? home : moment === 'example' ? rungs[rung].example.at : moment === 'before' ? rungs[rung].before : (rungs[rung + 1]?.before ?? home);
    const touched = new Set(rung === null ? [] : rungs[rung].touched);
    this.paint((p) => {
      if (rung === null) return 'plain';
      const r = p < 0 ? -1 : this.rungOf[p];
      if (r === rung) return moment === 'example' && !at[p] ? 'plain' : 'now';
      if (r < rung) return 'done';
      return (moment === 'example' ? at[p] !== 0 : touched.has(p)) ? 'moved' : 'idle';
    });
    this.go(at, animate);
  }

  /** The turn about the origin and the shift after it that a motion is for one piece, in the stage's root. */
  private target(p: number, motion: number): { q: THREE.Quaternion; t: THREE.Vector3 } {
    const { q, t } = this.motions[motion];
    const home = this.middle[p].clone().applyMatrix4(this.match.frame).sub(this.origin);
    const now = this.middle[p].clone().applyQuaternion(q).add(t).applyMatrix4(this.match.frame).sub(this.origin);
    return { q, t: now.sub(home.applyQuaternion(q)) };
  }

  private go(at: readonly number[], animate: boolean): void {
    this.from = this.q.map((q, p) => ({ q: q.clone(), t: this.t[p].clone() }));
    this.to = at;
    this.travel = { start: performance.now(), ms: animate ? TRAVEL_MS : 0 };
    if (!animate) this.update(performance.now());
  }

  get moving(): boolean {
    return this.travel !== null || this.turn !== null;
  }

  /** `flat`: one colour for the stickers of a piece, whatever its look. */
  private paint(lookOf: (piece: number) => Look, flat?: (piece: number) => string | undefined): void {
    const c = new THREE.Color();
    for (const d of this.drawn) {
      const look = lookOf(d.part.piece);
      const body = !d.tints && dark(d.own);
      const material = d.mesh.material as THREE.MeshPhysicalMaterial;
      const one = flat?.(d.part.piece);
      const grey = one ? ([one, '#17181b'] as const) : look === 'moved' || look === 'idle' ? GREY[look] : null;
      if (d.tints) {
        d.mesh.geometry.setAttribute('color', d.tints[look === 'done' ? 1 : 0]);
        if (material.vertexColors === !!grey) {
          material.vertexColors = !grey;
          material.needsUpdate = true;
        }
      }
      if (grey) c.set(grey[body ? 1 : 0]);
      else if (look === 'now' && body) c.set(NOW_BODY);
      else if (look === 'done' && !d.tints) settle(c.copy(d.own));
      else c.copy(d.own);
      if (d.mesh instanceof THREE.InstancedMesh) {
        material.color.set('#fff');
        d.mesh.setColorAt(d.part.instance, c);
        d.mesh.instanceColor!.needsUpdate = true;
      } else {
        material.color.copy(c);
      }
    }
  }

  /** Moves the pieces and the camera on. Call once a frame. */
  update(now: number): void {
    this.hideApp();
    if (this.turn) {
      const t = Math.min(1, (now - this.turn.start) / TURN_MS);
      this.stage.root.quaternion.slerpQuaternions(this.turn.a, this.turn.b, ease(Math.max(0, t)));
      if (t >= 1) this.turn = null;
    }
    if (!this.travel) return;
    const t = this.travel.ms ? Math.max(0, Math.min(1, (now - this.travel.start) / this.travel.ms)) : 1;
    const e = ease(t);
    const one = new THREE.Vector3(1, 1, 1);
    for (let p = 0; p < this.q.length; p++) {
      const target = this.target(p, this.to[p]);
      this.q[p].slerpQuaternions(this.from[p].q, target.q, e);
      this.t[p].lerpVectors(this.from[p].t, target.t, e);
      const shift = this.origin.clone().applyQuaternion(this.q[p]).negate().add(this.origin).add(this.t[p]);
      this.groups[p].matrix.compose(shift, this.q[p], one);
      this.groups[p].matrixWorldNeedsUpdate = true;
    }
    const m = new THREE.Matrix4();
    for (const d of this.drawn) {
      if (!(d.mesh instanceof THREE.InstancedMesh)) continue;
      m.copy(d.part.matrix);
      if (d.part.piece >= 0) m.premultiply(this.groups[d.part.piece].matrix);
      d.mesh.setMatrixAt(d.part.instance, m);
      d.mesh.instanceMatrix.needsUpdate = true;
    }
    if (t >= 1) this.travel = null;
  }

  /** How squarely a rung's solved pieces face the viewer, 0 to 1, if the puzzle were turned by `q`. */
  private facing(rung: number, q: THREE.Quaternion): number {
    const n = new THREE.Vector3();
    let sum = 0;
    for (const p of this.ladder.rungs[rung].pieces) {
      let most = 0;
      for (const s of this.ladder.stickers[p]) most = Math.max(most, n.set(s[3], s[4], s[5]).applyQuaternion(q).z);
      sum += most > 0.25 ? 1 : 0;
    }
    return sum / this.ladder.rungs[rung].pieces.length;
  }

  /** The view that shows most of a rung's pieces; the present one if it is nearly as good. */
  private bestTurn(rung: number, now: THREE.Quaternion): THREE.Quaternion {
    let best = now;
    let most = this.facing(rung, now) * 1.35 + 0.05;
    for (const axis of [null, [1, 0, 0], [0, 1, 0], [0, 0, 1]] as const) {
      const q = this.corner.clone();
      if (axis) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis), Math.PI));
      const f = this.facing(rung, q);
      if (f > most) [best, most] = [q, f];
    }
    return best;
  }

  /** Turns the puzzle round if most of a rung's pieces are on its far side. */
  face(rung: number, animate = true): void {
    const b = this.bestTurn(rung, this.stage.root.quaternion.clone());
    this.stage.stopMotion();
    if (animate) this.turn = { a: this.stage.root.quaternion.clone(), b, start: performance.now() };
    else this.stage.root.quaternion.copy(b);
  }

  /** The viewer took hold of the puzzle. */
  release(): void {
    this.turn = null;
  }

  /** A small picture of the puzzle as it is after a rung. What is on screen is put back before the next frame. */
  thumbnail(rung: number, size: number, restore: () => void): HTMLCanvasElement {
    const { renderer, scene, camera, root } = this.stage;
    const kept = { q: this.q.map((q) => q.clone()), t: this.t.map((t) => t.clone()), to: this.to, travel: this.travel, from: this.from };
    const turned = root.quaternion.clone();
    const [aspect, fov, z] = [camera.aspect, camera.fov, camera.position.z];
    const ratio = renderer.getPixelRatio();
    const full = renderer.getSize(new THREE.Vector2());
    this.show(rung, 'after', false);
    root.quaternion.copy(this.bestTurn(rung, this.corner));
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    Object.assign(camera, { aspect: 1, fov: 27 });
    camera.position.z = 9.4;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const out = document.createElement('canvas');
    out.width = out.height = size;
    out.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
    Object.assign(camera, { aspect, fov });
    camera.position.z = z;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(full.x, full.y, false);
    root.quaternion.copy(turned);
    restore(); // repaints; the pieces then go back to where they were
    kept.q.forEach((q, p) => this.q[p].copy(q));
    kept.t.forEach((t, p) => this.t[p].copy(t));
    this.from = kept.travel ? kept.from : kept.q.map((q, p) => ({ q, t: kept.t[p] }));
    this.to = kept.to;
    this.travel = kept.travel ?? { start: 0, ms: 0 };
    this.update(performance.now());
    renderer.render(scene, camera);
    return out;
  }

  /** For checks. */
  get report() {
    return this.match.report;
  }
}
