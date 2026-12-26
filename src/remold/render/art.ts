/**
 * The drawing on the ball: a star chart of circles, rays and dots, made up here from a fixed seed. The real ball shows
 * star maps too; this is not a copy of its print, only of its manner.
 */

import * as THREE from 'three';
import type { Vec3 } from '../../puzzle/vec';
import { directions } from '../model';
import { mulberry32 } from '../scramble';

const W = 4096;
const H = 2048;
const INK = '#2b2b33';
const PINK = '#e8266f';
const BLUE = '#2f9fd6';

/** Where each point is on a map of the whole ball; one piece's points never part at the map's seam. */
export function starUv(positions: Float32Array, center: Vec3): Float32Array {
  const out = new Float32Array((positions.length / 3) * 2);
  const mid = Math.atan2(center[0], center[2]);
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
    let t = Math.atan2(x, z);
    while (t - mid > Math.PI) t -= 2 * Math.PI;
    while (t - mid < -Math.PI) t += 2 * Math.PI;
    out[2 * i] = t / (2 * Math.PI) + 0.5;
    out[2 * i + 1] = 0.5 + Math.asin(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))) / Math.PI;
  }
  return out;
}

/** The chart as an equirectangular map, or null where there is no page to draw on. */
export function starMap(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [W, H];
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, H);
  c.lineCap = 'round';
  const rng = mulberry32(2611);
  const V = (v: Vec3) => new THREE.Vector3(...v);
  /** A curve on the ball, drawn as a chain of short strokes that keep their width towards the poles. */
  const stroke = (at: (t: number) => THREE.Vector3, color: string, width: number, steps: number) => {
    c.strokeStyle = color;
    let last: [number, number, number] | null = null;
    for (let i = 0; i <= steps; i++) {
      const p = at(i / steps).normalize();
      const q: [number, number, number] = [(Math.atan2(p.x, p.z) / (2 * Math.PI) + 0.5) * W, (0.5 - Math.asin(p.y) / Math.PI) * H, p.y];
      if (last && Math.abs(last[0] - q[0]) < W / 2) {
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(last[0], last[1]);
        c.lineTo(q[0], q[1]);
        c.stroke();
      }
      last = q;
    }
  };
  const ring = (p: THREE.Vector3, r: number, color: string, width: number) => {
    const u = new THREE.Vector3(0.3, 1, 0.2).cross(p).normalize();
    const w = p.clone().cross(u);
    stroke((t) => p.clone().multiplyScalar(Math.cos(r)).addScaledVector(u, Math.sin(r) * Math.cos(2 * Math.PI * t)).addScaledVector(w, Math.sin(r) * Math.sin(2 * Math.PI * t)), color, width, 90);
  };
  const line = (a: THREE.Vector3, b: THREE.Vector3, color: string, width: number) => stroke((t) => a.clone().lerp(b, t), color, width, 60);
  const stars = directions(64).map((d) => V(d).add(new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.3)).normalize());
  stars.forEach((p, i) => {
    const near = stars.filter((q) => q !== p).sort((a, b) => b.dot(p) - a.dot(p));
    if (i % 3 === 0) for (const q of near.slice(1, 4)) line(p, q, i % 12 === 0 ? BLUE : PINK, i % 12 === 0 ? 7 : 5);
    if (i % 4 === 1) line(p, near[2], INK, 3);
    const r = 0.03 + 0.1 * rng() ** 2;
    if (i % 2 === 0) {
      ring(p, r, INK, 4);
      if (i % 4 === 0) ring(p, r * 0.62, INK, 3);
      const moon = p.clone().add(new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(2 * r)).normalize();
      ring(moon, 0.016, INK, 3);
    }
    for (let k = 0; k < 6; k++) {
      const dot = p.clone().add(new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.5)).normalize();
      ring(dot, 0.0045, INK, 6);
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}
