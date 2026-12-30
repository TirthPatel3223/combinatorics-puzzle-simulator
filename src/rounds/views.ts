import { viewsOf } from '../assorted/views';
import { cross, length } from '../puzzle/vec';
import type { ViewPreset } from '../render/scene';
import type { Spec } from './spec';

/** Whether every circle turns in one plane, so that all there is to see lies on the front. */
export const isFlat = ({ grips }: Pick<Spec, 'grips'>): boolean => grips.every((g) => length(cross(g.axis, grips[0].axis)) < 1e-6);

/** The views to choose from: the front alone on a flat puzzle, else the usual three. Library icons still show flat ones from the corner. */
export function roundViews(spec: Spec): Partial<Record<'front' | 'corner' | 'face' | 'edge', ViewPreset>> {
  const views = viewsOf(spec);
  return isFlat(spec) ? { front: views.face } : views;
}
