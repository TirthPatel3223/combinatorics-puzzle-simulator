import { type Vec3, cross, normalize } from '../puzzle/vec';
import type { ViewPreset } from '../render/scene';
import type { LookFrom, Spec } from './spec';

/** Looking from a direction, with `up` upwards on the screen. */
function from({ dir, up }: LookFrom): ViewPreset {
  const d = normalize(dir);
  const x: Vec3 = normalize(cross(up, d));
  return { rows: [[...x], [...cross(d, x)], [...d]], azimuth: 0, elevation: 0 };
}

/** Exactly three views, as on every puzzle. */
export const viewsOf = ({ views }: Pick<Spec, 'views'>): Record<'corner' | 'face' | 'edge', ViewPreset> => ({ corner: from(views.corner), face: from(views.face), edge: from(views.edge) });
