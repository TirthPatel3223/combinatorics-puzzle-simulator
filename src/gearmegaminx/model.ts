import type { Gear3Spec } from '../gear3/catalog';
import { type Gear3Model, buildGear3Model } from '../gear3/model';

/** The engine is the Gear Cube's (src/gear3); only the shape and the stickers are this puzzle's own. */
export const GEAR_MEGAMINX_SPEC: Gear3Spec = {
  id: 'lanlan-gear-megaminx',
  name: 'LanLan Gear Megaminx',
  shortName: 'Gear Megaminx',
  family: 'curved-mods',
  designer: 'Runchuan Lan',
  producer: 'LanLan',
  year: 2012,
  badge: 'Gears',
  shape: 'cube', // unused: the dodecahedron is built in render/pieces.ts
  allGeared: true,
  stickeredEdgeBases: true,
  supercubeCentres: true,
  hiddenGears: false,
  faceCount: 12,
  dimsLabel: 'Dodecahedron · 84 stickers (7 per face) · 12 gears',
  exampleAlg: "(R2 U2)3",
  summary: '',
};

export const GEAR_MEGAMINX_MODEL: Gear3Model = buildGear3Model(GEAR_MEGAMINX_SPEC);
