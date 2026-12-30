import type { RoundId } from './ids';
import { crossings } from './puzzles/arecibo';
import { twoCircles, wavyCircles } from './puzzles/circles';
import { eliac } from './puzzles/eliac';
import { geraniums } from './puzzles/geranium';
import { hexShaper } from './puzzles/hexshaper';
import { prints } from './puzzles/rings';
import { screwEnigma } from './puzzles/screw';
import { hungarianRings } from './puzzles/hungarian';
import { snowMystery } from './puzzles/snow';
import { superStar } from './puzzles/superstar';
import { ufo } from './puzzles/ufo';
import type { Spec } from './spec';

const ALL: Readonly<Record<RoundId, Omit<Spec, 'id'>>> = {
  'kanyon-2-circle-puzzle': twoCircles,
  'kanyon-wavy-2-circle-puzzle': wavyCircles,
  'verypuzzle-seven-star-ufo': ufo,
  'verypuzzle-mini-geranium': geraniums['mini-geranium'],
  'verypuzzle-pocket-geranium': geraniums['pocket-geranium'],
  'verypuzzle-geranium': geraniums['geranium-puzzle'],
  'verypuzzle-geranium-plus': geraniums['geranium-plus'],
  'verypuzzle-geranium-v': geraniums['geranium-v'],
  'verypuzzle-geranium-w': geraniums['geranium-w'],
  'verypuzzle-olympic-geranium': geraniums['olympic-geranium'],
  'verypuzzle-butterfly-geranium': geraniums['butterfly-geranium'],
  'verypuzzle-super-geranium': geraniums['super-geranium'],
  'verypuzzle-super-geranium-plus': geraniums['super-geranium-plus'],
  'verypuzzle-hex-shaper': hexShaper,
  'verypuzzle-eliac': eliac,
  'verypuzzle-snow-mystery': snowMystery,
  'verypuzzle-super-star': superStar,
  ...prints,
  'oskar-screw-enigma': screwEnigma,
  arecibo: crossings.arecibo,
  'arecibo-plus': crossings['arecibo-plus'],
  'rainbow-arecibo': crossings['rainbow-arecibo'],
  'rainbow-arecibo-plus': crossings['rainbow-arecibo-plus'],
  pyramium: crossings.pyramium,
  'verypuzzle-algol': crossings.algol,
  'hungarian-rings': hungarianRings,
};
export const specOf = (id: RoundId): Spec => ({ id, ...ALL[id] });
