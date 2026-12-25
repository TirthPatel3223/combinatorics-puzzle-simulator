import type { ModelId, SunSpec } from '../spec';
import { BIG_DIPPER } from './big-dipper';
import { CULLINAN } from './cullinan';
import { HEAVENS_EYES } from './heavens-eyes';

export const SPECS: Readonly<Record<ModelId, SunSpec>> = {
  'heavens-eyes': HEAVENS_EYES,
  'big-dipper': BIG_DIPPER,
  cullinan: CULLINAN,
};
