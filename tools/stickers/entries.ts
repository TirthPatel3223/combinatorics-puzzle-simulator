import { ALL_PUZZLES } from '../../src/ui/puzzleLibrary';

/** Every puzzle with an address of its own, variants too. */
export const ALL_ENTRIES = ALL_PUZZLES.map((e) => ({ id: e.id, title: e.title, href: e.href.slice(e.href.indexOf('?')) }));
