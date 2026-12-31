import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Painter } from './painter';
import { quickRaycasts } from './raycast';
import { restWhenStill, stirring } from './rest';
import { stageHook } from './stageHook';

/** Camera presets, the same three for every puzzle. Each app supplies its own `ViewPreset`s. */
export type ViewName = 'corner' | 'face' | 'edge';

export interface ViewPreset {
  /** World-from-model rotation, given as rows (model vector p -> (row0·p, row1·p, row2·p)). */
  rows: [number[], number[], number[]];
  /** Viewing direction (spherical): azimuth around +Y from +Z, elevation above the horizon, in degrees. */
  azimuth: number;
  elevation: number;
}

/**
 * Tangram model frame: turning corners at ±(1,1,1), flip edges F (1,-1,0), R (0,1,-1), L (-1,0,1);
 * green +z, orange +x, yellow +y. Green is on top in all three views.
 */
const TANGRAM_CORNER_ROWS: ViewPreset['rows'] = [
  [0, 1, 0], // world +x (front-right in the corner view) = yellow (+y)
  [0, 0, 1], // up = green (+z)
  [1, 0, 0], // world +z (front-left in the corner view, front in the face view) = orange (+x)
];

export const TANGRAM_VIEWS: Readonly<Record<ViewName, ViewPreset>> = {
  // The turning corner T (orange/yellow/green) towards the viewer, like the other puzzles' corner view.
  corner: { rows: TANGRAM_CORNER_ROWS, azimuth: 45, elevation: 28 },
  // Orange straight on, green on top.
  face: { rows: TANGRAM_CORNER_ROWS, azimuth: 0, elevation: 0 },
  // The L flip edge (green/red) towards the viewer: green on top, red in front.
  edge: {
    rows: [
      [0, -1, 0],
      [0, 0, 1],
      [-1, 0, 0],
    ],
    azimuth: 0,
    elevation: 45,
  },
};

const DEFAULT_DISTANCE = 9.4;
const MIN_DISTANCE = 4.2;
const MAX_DISTANCE = 22;
/** Radians of rotation per pixel of pointer travel. */
export const ROTATE_PER_PX = 0.0065;
/** Time constant of the spin that continues after a flick, in ms. */
const SPIN_DECAY_MS = 240;

export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly labelRenderer: CSS2DRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Parent of all puzzle meshes; its local frame is the puzzle model frame. */
  readonly root: THREE.Group;
  setView(name: string, animate?: boolean): void;
  /**
   * Rotate the puzzle freely about the screen axes, as if dragging its front surface by (dx, dy)
   * pixels. There is no up-vector and no angle limit: it can roll over in any direction.
   */
  rotateBy(dx: number, dy: number, radPerPx?: number): void;
  /** Keep spinning after a flick (velocity in pixels per millisecond), slowing down smoothly. */
  fling(vx: number, vy: number): void;
  /** Stop any spin or view transition (e.g. when the user grabs the puzzle). */
  stopMotion(): void;
  /** Multiply the camera distance (factor < 1 zooms in). */
  zoomBy(factor: number): void;
  /** Advance spin/transitions and render one frame. What is on the canvas stays there if it is still right. */
  frame(nowMs: number): void;
  /**
   * Draws the scene as it is now into the canvas, for whoever needs more than the plain picture (render/spotlight.ts,
   * rungs/view.ts). To be used in place of `renderer.render(scene, camera)`, which does hundreds of times the work.
   */
  drawScene(camera?: THREE.PerspectiveCamera): void;
  /** What the canvas shows is no longer right: the next frame is drawn even if nothing in the scene has changed. */
  repaint(): void;
  /** For the checks. */
  readonly painter: Painter;
  /** Set to draw something else than the plain scene (src/ui/turnTiles.ts); `draw` draws that, and says whether anything has moved. */
  onDraw: ((draw: () => boolean) => void) | null;
  /**
   * A rotation of the puzzle on the screen for a moment, on top of how the user holds it (src/ui/turnTiles.ts). When the
   * user turns the puzzle it becomes part of how they hold it, so the puzzle follows the hand from where it is seen.
   */
  readonly lean: THREE.Quaternion;
  resize(): void;
}

/**
 * Root orientation that shows the preset with the camera fixed on +Z: the old "camera orbiting a
 * fixed puzzle" view expressed as "fixed camera, rotated puzzle".
 */
function presetQuaternion(p: ViewPreset): THREE.Quaternion {
  const m = new THREE.Matrix4().set(
    p.rows[0][0], p.rows[0][1], p.rows[0][2], 0,
    p.rows[1][0], p.rows[1][1], p.rows[1][2], 0,
    p.rows[2][0], p.rows[2][1], p.rows[2][2], 0,
    0, 0, 0, 1,
  );
  const model = new THREE.Quaternion().setFromRotationMatrix(m);
  const az = THREE.MathUtils.degToRad(p.azimuth);
  const el = THREE.MathUtils.degToRad(p.elevation);
  const eye = new THREE.PerspectiveCamera();
  eye.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  eye.lookAt(0, 0, 0);
  return eye.quaternion.clone().invert().multiply(model);
}

/**
 * The browser keeps the last few pages that were left, for the Back button, and with each of them everything it had on the
 * graphics card. After a dozen puzzles that is more than a gigabyte. So a page that is left gives its share back, and takes
 * it again when somebody returns to it.
 */
function sleepWhenLeft(renderer: THREE.WebGLRenderer, wake: () => void): void {
  const canvas = renderer.domElement;
  let asleep = false;
  let lost = false;
  const restore = () => {
    if (!asleep || !lost) return;
    asleep = false;
    renderer.forceContextRestore();
  };
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted || asleep) return;
    asleep = true;
    renderer.forceContextLoss();
  });
  let back = false;
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    back = true;
    restore();
  });
  // The browser only tells of the loss once the page runs again, and before that nothing can be restored.
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    if (back) setTimeout(restore);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    back = false;
    wake();
  });
}

export function createStage(
  container: HTMLElement,
  views: Readonly<Record<string, ViewPreset>> = TANGRAM_VIEWS,
  initialView = 'corner',
): Stage {
  restWhenStill();
  quickRaycasts();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps sticker colours true (ACES washes saturated plastics out).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Asking for a shader's error log makes the page wait until the graphics driver has compiled it.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.domElement.classList.add('stage-canvas');
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.classList.add('stage-labels');
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const light = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  };
  light();
  scene.environmentIntensity = 0.55;

  // Lights are fixed relative to the viewer, so the puzzle is lit the same way however it is turned.
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(5, 1, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.5);
  rim.position.set(2, 3, -6);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  let distance = DEFAULT_DISTANCE;
  const placeCamera = () => {
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    // The CSS halo behind the puzzle scales with the puzzle's apparent size.
    container.style.setProperty('--zoom', String(DEFAULT_DISTANCE / distance));
    // Closer than that, the puzzle can lie behind the buttons over the stage (styles.css).
    document.documentElement.classList.toggle('is-near', distance < 0.95 * DEFAULT_DISTANCE);
  };
  placeCamera();

  const root = new THREE.Group();
  scene.add(root);

  const spin = { vx: 0, vy: 0 };
  let lastFrame = performance.now();
  let transition: {
    q0: THREE.Quaternion;
    q1: THREE.Quaternion;
    d0: number;
    start: number;
    duration: number;
  } | null = null;

  const axis = new THREE.Vector3();
  const dq = new THREE.Quaternion();

  const turnBy = (dx: number, dy: number, radPerPx = ROTATE_PER_PX) => {
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return;
    transition = null;
    // Dragging right turns the front towards +X (about +Y); dragging down turns it towards -Y (about +X).
    axis.set(dy / len, dx / len, 0);
    dq.setFromAxisAngle(axis, len * radPerPx);
    root.quaternion.premultiply(dq).normalize();
  };

  const rotateBy = (dx: number, dy: number, radPerPx?: number) => {
    root.quaternion.premultiply(stage.lean);
    stage.lean.identity();
    turnBy(dx, dy, radPerPx);
  };

  const fling = (vx: number, vy: number) => {
    spin.vx = vx;
    spin.vy = vy;
  };

  const stopMotion = () => {
    spin.vx = 0;
    spin.vy = 0;
    transition = null;
  };

  const zoomBy = (factor: number) => {
    if (!Number.isFinite(factor) || factor <= 0) return;
    distance = THREE.MathUtils.clamp(distance * factor, MIN_DISTANCE, MAX_DISTANCE);
    placeCamera();
  };

  const setView = (name: string, animate = true) => {
    const preset = views[name];
    if (!preset) return;
    const q1 = presetQuaternion(preset);
    spin.vx = 0;
    spin.vy = 0;
    if (!animate) {
      root.quaternion.copy(q1);
      distance = DEFAULT_DISTANCE;
      placeCamera();
      transition = null;
      return;
    }
    transition = { q0: root.quaternion.clone(), q1, d0: distance, start: performance.now(), duration: 650 };
  };

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / Math.max(h, 1);
    // Keep the whole puzzle in view on narrow screens.
    camera.fov = camera.aspect < 0.85 ? (30 / Math.max(camera.aspect, 0.55)) * 0.85 : 30;
    camera.updateProjectionMatrix();
    // A canvas is empty after its size has been set.
    stale = true;
  };

  const frame = (now: number) => {
    const dt = Math.min(64, Math.max(0, now - lastFrame));
    lastFrame = now;
    if (transition) {
      const t = Math.min(1, (now - transition.start) / transition.duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      root.quaternion.slerpQuaternions(transition.q0, transition.q1, e);
      distance = THREE.MathUtils.lerp(transition.d0, DEFAULT_DISTANCE, e);
      placeCamera();
      if (t >= 1) transition = null;
    } else if (spin.vx !== 0 || spin.vy !== 0) {
      turnBy(spin.vx * dt, spin.vy * dt);
      const k = Math.exp(-dt / SPIN_DECAY_MS);
      spin.vx *= k;
      spin.vy *= k;
      if (Math.hypot(spin.vx, spin.vy) < 0.003) stopMotion();
    }
    held.copy(root.quaternion);
    root.quaternion.premultiply(stage.lean);
    if (stage.onDraw) stage.onDraw(draw);
    else draw();
    if (drawn) {
      labelRenderer.render(scene, camera);
      stirring();
    }
    drawn = false;
    root.quaternion.copy(held);
  };

  const painter = new Painter(renderer, scene);
  /** The canvas does not show the plain scene: it is empty, or something else has been drawn on it. */
  let stale = true;
  /** Something has been drawn in this frame. */
  let drawn = false;
  const draw = (): boolean => {
    const moved = painter.look(camera);
    if (!moved && !stale) return false;
    painter.paint(camera);
    stale = false;
    drawn = true;
    return moved;
  };
  const drawScene = (eye = camera) => {
    painter.look(eye);
    painter.paint(eye);
    stale = true;
    drawn = true;
  };
  const repaint = () => {
    stale = true;
  };
  const held = new THREE.Quaternion();

  const stage: Stage = { renderer, labelRenderer, scene, camera, root, setView, rotateBy, fling, stopMotion, zoomBy, frame, drawScene, repaint, painter, onDraw: null, lean: new THREE.Quaternion(), resize };
  sleepWhenLeft(renderer, () => {
    // The graphics card starts empty again.
    painter.clear();
    light();
    repaint();
  });

  new ResizeObserver(resize).observe(container);
  resize();
  setView(initialView, false);

  // A page opened ahead of a click (index.html) gets no animation frames. A few drawn by timer have its shaders ready.
  if ((document as { prerendering?: boolean }).prerendering) {
    let left = 12;
    const timer = setInterval(() => {
      frame(performance.now());
      if (!--left) clearInterval(timer);
    }, 120);
    document.addEventListener('prerenderingchange', () => clearInterval(timer), { once: true });
  }

  painter.warm(camera);
  stageHook.onStage?.(stage);
  // For the checks in tools/perf.
  Object.assign(window, { __stage: stage });
  return stage;
}
