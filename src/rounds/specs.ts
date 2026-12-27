import type { RoundId } from './ids';
import { twoCircles, wavyCircles } from './puzzles/circles';
import { ufo } from './puzzles/ufo';
import type { Spec } from './spec';

const ALL: Readonly<Record<RoundId, Omit<Spec, 'id'>>> = {
  'kanyon-2-circle-puzzle': twoCircles,
  'kanyon-wavy-2-circle-puzzle': wavyCircles,
  'verypuzzle-seven-star-ufo': ufo,
};
export const specOf = (id: RoundId): Spec => ({ id, ...ALL[id] });
