/**
 * public/favicons/masterball.svg from the solved 3D model, and the mixing numbers of docs/masterball.md (fit-out/masterball/mixing.txt).
 *   npx vitest run --config tools/masterball/vitest.config.ts tools/masterball/favicon.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { it } from 'vitest';
import { viewsOf } from '../../src/assorted/views';
import { INFO, VIEWS } from '../../src/masterball/config';
import { buildVisuals } from '../../src/masterball/render/meshes';
import { scramble } from '../../src/masterball/scramble';
import { PIECES, State, slotOf } from '../../src/masterball/state';
import { mulberry32 } from '../../src/shapemods/scramble';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('draws the favicon', () => {
  const { root, pieces } = buildVisuals();
  // The real hairline grooves would not show at this size: smaller pieces on a black ball.
  for (const child of [...root.children]) if (!(pieces as readonly unknown[]).includes(child)) root.remove(child);
  root.add(new Mesh(new SphereGeometry(0.985, 64, 48), new MeshBasicMaterial({ color: '#141416' })));
  for (const mesh of pieces) {
    mesh.geometry.computeBoundingSphere();
    const c = new Vector3().fromBufferAttribute(mesh.geometry.attributes.normal, 11 * 21 + 10);
    const flat = mesh.geometry.attributes.position;
    for (let i = 0; i < flat.count; i++) {
      const p = new Vector3().fromBufferAttribute(flat, i);
      const r = p.length();
      p.addScaledVector(c, -p.dot(c)).multiplyScalar(0.94);
      p.addScaledVector(c, Math.sqrt(Math.max(0, r * r - p.lengthSq())));
      flat.setXYZ(i, p.x, p.y, p.z);
    }
  }
  writeFileSync('public/favicons/masterball.svg', renderCornerFaviconSvg(root, INFO.name, viewsOf({ views: VIEWS }).corner, 'masterball solved corner'), 'utf-8');
});

it('measures the mixing', () => {
  const SEEDS = 2000;
  const lines = ['turns | partners parted | cap and band parted | neighbours in a layer still beside each other | pieces the other way up'];
  for (const turns of [8, 12, 16, 20, 24, 28, 32, 40, 60, 100]) {
    const n = [0, 0, 0, 0];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const state = State.solved();
      for (const t of scramble(mulberry32(seed), turns)) state.apply(t);
      const now = state.colors();
      for (const l of [0, 1]) for (let s = 0; s < 8; s++) {
        if (now[slotOf(l, s)] !== now[slotOf(3 - l, s)]) n[0]++;
        if (now[slotOf(0, s)] !== now[slotOf(1, s)]) n[1]++;
      }
      for (let i = 0; i < PIECES; i++) {
        const [a, b] = [state.slot(i), state.slot(slotOf(Math.floor(i / 8), (i % 8) + 1))];
        if (Math.floor(a / 8) === Math.floor(b / 8) && [1, 7].includes((((b - a) % 8) + 8) % 8)) n[2]++;
        if (Math.floor(a / 8) !== Math.floor(i / 8)) n[3]++;
      }
    }
    lines.push([turns, n[0] / SEEDS / 16, n[1] / SEEDS / 16, n[2] / SEEDS / 32, n[3] / SEEDS / 32].map((x, i) => (i ? x.toFixed(3) : x)).join(' | '));
  }
  lines.push(`chance | ${(14 / 15).toFixed(3)} | ${(7 / 8).toFixed(3)} | ${(2 / 15).toFixed(3)} | 0.500`);
  mkdirSync('fit-out/masterball', { recursive: true });
  writeFileSync('fit-out/masterball/mixing.txt', lines.join('\n'));
});
