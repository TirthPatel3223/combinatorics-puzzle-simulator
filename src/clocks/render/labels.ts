/** Floating names of the pins and wheels, on whichever side is seen. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { pinName, wheelName } from '../notation';
import type { Clock } from '../state';
import type { ClockModel } from './meshes';

export class ClockLabels {
  private readonly pins: CSS2DObject[];
  private readonly wheels: CSS2DObject[];
  private readonly eye = new THREE.Vector3();
  private shown = false;

  constructor(private readonly model: ClockModel) {
    const { spec, root } = model;
    const label = (text: string, extra = '') => {
      const el = document.createElement('div');
      el.className = `part-label clock-label${extra}`;
      el.textContent = text;
      const o = new CSS2DObject(el);
      o.visible = false;
      root.add(o);
      return o;
    };
    this.pins = spec.pins.map(() => label(''));
    this.wheels = spec.wheels.map((_, w) => label(wheelName(spec, w), ' part-label--corner'));
  }

  setVisible(on: boolean): void {
    this.shown = on;
  }

  update(clock: Clock, camera: THREE.Camera): void {
    const { spec, root } = this.model;
    for (const o of [...this.pins, ...this.wheels]) o.visible = this.shown;
    if (!this.shown) return;
    const side = root.worldToLocal(this.eye.copy(camera.position)).z < 0 ? -1 : 1;
    this.pins.forEach((o, p) => {
      const out = clock.up[p] === side > 0;
      o.position.set(spec.pins[p][0], spec.pins[p][1], side * (spec.half + (out ? spec.reach : 0)));
      const name = pinName(spec, p, clock.flipped);
      if (o.element.textContent !== name) o.element.textContent = name;
    });
    this.wheels.forEach((o, w) => {
      const [x, y] = spec.dials[spec.wheels[w]];
      const k = 1 + 0.62 / Math.hypot(x, y);
      o.position.set(x * k, y * k, side * spec.half);
    });
  }
}
