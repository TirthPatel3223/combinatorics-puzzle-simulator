/**
 * Two puzzles that the library lists but the site does not show yet (UNRELEASED_PUZZLE_TABS), and that the family modules
 * therefore leave out: the DianSheng 2x2 House (Circus) of src/assorted and the FanXin Pyraminx Mod V2 of src/remold.
 * They are exported here with the machinery of their families, unchanged, so that every library entry has an export. Their
 * engines are still being worked on: the figures of these two are those of the engine as it stands.
 */
import { ASSORTED } from '../../../../src/assorted/ids';
import { REMOLDS } from '../../../../src/remold/ids';
import type { AnyAdapter } from '../adapter';
import { puzzleOf } from './assorted-family';
import { remold } from './remold-family';

const HOUSE = 'diansheng-2x2-house-circus';
const WINDMILL = 'fanxin-pyraminx-v2';

const house: AnyAdapter = {
  id: HOUSE,
  title: ASSORTED.find((e) => e.id === HOUSE)!.title,
  app: 'assorted',
  get colours() {
    return puzzleOf(HOUSE).colours;
  },
  get tokens() {
    return puzzleOf(HOUSE).tokens;
  },
  get inverse() {
    return puzzleOf(HOUSE).inverse;
  },
  get notes() {
    return [...puzzleOf(HOUSE).notes, 'unreleased in the app: its engine may still change'];
  },
  solved: () => puzzleOf(HOUSE).solved(),
  apply: (state: never, token: string) => puzzleOf(HOUSE).apply(state, token),
  stickers: (state: never) => puzzleOf(HOUSE).stickers(state),
} as AnyAdapter;

const windmill: AnyAdapter = {
  id: WINDMILL,
  title: REMOLDS.find((e) => e.id === WINDMILL)!.title,
  app: 'remold',
  get colours() {
    return remold(WINDMILL).colours;
  },
  get tokens() {
    return remold(WINDMILL).tokens;
  },
  get inverse() {
    return remold(WINDMILL).inverse;
  },
  get notes() {
    return [...remold(WINDMILL).notes, 'unreleased in the app: its engine may still change'];
  },
  solved: () => remold(WINDMILL).solved(),
  apply: (state: never, token: string) => remold(WINDMILL).apply(state, token),
  stickers: (state: never) => remold(WINDMILL).stickers(state),
} as AnyAdapter;

export const adapters: AnyAdapter[] = [house, windmill];
