import * as THREE from 'three';

/**
 * Draws the scene of a puzzle with as little work as possible, and exactly as it is.
 *
 * A puzzle has hundreds of pieces and stickers, each a mesh with a material of its own, and drawing them one by one keeps
 * the processor busy for as long as the page is open. Two things are done about it here, for every puzzle alike:
 *
 *  - Meshes that look the same but for their colour are copied into one large mesh (a `Chunk`) and drawn in one go. The
 *    copies have the very same corners and normals. Where a piece is, its colour and its glow stand in a small texture that
 *    the shader reads, so turning a layer only writes a few numbers. The app keeps its own meshes, for picking and for
 *    everything it changes about them; they are only left out while the scene is drawn.
 *  - `look` tells whether anything differs from the last time, so a picture that is still right need not be drawn again.
 *
 * The pieces of a chunk are drawn nearest first, so that the graphics card does not work out colours that are then covered. One
 * call hands it the whole list (WEBGL_multi_draw), made as soon as three.js has set everything up for the chunk.
 *
 * Instanced and see-through meshes, and those whose shape keeps changing, are drawn by three.js as before.
 */

/** Numbers per piece in the texture: three rows of its matrix, its colour and whether it is on, its glow. */
const NUMBERS = 20;
const TEXELS = NUMBERS / 4;
const PER_ROW = 200;
/** A mesh whose shape or look has changed this often is drawn by itself from then on. */
const RESTLESS = 6;
/** Some puzzles arrive a few pieces at a time. Once none has come for this long, the many small chunks become a few large ones. */
const SETTLED_MS = 700;
const FEW = 6;

type Look = THREE.Material & {
  color: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
  vertexColors: boolean;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
};

interface Slot {
  readonly chunk: Chunk;
  readonly at: number;
  readonly material: Look;
}
/** What is known of an object: its places in the chunks, or the numbers it was last drawn with. */
interface Known {
  seen: number;
  readonly slots: readonly Slot[] | null;
  /** Of a mesh in a chunk: what it was copied from. */
  readonly shape: readonly unknown[];
  readonly looks: number[];
  readonly values: number[];
}

const fround = Math.fround;
const materialsOf = (m: THREE.Mesh): Look[] => (Array.isArray(m.material) ? m.material : [m.material]) as Look[];
const glowOf = (m: Look) => (m.emissive ? (m.emissiveIntensity ?? 1) : 0);

/** Which parts of the geometry are drawn with which material. */
function* runsOf(mesh: THREE.Mesh): Generator<{ material: Look; start: number; count: number }> {
  const g = mesh.geometry;
  const all = g.index ? g.index.count : g.getAttribute('position').count;
  if (!Array.isArray(mesh.material)) return yield { material: mesh.material as Look, start: 0, count: all };
  for (const { start, count, materialIndex } of g.groups) {
    const material = mesh.material[materialIndex ?? 0] as Look | undefined;
    if (material) yield { material, start, count: Math.min(count, all - start) };
  }
}

const TEXTURES = (m: THREE.Material) => Object.values(m).some((v) => (v as THREE.Texture | null)?.isTexture);

/** Whether a mesh can be drawn from a chunk without looking any different. */
function joins(mesh: THREE.Mesh): boolean {
  const g = mesh.geometry;
  const has = (name: string, size: number) => {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    return !!a && a.isBufferAttribute === true && a.itemSize === size;
  };
  if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || mesh.renderOrder !== 0) return false;
  if (!has('position', 3) || !has('normal', 3) || Object.keys(g.morphAttributes).length) return false;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity || mesh.matrixWorld.determinant() <= 0) return false;
  for (const { material: m } of runsOf(mesh)) {
    const kind = m as unknown as { isMeshStandardMaterial?: boolean; isMeshBasicMaterial?: boolean };
    if (!kind.isMeshStandardMaterial && !kind.isMeshBasicMaterial) return false;
    if (m.transparent || m.alphaTest > 0 || (m as unknown as { wireframe?: boolean }).wireframe || Object.hasOwn(m, 'onBeforeCompile')) return false;
    if (m.vertexColors && !has('color', 3)) return false;
    if (TEXTURES(m) && !has('uv', 2)) return false;
  }
  return true;
}

/** What may differ between the materials of one chunk. */
const OWN = new Set(['uuid', 'name', 'userData', 'color', 'emissive', 'emissiveIntensity', 'version', 'defines', '_listeners']);
function alike(a: Look, b: Look): boolean {
  if (a.type !== b.type) return false;
  for (const k in a) {
    if (OWN.has(k) || !Object.hasOwn(a, k)) continue;
    const x = (a as unknown as Record<string, unknown>)[k];
    const y = (b as unknown as Record<string, unknown>)[k];
    if (x === y) continue;
    if (x && y && typeof x === 'object' && typeof (x as THREE.Color).equals === 'function' && (x as THREE.Color).equals(y as THREE.Color)) continue;
    if (Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((v, i) => v === y[i])) continue;
    return false;
  }
  return true;
}

interface Run {
  readonly mesh: THREE.Mesh;
  readonly material: Look;
  readonly start: number;
  readonly count: number;
}

/** Many pieces in one mesh. */
class Chunk {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, Look>;
  /** Where each piece begins in the index, and the end of the last. */
  private readonly starts: Uint32Array;
  /** The middle of each piece, in its own frame. */
  private readonly middles: Float32Array;
  private readonly order: number[] = [];
  private readonly far: Float32Array;
  /** Stretches of the index to draw, one after the other: where they begin, in bytes, and how long they are. */
  private readonly begins: Int32Array;
  private readonly counts: Int32Array;
  private stretches = 0;
  readonly data: Float32Array;
  readonly texture: THREE.DataTexture;
  /** Pieces that are still in use, and how many of them were on when they were last looked at. */
  alive: number;
  on = 0;

  constructor(runs: readonly Run[]) {
    this.alive = runs.length;
    const rows = Math.ceil(runs.length / PER_ROW);
    this.data = new Float32Array(rows * PER_ROW * NUMBERS);
    this.texture = new THREE.DataTexture(this.data, PER_ROW * TEXELS, rows, THREE.RGBAFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    const material = chunkMaterial(runs[0].material, this.texture);
    const { geometry, middles } = merge(runs);
    this.middles = middles;
    this.starts = new Uint32Array(runs.length + 1);
    runs.forEach((r, i) => (this.starts[i + 1] = this.starts[i] + r.count));
    this.far = new Float32Array(runs.length);
    this.begins = new Int32Array(runs.length);
    this.counts = new Int32Array(runs.length);
    this.mesh = new THREE.Mesh(geometry, material);
    // Three.js sets up the shader and the buffers and draws nothing.
    geometry.setDrawRange(0, 0);
    this.mesh.onAfterRender = (renderer) => this.draw(renderer);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }

  /** Lists the pieces that are on, the nearest first. */
  sort(camera: THREE.Camera): void {
    const { data, middles, far, order, starts, begins, counts } = this;
    const v = camera.matrixWorldInverse.elements;
    order.length = 0;
    for (let i = 0; i < far.length; i++) {
      const k = i * NUMBERS;
      if (!data[k + 15]) continue;
      const [x, y, z] = [middles[3 * i], middles[3 * i + 1], middles[3 * i + 2]];
      far[i] = -(v[2] * (data[k] * x + data[k + 1] * y + data[k + 2] * z + data[k + 3]) + v[6] * (data[k + 4] * x + data[k + 5] * y + data[k + 6] * z + data[k + 7]) + v[10] * (data[k + 8] * x + data[k + 9] * y + data[k + 10] * z + data[k + 11]));
      order.push(i);
    }
    order.sort((a, b) => far[a] - far[b]);
    let n = -1;
    let end = -1;
    for (const i of order) {
      if (starts[i] === end) counts[n] += starts[i + 1] - starts[i];
      else {
        begins[++n] = 4 * starts[i];
        counts[n] = starts[i + 1] - starts[i];
      }
      end = starts[i + 1];
    }
    this.stretches = n + 1;
  }

  private draw(renderer: THREE.WebGLRenderer): void {
    const { begins, counts, stretches } = this;
    if (!stretches) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const many = renderer.extensions.get('WEBGL_multi_draw') as WEBGL_multi_draw | null;
    if (many) many.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, begins, 0, stretches);
    else for (let i = 0; i < stretches; i++) gl.drawElements(gl.TRIANGLES, counts[i], gl.UNSIGNED_INT, begins[i]);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

/** A material for many pieces that look like `one` but for their colour. */
function chunkMaterial(one: Look, texture: THREE.Texture | null): Look {
  const material = one.clone();
  material.color.set(0xffffff);
  material.emissive?.set(0x000000);
  if (material.emissive) material.emissiveIntensity = 1;
  const parts = { value: texture };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.parts = parts;
    patch(shader);
  };
  material.customProgramCacheKey = () => 'chunk';
  return material;
}

/** Has the shader of a material take the place, colour and glow of every piece from the texture. */
function patch(shader: { vertexShader: string; fragmentShader: string }): void {
  const swap = (from: string, code: string, to: (old: string) => string) => {
    if (!code.includes(from)) throw new Error(`The shader has no ${from}`);
    return code.replace(from, to);
  };
  let v = shader.vertexShader;
  v = `attribute float part;\nuniform highp sampler2D parts;\nflat varying ivec2 partAt;\n${v}`;
  v = swap('#include <uv_vertex>', v, (old) => `
    int partNumber = int(part + 0.5);
    partAt = ivec2((partNumber % ${PER_ROW}) * ${TEXELS}, partNumber / ${PER_ROW});
    vec4 partX = texelFetch(parts, partAt, 0);
    vec4 partY = texelFetch(parts, partAt + ivec2(1, 0), 0);
    vec4 partZ = texelFetch(parts, partAt + ivec2(2, 0), 0);
    ${old}`);
  v = swap('#include <beginnormal_vertex>', v, (old) => `${old}
    mat3 partTurn = mat3(partX.x, partY.x, partZ.x, partX.y, partY.y, partZ.y, partX.z, partY.z, partZ.z);
    objectNormal = partTurn * (objectNormal / vec3(dot(partTurn[0], partTurn[0]), dot(partTurn[1], partTurn[1]), dot(partTurn[2], partTurn[2])));`);
  v = swap('#include <begin_vertex>', v, (old) => `${old}
    transformed = vec3(dot(partX, vec4(transformed, 1.0)), dot(partY, vec4(transformed, 1.0)), dot(partZ, vec4(transformed, 1.0)));`);
  shader.vertexShader = v;
  let f = `uniform highp sampler2D parts;\nflat varying ivec2 partAt;\n${shader.fragmentShader}`;
  f = swap('#include <color_fragment>', f, (old) => `${old}\n    diffuseColor.rgb *= texelFetch(parts, partAt + ivec2(3, 0), 0).rgb;`);
  if (f.includes('vec3 totalEmissiveRadiance = emissive;')) f = f.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = texelFetch(parts, partAt + ivec2(4, 0), 0).rgb;');
  shader.fragmentShader = f;
}

type Attribute = THREE.BufferAttribute;

/** Where the vertices of a run lie in the merged arrays. */
interface Block {
  readonly start: number;
  readonly count: number;
  /** The first vertex, how many there are, and the first corner. */
  readonly at: number;
  n: number;
  readonly corner: number;
  /** Which vertices of the mesh they are; null if it is a copy of an earlier block. */
  readonly used: Uint32Array | null;
  readonly like: number;
}

/** One geometry of many. The copies are let go once the graphics card has them. */
function merge(runs: readonly Run[]): { geometry: THREE.BufferGeometry; middles: Float32Array } {
  let corners = 0;
  let most = 0;
  for (const { mesh, count } of runs) {
    corners += count;
    most = Math.max(most, mesh.geometry.getAttribute('position').count);
  }
  // First which vertices each run uses, in what order: a mesh with several materials is split between chunks. Many pieces
  // share one geometry, and then the block of the first is copied.
  const index = new Uint32Array(corners);
  const newOf = new Uint32Array(most);
  const usedBy = new Uint32Array(most);
  const blocks: Block[] = [];
  const first = new Map<THREE.BufferGeometry, number[]>();
  let vertices = 0;
  let corner = 0;
  runs.forEach(({ mesh: { geometry }, start, count }, r) => {
    let known = first.get(geometry);
    if (!known) first.set(geometry, (known = []));
    const like = known.find((k) => blocks[k].start === start && blocks[k].count === count);
    if (like !== undefined) {
      const { at, n, corner: from } = blocks[like];
      const shift = vertices - at;
      for (let i = 0; i < count; i++) index[corner + i] = index[from + i] + shift;
      blocks.push({ start, count, at: vertices, n, corner, used: null, like });
      vertices += n;
    } else {
      known.push(r);
      const own = geometry.index?.array;
      const used = new Uint32Array(Math.min(count, geometry.getAttribute('position').count));
      let n = 0;
      for (let i = 0; i < count; i++) {
        const v = own ? own[start + i] : start + i;
        if (usedBy[v] !== r + 1) {
          usedBy[v] = r + 1;
          newOf[v] = vertices + n;
          used[n++] = v;
        }
        index[corner + i] = newOf[v];
      }
      blocks.push({ start, count, at: vertices, n, corner, used, like: r });
      vertices += n;
    }
    corner += count;
  });

  const look = runs[0].material;
  const places = new Float32Array(4 * vertices);
  const normals = new Int16Array(4 * vertices);
  const colours = look.vertexColors ? new Float32Array(3 * vertices) : null;
  const uvs = TEXTURES(look) ? new Float32Array(2 * vertices) : null;
  const middles = new Float32Array(3 * runs.length);
  runs.forEach(({ mesh: { geometry } }, r) => {
    const { at, n, used, like } = blocks[r];
    if (!used) {
      const from = blocks[like].at;
      places.copyWithin(4 * at, 4 * from, 4 * (from + n));
      normals.copyWithin(4 * at, 4 * from, 4 * (from + n));
      colours?.copyWithin(3 * at, 3 * from, 3 * (from + n));
      uvs?.copyWithin(2 * at, 2 * from, 2 * (from + n));
      for (let o = 4 * at + 3; o < 4 * (at + n); o += 4) places[o] = r;
      middles.copyWithin(3 * r, 3 * like, 3 * like + 3);
      return;
    }
    const p = geometry.getAttribute('position').array;
    const nrm = geometry.getAttribute('normal') as Attribute;
    const q = nrm.array;
    const plain = !nrm.normalized;
    let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0, o = at; i < n; i++, o++) {
      const v = used[i];
      const px = p[3 * v];
      const py = p[3 * v + 1];
      const pz = p[3 * v + 2];
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
      if (pz < z0) z0 = pz;
      if (pz > z1) z1 = pz;
      places[4 * o] = px;
      places[4 * o + 1] = py;
      places[4 * o + 2] = pz;
      places[4 * o + 3] = r;
      let x = plain ? q[3 * v] : nrm.getX(v);
      let y = plain ? q[3 * v + 1] : nrm.getY(v);
      let z = plain ? q[3 * v + 2] : nrm.getZ(v);
      const long = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
      if (long > 1) {
        x /= long;
        y /= long;
        z /= long;
      }
      normals[4 * o] = Math.round(x * 32767);
      normals[4 * o + 1] = Math.round(y * 32767);
      normals[4 * o + 2] = Math.round(z * 32767);
    }
    middles.set([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], 3 * r);
    const take = (name: string, size: number, out: Float32Array) => {
      const a = geometry.getAttribute(name) as Attribute;
      for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[size * (at + i) + k] = a.normalized ? a.getComponent(used[i], k) : a.array[size * used[i] + k];
    };
    if (colours) take('color', 3, colours);
    if (uvs) take('uv', 2, uvs);
  });

  const g = new THREE.BufferGeometry();
  const place = new THREE.InterleavedBuffer(places, 4);
  place.onUpload(() => (place.array = new Float32Array(0)));
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(place, 3, 0));
  g.setAttribute('part', new THREE.InterleavedBufferAttribute(place, 1, 3));
  const once = (a: Attribute): Attribute => a.onUpload(() => (a.array = new (a.array.constructor as Float32ArrayConstructor)(0)));
  g.setAttribute('normal', once(new THREE.BufferAttribute(normals, 4, true)));
  if (colours) g.setAttribute('color', once(new THREE.BufferAttribute(colours, 3)));
  if (uvs) g.setAttribute('uv', once(new THREE.BufferAttribute(uvs, 2)));
  g.setIndex(once(new THREE.BufferAttribute(index, 1)));
  // Three.js sorts by it, and would work it out from the numbers that have been let go.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  return { geometry: g, middles };
}

export class Painter {
  private readonly known = new Map<THREE.Object3D, Known>();
  private readonly chunks: Chunk[] = [];
  private readonly shelf = new THREE.Group();
  private readonly restless = new WeakMap<THREE.Mesh, number>();
  private readonly camera: number[] = [];
  private fresh: THREE.Mesh[] = [];
  /** The meshes that chunks stand in for in the picture that was looked at last. */
  private stood: THREE.Mesh[] = [];
  private turn = 0;
  private count = 0;
  private changed = false;
  private grown = 0;
  /** Chunks that are needed at least, for so many looks. */
  private least = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
  ) {
    this.shelf.visible = false;
    this.shelf.matrixAutoUpdate = false;
    this.shelf.name = 'chunks';
    scene.add(this.shelf);
  }

  /**
   * Has the graphics driver start on the shaders that nearly every puzzle needs, which takes it longer than anything else about
   * the first picture. Meanwhile the pieces are fetched and built.
   */
  warm(camera: THREE.Camera): void {
    const box = new THREE.BoxGeometry();
    box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72), 3));
    const few = new THREE.Group();
    for (const vertexColors of [false, true]) {
      few.add(new THREE.Mesh(box, chunkMaterial(new THREE.MeshPhysicalMaterial({ vertexColors, clearcoat: 0.25 }) as Look, null)));
    }
    this.renderer.compile(few, camera, this.scene);
  }

  /** Reads off the scene what the camera would see. True if that is not what it saw at the last look. */
  look(camera: THREE.PerspectiveCamera): boolean {
    const { scene } = this;
    if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
    if (!camera.parent) camera.updateMatrixWorld();
    if (this.chunks.length > this.least + FEW && performance.now() - this.grown > SETTLED_MS) this.clear();
    const before = this.count;
    this.changed = false;
    this.turn++;
    this.count = 0;
    this.stood = [];
    this.note(this.camera, [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements, scene.environment?.id ?? -1, scene.environmentIntensity]);
    this.visit(scene, camera.layers);
    if (this.fresh.length) this.gather();
    if (this.count !== before) this.changed = true;
    if (this.changed) this.leaveOut();
    return this.changed;
  }

  /** Draws what `look` has seen. */
  paint(camera: THREE.PerspectiveCamera): void {
    const { scene, stood, shelf } = this;
    const masks = stood.map((m) => m.layers.mask);
    for (const m of stood) m.layers.mask = 0;
    for (const c of this.chunks) {
      c.mesh.visible = c.on > 0;
      if (c.on) c.sort(camera);
      c.mesh.layers.mask = camera.layers.mask;
    }
    const auto = scene.matrixWorldAutoUpdate;
    scene.matrixWorldAutoUpdate = false;
    shelf.visible = true;
    this.renderer.render(scene, camera);
    shelf.visible = false;
    scene.matrixWorldAutoUpdate = auto;
    stood.forEach((m, i) => (m.layers.mask = masks[i]));
  }

  /** Forgets everything, as when the graphics card has lost what it was given. */
  clear(): void {
    for (const c of this.chunks) c.dispose();
    this.chunks.length = 0;
    this.known.clear();
    this.fresh = [];
    this.count = -1;
  }

  /** What is drawn, for the checks. */
  get report() {
    return { chunks: this.chunks.length, joined: this.stood.length, alone: this.count - this.stood.length };
  }

  private visit(o: THREE.Object3D, layers: THREE.Layers): void {
    if (!o.visible || o === this.shelf) return;
    if (o.layers.test(layers)) {
      if ((o as THREE.Mesh).isMesh) this.see(o as THREE.Mesh);
      else if ((o as THREE.Light).isLight || (o as unknown as { isCSS2DObject?: boolean }).isCSS2DObject) this.seeAlone(o);
    }
    const { children } = o;
    for (let i = 0; i < children.length; i++) this.visit(children[i], layers);
  }

  private see(mesh: THREE.Mesh): void {
    let known = this.known.get(mesh);
    if (known?.slots && !this.same(mesh, known)) {
      this.forget(mesh, known);
      this.restless.set(mesh, (this.restless.get(mesh) ?? 0) + 1);
      known = undefined;
    }
    if (!known && (this.restless.get(mesh) ?? 0) < RESTLESS && joins(mesh)) {
      this.fresh.push(mesh);
      return;
    }
    if (!known?.slots) return this.seeAlone(mesh);
    this.mark(known);
    this.stood.push(mesh);
    const e = mesh.matrixWorld.elements;
    for (const { chunk, at, material } of known.slots) {
      const on = material.visible ? 1 : 0;
      if (!this.write(chunk, at, e, material, on)) continue;
      chunk.texture.needsUpdate = true;
      this.changed = true;
    }
  }

  private write({ data }: Chunk, at: number, e: readonly number[], material: Look, on: number): boolean {
    let i = at * NUMBERS;
    let differs = false;
    for (let row = 0; row < 3; row++) {
      for (let k = row; k < 16; k += 4, i++) {
        const x = fround(e[k]);
        if (data[i] !== x) {
          data[i] = x;
          differs = true;
        }
      }
    }
    const { color, emissive } = material;
    const glow = glowOf(material);
    const put = (x: number) => {
      const y = fround(x);
      if (data[i] !== y) {
        data[i] = y;
        differs = true;
      }
      i++;
    };
    put(color.r);
    put(color.g);
    put(color.b);
    put(on);
    put(glow ? emissive!.r * glow : 0);
    put(glow ? emissive!.g * glow : 0);
    put(glow ? emissive!.b * glow : 0);
    return differs;
  }

  /** An object that three.js draws by itself, a light or a name. */
  private seeAlone(o: THREE.Object3D): void {
    let known = this.known.get(o);
    if (!known) this.known.set(o, (known = { seen: -1, slots: null, shape: [], looks: [], values: [] }));
    this.mark(known);
    const now: number[] = [...o.matrixWorld.elements, o.renderOrder];
    const mesh = o as THREE.InstancedMesh;
    const light = o as THREE.Light;
    if (light.isLight) now.push(light.color.r, light.color.g, light.color.b, light.intensity);
    if (mesh.isMesh) {
      const g = mesh.geometry;
      now.push(g.id, g.drawRange.start, g.drawRange.count, g.index?.version ?? -1, mesh.count ?? -1, mesh.instanceMatrix?.version ?? -1, mesh.instanceColor?.version ?? -1);
      for (const name in g.attributes) now.push((g.attributes[name] as Attribute).version ?? 0);
      for (const m of materialsOf(mesh)) {
        now.push(m.id, m.version, m.opacity, m.color?.r ?? 0, m.color?.g ?? 0, m.color?.b ?? 0, m.emissive?.r ?? 0, m.emissive?.g ?? 0, m.emissive?.b ?? 0, glowOf(m));
        now.push(...this.looksOf(m));
      }
    }
    this.note(known.values, now);
  }

  private looksOf(m: Look): number[] {
    return [m.id, m.version, m.visible ? 1 : 0, m.transparent ? 1 : 0, m.opacity, m.vertexColors ? 1 : 0, m.roughness ?? 0, m.metalness ?? 0, m.clearcoat ?? 0];
  }

  private note(old: number[], now: readonly number[]): void {
    if (old.length !== now.length) {
      old.length = now.length;
      this.changed = true;
    }
    for (let i = 0; i < now.length; i++) {
      if (old[i] === now[i]) continue;
      old[i] = now[i];
      this.changed = true;
    }
  }

  private mark(known: Known): void {
    if (known.seen !== this.turn - 1) this.changed = true;
    known.seen = this.turn;
    this.count++;
  }

  /** Whether the chunks still hold what the mesh is made of. Colours, glow and place are not part of that. */
  private same(mesh: THREE.Mesh, { shape, looks }: Known): boolean {
    const g = mesh.geometry;
    const p = g.attributes.position as Attribute;
    const n = g.attributes.normal as Attribute;
    const c = g.attributes.color as Attribute | undefined;
    if (shape[0] !== g || shape[1] !== p || shape[2] !== p.version || shape[3] !== n || shape[4] !== n.version || shape[5] !== c || shape[6] !== c?.version) return false;
    if (shape[7] !== g.index || shape[8] !== g.index?.version || shape[9] !== mesh.material) return false;
    let i = 0;
    const one = (m: Look): boolean =>
      looks[i++] === m.id && looks[i++] === m.version && (i++, true) && looks[i++] === (m.transparent ? 1 : 0) && looks[i++] === m.opacity && looks[i++] === (m.vertexColors ? 1 : 0) &&
      looks[i++] === (m.roughness ?? 0) && looks[i++] === (m.metalness ?? 0) && looks[i++] === (m.clearcoat ?? 0);
    return Array.isArray(mesh.material) ? (mesh.material as Look[]).every(one) : one(mesh.material as Look);
  }

  /** Puts the meshes that are new into chunks. */
  private gather(): void {
    const meshes = this.fresh;
    this.fresh = [];
    const looks: Run[][] = [];
    const places: Run[][] = [];
    const runs = meshes.map((mesh) => {
      const own = [...runsOf(mesh)].filter((r) => r.count > 0).map((r): Run => ({ mesh, ...r }));
      for (const run of own) {
        let same = looks.find(([first]) => first.material === run.material || alike(first.material, run.material));
        if (!same) looks.push((same = []));
        same.push(run);
        places.push(same);
      }
      return own;
    });
    const chunkOf = new Map(looks.map((l) => [l, new Chunk(l)]));
    const next = new Map<Run[], number>();
    let i = 0;
    meshes.forEach((mesh, m) => {
      const slots = runs[m].map(({ material }): Slot => {
        const l = places[i++];
        const at = next.get(l) ?? 0;
        next.set(l, at + 1);
        return { chunk: chunkOf.get(l)!, at, material };
      });
      const g = mesh.geometry;
      const [p, n, c] = [g.attributes.position, g.attributes.normal, g.attributes.color] as [Attribute, Attribute, Attribute | undefined];
      this.known.set(mesh, {
        seen: -1,
        slots,
        shape: [g, p, p.version, n, n.version, c, c?.version, g.index, g.index?.version, mesh.material],
        looks: materialsOf(mesh).flatMap((x) => this.looksOf(x)),
        values: [],
      });
      this.see(mesh);
    });
    if (!this.chunks.length) this.least = chunkOf.size;
    this.grown = performance.now();
    for (const c of chunkOf.values()) {
      this.chunks.push(c);
      this.shelf.add(c.mesh);
    }
    this.changed = true;
  }

  /** Turns off what is no longer in sight, and lets go of what has left the scene. */
  private leaveOut(): void {
    for (const c of this.chunks) c.on = 0;
    for (const [o, known] of this.known) {
      if (known.seen === this.turn) {
        for (const s of known.slots ?? []) s.chunk.on++;
        continue;
      }
      let top: THREE.Object3D = o;
      while (top.parent) top = top.parent;
      if (top !== this.scene) {
        this.forget(o, known);
        continue;
      }
      for (const { chunk, at } of known.slots ?? []) this.turnOff(chunk, at);
    }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      if (this.chunks[i].alive) continue;
      this.chunks[i].dispose();
      this.chunks.splice(i, 1);
    }
  }

  private turnOff(chunk: Chunk, at: number): void {
    const on = at * NUMBERS + 15;
    if (!chunk.data[on]) return;
    chunk.data[on] = 0;
    chunk.texture.needsUpdate = true;
  }

  private forget(o: THREE.Object3D, { slots }: Known): void {
    for (const { chunk, at } of slots ?? []) {
      this.turnOff(chunk, at);
      chunk.alive--;
    }
    this.known.delete(o);
  }
}
