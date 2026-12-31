import * as THREE from 'three';
import type { Stage } from './scene';

/**
 * Shows which part of the puzzle a control turns, whatever the puzzle.
 *
 * Every engine already lights up the pieces under a hovered control, in one of two ways: the materials of a piece get
 * an emissive colour, or, where all pieces share one instanced mesh, the piece's copy gets another colour. Both can be
 * read off the scene, so nothing here knows about any one puzzle. The lit pieces keep their own colours and the rest of
 * the puzzle pales; nothing is painted over it. In the small pictures the puzzle is turned until the part can be seen, and
 * the puzzle on the stage leans round for a part at the back.
 */

/** The line that a part turns about, in the frame of the puzzle. */
export interface Axis {
  readonly direction: THREE.Vector3;
  readonly through: THREE.Vector3;
}

export interface Lit {
  readonly meshes: readonly THREE.Mesh[];
  /** Of instanced meshes: the copies that are lit. */
  readonly copies: ReadonlyMap<THREE.InstancedMesh, ReadonlySet<number>>;
}

/** Three.js layer that the lit pieces are put on while they are drawn by themselves. */
const LIT_LAYER = 7;
/** How far the rest of the puzzle fades towards the background. */
const FADE = 0.62;
/** How far a part has to face the viewer in its picture: the cosine of the angle. */
const FACING = 0.45;
/** On the stage a part that faces the viewer less than this counts as hidden. */
const HIDDEN = 0.3;
/** Emissive light below this counts as none. */
const DARK = 1e-4;
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

type Glowing = THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number };
const materialsOf = (m: THREE.Mesh): Glowing[] => (Array.isArray(m.material) ? m.material : [m.material]);
const glow = (m: Glowing) => (m.emissive ? Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * (m.emissiveIntensity ?? 1) : 0);
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;
const isCopies = (o: THREE.Object3D): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh === true;

export class Spotlight {
  /** The colours of the copies of every instanced mesh while nothing is lit. */
  private readonly plain = new Map<THREE.InstancedMesh, Float32Array>();
  /** The puzzle as it stands when the page opens: every picture is taken from there. */
  private readonly view: THREE.Quaternion;
  private readonly eye = new THREE.PerspectiveCamera(16, 1, 0.1, 200);
  private readonly fade = new Fade();
  private readonly dot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ depthTest: false, toneMapped: false }));
  private readonly lights: THREE.Object3D[] = [];
  private size: THREE.Sphere | null = null;
  private extent: THREE.Box3 | null = null;

  constructor(private readonly stage: Stage) {
    this.view = stage.root.quaternion.clone();
    stage.scene.traverse((o) => {
      if ((o as THREE.Light).isLight) this.lights.push(o);
    });
  }

  /** How many meshes the puzzle has by now: 0 while its pieces are still being built. */
  meshCount(): number {
    let n = 0;
    this.stage.root.traverse((o) => {
      if (isMesh(o)) n++;
    });
    return n;
  }

  /** To be called while nothing is lit: remembers what that looks like. */
  rest(): void {
    this.plain.clear();
    this.size = null;
    this.extent = null;
    this.stage.root.traverse((o) => {
      if (isCopies(o) && o.instanceColor) this.plain.set(o, new Float32Array(o.instanceColor.array));
    });
  }

  /** The pieces that are lit now, or null when there are none. */
  lit(): Lit | null {
    const meshes: THREE.Mesh[] = [];
    const copies = new Map<THREE.InstancedMesh, ReadonlySet<number>>();
    this.stage.root.traverseVisible((o) => {
      if (!isMesh(o)) return;
      if (isCopies(o) && o.instanceColor) {
        const was = this.plain.get(o);
        if (!was) return;
        const now = o.instanceColor.array;
        const on = new Set<number>();
        for (let i = 0; i < 3 * o.count; i++) if (Math.abs(now[i] - was[i]) > 1e-3) on.add(Math.floor(i / 3));
        if (on.size) copies.set(o, on);
      } else if (materialsOf(o).some((m) => glow(m) > DARK)) meshes.push(o);
    });
    return meshes.length || copies.size ? { meshes, copies } : null;
  }

  /** Runs `draw` with every light on the pieces out, and puts them back. */
  unlit(draw: () => void): void {
    const put: (() => void)[] = [];
    const seen = new Set<Glowing>();
    this.stage.root.traverseVisible((o) => {
      if (!isMesh(o)) return;
      for (const m of materialsOf(o)) {
        if (seen.has(m) || glow(m) <= DARK) continue;
        seen.add(m);
        const was = m.emissiveIntensity!;
        m.emissiveIntensity = 0;
        put.push(() => (m.emissiveIntensity = was));
      }
      const plain = isCopies(o) ? this.plain.get(o) : undefined;
      if (!plain) return;
      const colours = (o as THREE.InstancedMesh).instanceColor!;
      if (colours.array.every((c, i) => c === plain[i])) return;
      const was = new Float32Array(colours.array);
      colours.array.set(plain);
      colours.needsUpdate = true;
      put.push(() => {
        colours.array.set(was);
        colours.needsUpdate = true;
      });
    });
    draw();
    for (const back of put) back();
  }

  /**
   * Takes a picture of the puzzle with the lit pieces standing out. It is drawn in a corner of the stage's own canvas,
   * so the stage has to be drawn again in the same frame. A part that has no pieces to light up, since it cannot turn
   * now, is marked with a dot where its name is, or else in the direction `towards`.
   */
  picture(lit: Lit | null, out: HTMLCanvasElement, towards?: readonly [number, number, number]): void {
    const { renderer, root } = this.stage;
    const source = renderer.domElement;
    const side = Math.min(2 * out.width, source.width, source.height);
    if (side < 8) return;
    const turned = root.quaternion.clone();
    // A flat puzzle shows all its discs as it stands.
    const part = lit ? (this.flat(lit) ? null : this.outwards(lit)) : towards && new THREE.Vector3(...towards).normalize();
    root.quaternion.copy(part ? this.facing(part, this.view) : this.view);
    root.updateMatrixWorld(true);
    this.aim();
    const ratio = renderer.getPixelRatio();
    const box = renderer.getViewport(new THREE.Vector4());
    renderer.setViewport(0, 0, side / ratio, side / ratio);
    renderer.setScissor(0, 0, side / ratio, side / ratio);
    renderer.setScissorTest(true);
    this.unlit(() => this.compose(this.eye, lit ?? { meshes: [], copies: new Map() }));
    const spot = lit ? null : (this.named() ?? (towards && new THREE.Vector3(...towards).multiplyScalar(0.62 * this.ball().radius)));
    if (spot) {
      this.dot.scale.setScalar(0.13 * this.ball().radius);
      this.dot.position.copy(spot.clampLength(0, 0.8 * this.ball().radius)).applyMatrix4(root.matrixWorld);
      renderer.autoClear = false;
      renderer.render(this.dot, this.eye);
      renderer.autoClear = true;
    }
    renderer.setScissorTest(false);
    renderer.setViewport(box);
    const g = out.getContext('2d')!;
    g.clearRect(0, 0, out.width, out.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(source, 0, source.height - side, side, side, 0, 0, out.width, out.height);
    root.quaternion.copy(turned);
    root.updateMatrixWorld(true);
  }

  /**
   * Draws the stage with the lit pieces standing out, turned by `angle` about their axis: a small part of the turn, to
   * show which way it goes.
   */
  show(lit: Lit, axis: Axis | null, angle: number): void {
    const { camera, root } = this.stage;
    if (!axis) return this.compose(camera, lit);
    root.updateWorldMatrix(true, false);
    const turn = root.matrixWorld.clone()
      .multiply(new THREE.Matrix4().makeTranslation(axis.through))
      .multiply(new THREE.Matrix4().makeRotationAxis(axis.direction, angle))
      .multiply(new THREE.Matrix4().makeTranslation(axis.through.clone().negate()))
      .multiply(root.matrixWorld.clone().invert());
    this.compose(camera, lit, turn);
  }

  /**
   * The axis that the lit pieces turn about, in the frame of the puzzle: where their name floats, or the middle of
   * the pieces. `towards`: that axis, where it is known, and `centre` a point of it. Null for a slice through the middle of a
   * puzzle without names.
   */
  axis(lit: Lit, towards?: readonly [number, number, number], centre?: readonly [number, number, number]): Axis | null {
    const flat = this.flat(lit);
    const direction = this.outwards(lit, towards);
    if (flat && (!towards || Math.abs(flat.direction.dot(direction!)) > 0.99)) return towards ? { direction: direction!, through: centre ? new THREE.Vector3(...centre) : flat.through } : flat;
    return direction && { direction, through: new THREE.Vector3(...(centre ?? [0, 0, 0])) };
  }

  /** The discs of a flat puzzle turn in its plane, each about its own middle, wherever their names are. */
  private flat(lit: Lit): Axis | null {
    const thin = (box: THREE.Box3): number => {
      const size = box.getSize(new THREE.Vector3()).toArray();
      const least = size.indexOf(Math.min(...size));
      return size[least] < 0.4 * Math.max(...size) ? least : -1;
    };
    const all = thin(this.box());
    const own = new THREE.Box3();
    this.eachBox(lit, (box) => own.union(box));
    if (all < 0 || thin(own) !== all) return null;
    const direction = new THREE.Vector3().setComponent(all, 1);
    return { direction, through: own.getCenter(new THREE.Vector3()).setComponent(all, 0) };
  }

  /**
   * Which way a part faces, in the frame of the puzzle. Null where that says nothing about being hidden: for a slice
   * through the middle, which shows on every side, and for the discs of a flat puzzle.
   */
  faces(lit: Lit, towards?: readonly [number, number, number]): THREE.Vector3 | null {
    const direction = this.flat(lit) ? null : this.outwards(lit, towards);
    return direction && this.middle(lit).dot(direction) > 0.08 * this.ball().radius ? direction : null;
  }

  /** The rotation on the screen, from how the user holds the puzzle, that brings a hidden part into sight. */
  leanTo(direction: THREE.Vector3): THREE.Quaternion {
    const { root, lean } = this.stage;
    // Of length 1 exactly: the lean follows what comes out of this, so an error would grow from frame to frame.
    const held = lean.clone().invert().multiply(root.quaternion).normalize();
    if (direction.clone().applyQuaternion(held).z >= HIDDEN) return new THREE.Quaternion();
    return this.facing(direction, held).multiply(held.invert());
  }

  private outwards(lit: Lit, towards?: readonly [number, number, number]): THREE.Vector3 | null {
    if (towards) return new THREE.Vector3(...towards).normalize();
    const named = this.named();
    if (named && named.length() > 0.05) return named.normalize();
    const middle = this.middle(lit);
    return middle.length() > 0.12 * this.ball().radius ? middle.normalize() : null;
  }

  private middle(lit: Lit): THREE.Vector3 {
    const middle = new THREE.Vector3();
    let n = 0;
    this.eachBox(lit, (box) => {
      middle.add(box.getCenter(new THREE.Vector3()));
      n++;
    });
    return middle.divideScalar(Math.max(1, n));
  }

  /** Where the name of the hovered part floats, in the frame of the puzzle. */
  private named(): THREE.Vector3 | null {
    const { root } = this.stage;
    let at: THREE.Vector3 | null = null;
    root.traverse((o) => {
      const el = (o as unknown as { isCSS2DObject?: boolean; element?: HTMLElement }).isCSS2DObject ? (o as unknown as { element: HTMLElement }).element : null;
      if (!at && el?.classList.contains('is-active')) at = root.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    });
    return at;
  }

  /**
   * How to hold the puzzle to see a part, starting from `view`: turned about its upright axis and tipped no more than
   * that takes, so that it never stands crooked.
   */
  private facing(part: THREE.Vector3, view: THREE.Quaternion): THREE.Quaternion {
    let best = view;
    let least = Infinity;
    const [up, across] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)];
    for (let round = -180; round < 180; round += 15) {
      for (let tip = -90; tip <= 90; tip += 15) {
        const effort = Math.abs(round) + 1.3 * Math.abs(tip);
        if (effort >= least) continue;
        const held = new THREE.Quaternion().setFromAxisAngle(across, -THREE.MathUtils.degToRad(tip))
          .multiply(view)
          .multiply(new THREE.Quaternion().setFromAxisAngle(up, THREE.MathUtils.degToRad(round)));
        if (part.clone().applyQuaternion(held).z < FACING) continue;
        best = held;
        least = effort;
      }
    }
    return best;
  }

  private ball(): THREE.Sphere {
    return (this.size ??= this.box().isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 1.6) : this.box().getBoundingSphere(new THREE.Sphere()));
  }

  private box(): THREE.Box3 {
    if (this.extent) return this.extent;
    const { root } = this.stage;
    const box = new THREE.Box3();
    const back = root.matrixWorld.clone().invert();
    root.traverseVisible((o) => {
      if (!isMesh(o)) return;
      if (isCopies(o)) o.computeBoundingBox();
      else if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const own = (isCopies(o) ? o.boundingBox : o.geometry.boundingBox)!;
      if (!own.isEmpty()) box.union(own.clone().applyMatrix4(o.matrixWorld).applyMatrix4(back));
    });
    if (!box.isEmpty()) this.extent = box;
    return box;
  }

  /** Points the camera of the pictures so that the puzzle just fills them. */
  private aim(): void {
    const { root } = this.stage;
    const { center } = this.ball();
    const at = center.clone().applyMatrix4(root.matrixWorld);
    // The sphere round a cube is much larger than the cube looks, so the corners of the boxes are what has to fit.
    const far = 14;
    this.eye.position.set(at.x, at.y, at.z + far);
    this.eye.lookAt(at);
    let slope = 0.02;
    const p = new THREE.Vector3();
    root.traverseVisible((o) => {
      if (!isMesh(o)) return;
      const position = o.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!position) return;
      const m = new THREE.Matrix4();
      const step = Math.max(1, Math.floor(position.count / 60));
      for (let c = 0; c < (isCopies(o) ? o.count : 1); c++) {
        m.copy(o.matrixWorld);
        if (isCopies(o)) m.multiply(new THREE.Matrix4().fromArray(o.instanceMatrix.array, 16 * c));
        for (let i = 0; i < position.count; i += step) {
          p.fromBufferAttribute(position, i).applyMatrix4(m);
          slope = Math.max(slope, Math.abs(p.x - at.x) / (at.z + far - p.z), Math.abs(p.y - at.y) / (at.z + far - p.z));
        }
      }
    });
    this.eye.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(1.05 * slope));
    this.eye.updateProjectionMatrix();
    this.eye.updateMatrixWorld();
  }

  /** `turn`: moves the lit pieces, in the world, for this picture only. */
  private compose(camera: THREE.PerspectiveCamera, lit: Lit, turn?: THREE.Matrix4): void {
    const { renderer, scene } = this.stage;
    const marked = [...lit.meshes.flatMap((m) => [m, ...m.children.filter(isMesh)]), ...lit.copies.keys(), ...this.lights];
    const mask = camera.layers.mask;
    const put: (() => void)[] = [];
    if (turn) {
      // The pieces leave their place, so the faded puzzle is drawn without them.
      scene.updateMatrixWorld();
      scene.matrixWorldAutoUpdate = false;
      for (const o of new Set(lit.meshes.flatMap((m) => [m, ...m.children.filter(isMesh)]))) {
        const was = o.matrixWorld.clone();
        o.layers.disable(0);
        o.matrixWorld.premultiply(turn);
        put.push(() => {
          o.matrixWorld.copy(was);
          o.layers.enable(0);
        });
      }
      const others = [...lit.copies].map(([mesh, on]) => this.only(mesh, (i) => !on.has(i)));
      this.stage.drawScene(camera);
      for (const back of others) back();
    } else this.stage.drawScene(camera);
    renderer.autoClear = false;
    renderer.render(this.fade.scene, this.fade.camera);
    for (const o of marked) o.layers.enable(LIT_LAYER);
    for (const [mesh, on] of lit.copies) {
      put.push(this.only(mesh, (i) => on.has(i)));
      if (!turn) continue;
      const was = mesh.matrixWorld.clone();
      mesh.matrixWorld.premultiply(turn);
      put.push(() => mesh.matrixWorld.copy(was));
    }
    camera.layers.set(LIT_LAYER);
    this.stage.drawScene(camera);
    camera.layers.mask = mask;
    for (const back of put.reverse()) back();
    for (const o of marked) o.layers.disable(LIT_LAYER);
    scene.matrixWorldAutoUpdate = true;
    renderer.autoClear = true;
  }

  /** Leaves only some copies of an instanced mesh, and returns what brings the others back. */
  private only(mesh: THREE.InstancedMesh, keep: (i: number) => boolean): () => void {
    const { array } = mesh.instanceMatrix;
    const was = array.slice();
    for (let i = 0; i < mesh.count; i++) if (!keep(i)) NOWHERE.toArray(array, 16 * i);
    mesh.instanceMatrix.needsUpdate = true;
    return () => {
      array.set(was);
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

  private eachBox(lit: Lit, use: (box: THREE.Box3) => void): void {
    const back = this.stage.root.matrixWorld.clone().invert();
    const m = new THREE.Matrix4();
    const boxOf = (mesh: THREE.Mesh) => {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox!.clone();
    };
    for (const mesh of lit.meshes) use(boxOf(mesh).applyMatrix4(m.multiplyMatrices(back, mesh.matrixWorld)));
    for (const [mesh, on] of lit.copies) {
      for (const i of on) use(boxOf(mesh).applyMatrix4(m.fromArray(mesh.instanceMatrix.array, 16 * i).premultiply(mesh.matrixWorld).premultiply(back)));
    }
  }

  /** How far pieces reach in a direction, measured on a sample of their corners; `lit` null for the whole puzzle. */
  private farthest(lit: Lit | null, direction: THREE.Vector3, from: THREE.Vector3): number {
    const back = this.stage.root.matrixWorld.clone().invert();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    let most = 0;
    const measure = (mesh: THREE.Mesh) => {
      const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!position) return;
      const step = Math.max(1, Math.floor(position.count / 80));
      for (let i = 0; i < position.count; i += step) most = Math.max(most, p.fromBufferAttribute(position, i).applyMatrix4(m).sub(from).dot(direction));
    };
    const one = (mesh: THREE.Mesh) => {
      m.multiplyMatrices(back, mesh.matrixWorld);
      measure(mesh);
    };
    const some = (mesh: THREE.InstancedMesh, copies: Iterable<number>) => {
      for (const i of copies) {
        m.fromArray(mesh.instanceMatrix.array, 16 * i).premultiply(mesh.matrixWorld).premultiply(back);
        measure(mesh);
      }
    };
    if (lit) {
      lit.meshes.forEach(one);
      lit.copies.forEach((on, mesh) => some(mesh, on));
    } else {
      this.stage.root.traverseVisible((o) => {
        if (isCopies(o)) some(o, Array(o.count).keys());
        else if (isMesh(o)) one(o);
      });
    }
    return most;
  }

  /** Whether the lit pieces reach as far as the puzzle does: an inner layer that turns alone does not. */
  outermost(lit: Lit, towards: readonly [number, number, number]): boolean {
    const direction = new THREE.Vector3(...towards).normalize();
    const centre = new THREE.Vector3();
    return this.farthest(lit, direction, centre) > 0.97 * this.farthest(null, direction, centre);
  }

  /** The colours of the page. */
  setColours(background: string, ink: string): void {
    this.fade.setColour(background);
    (this.dot.material as THREE.MeshBasicMaterial).color.setStyle(ink);
  }
}

/** Washes out whatever has been drawn so far and leaves the empty part of the canvas empty. */
class Fade {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { colour: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform vec3 colour; void main() { gl_FragColor = vec4(colour * ${FADE.toFixed(2)}, ${FADE.toFixed(2)}); }`,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  constructor() {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    sheet.frustumCulled = false;
    this.scene.add(sheet);
  }

  setColour(css: string): void {
    // As the canvas stores it: the fade is mixed after the colours have been encoded.
    const c = new THREE.Color().setStyle(css).convertLinearToSRGB();
    this.material.uniforms.colour.value.set(c.r, c.g, c.b);
  }
}
