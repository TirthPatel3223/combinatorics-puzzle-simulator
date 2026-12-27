import { type PuzzleTabId, isPuzzleTabReleased, puzzleHref } from './puzzleTabs';

/**
 * Puzzles that share one place in the library, because they are the same puzzle in another shape or make. The library
 * opens the first of them; a switch at the top of the panel leads to the others. Each keeps its own address.
 */
export interface PuzzleGroup {
  readonly title: string;
  readonly subtitle: string;
  readonly models: ReadonlyArray<{ readonly id: PuzzleTabId; readonly label: string; readonly title: string }>;
}

export const PUZZLE_GROUPS: readonly PuzzleGroup[] = [
  {
    title: 'Pyraminx',
    subtitle: 'Uwe Mèffert · tetrahedron, 4 corners and tips turning in thirds, 36 stickers · also as QiYi DNA and Dimension',
    models: [
      { id: 'pyraminx', label: 'Pyraminx', title: 'The ordinary Pyraminx' },
      { id: 'qiyi-dna-pyraminx', label: 'DNA', title: 'QiYi DNA Pyraminx: made of bars, without tips' },
      { id: 'qiyi-dimension-pyraminx', label: 'Dimension', title: 'QiYi Dimension Pyraminx: smoky clear plastic with outlines' },
    ],
  },
  {
    title: '5×5 Pyraminx',
    subtitle: "YuXin, Meffert's Professor · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 stickers",
    models: [
      { id: 'yuxin-5x5-pyraminx', label: 'YuXin', title: 'YuXin 5x5 Pyraminx, 2020' },
      { id: 'mefferts-professor-pyraminx', label: "Meffert's Professor", title: "Meffert's Professor Pyraminx, 2011" },
    ],
  },
  {
    title: '6×6 Pyraminx',
    subtitle: "ShengShou, Calvin's Royal · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 stickers",
    models: [
      { id: 'shengshou-6x6-pyraminx', label: 'ShengShou', title: 'ShengShou 6x6 Pyraminx, stickerless, 2025' },
      { id: 'timur-royal-pyraminx', label: "Calvin's Royal", title: "Calvin's Royal Pyraminx, with stickers, 2015" },
    ],
  },
  {
    title: "Jing's Pyraminx",
    subtitle: "Meffert's, QJ · Halpern-Meier tetrahedron, flat or curved, one deep cut on each of 4 axes · 14 pieces, 28 stickers",
    models: [
      { id: 'mefferts-flat-jing-pyraminx', label: 'Flat', title: "Meffert's Flat Jing's Pyraminx" },
      { id: 'qj-jing-pyraminx', label: 'Curved', title: "QJ Jing's Pyraminx, with puffed-up faces" },
    ],
  },
  {
    title: 'DaYan + MF8 Crazy Megaminx Plus',
    subtitle: 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune · Megaminxes with a circle on every face; the planet says which circles turn along · 182 pieces',
    models: [
      { id: 'dayan-crazy-megaminx-mercury', label: 'Mercury', title: 'Crazy Megaminx Plus Mercury: 2 circles turn with their face, 10 stay' },
      { id: 'dayan-crazy-megaminx-venus', label: 'Venus', title: 'Crazy Megaminx Plus Venus: 3 circles turn with their face, 9 stay' },
      { id: 'dayan-crazy-megaminx-earth', label: 'Earth', title: 'Crazy Megaminx Plus Earth: 4 circles turn with their face, 8 stay' },
      { id: 'dayan-crazy-megaminx-mars', label: 'Mars', title: 'Crazy Megaminx Plus Mars: 6 circles turn with their face, 6 stay' },
      { id: 'dayan-crazy-megaminx-jupiter', label: 'Jupiter', title: 'Crazy Megaminx Plus Jupiter: 2 circles stay, 10 turn with their face' },
      { id: 'dayan-crazy-megaminx-saturn', label: 'Saturn', title: 'Crazy Megaminx Plus Saturn: 6 circles stay, 6 turn with their face' },
      { id: 'dayan-crazy-megaminx-uranus', label: 'Uranus', title: 'Crazy Megaminx Plus Uranus: 4 circles stay, 8 turn with their face' },
      { id: 'dayan-crazy-megaminx-neptune', label: 'Neptune', title: 'Crazy Megaminx Plus Neptune: 6 circles stay, 6 turn with their face' },
    ],
  },
];

export const puzzleGroupOf = (id: string): PuzzleGroup | undefined => PUZZLE_GROUPS.find((g) => g.models.some((m) => m.id === id));

/** The switch between the models of a group, for the panel; empty for a puzzle of its own. */
export function modelSwitch(id: PuzzleTabId): string {
  const models = puzzleGroupOf(id)?.models.filter((m) => isPuzzleTabReleased(m.id)) ?? [];
  if (models.length < 2) return '';
  const link = (m: (typeof models)[number]) => `<a href="${puzzleHref(m.id)}" title="${m.title}"${m.id === id ? ' class="is-on" aria-current="page"' : ''}>${m.label}</a>`;
  return `<nav class="seg seg--models" aria-label="Model">${models.map(link).join('')}</nav>`;
}
