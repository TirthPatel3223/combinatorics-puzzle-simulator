import { afterEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../index.html?raw';
import { BANDAGED } from '../src/bandaged/ids';
import { CUBOID_CATALOG } from '../src/cuboids/catalog';
import { GEAR3_CATALOG } from '../src/gear3/catalog';
import { MIXUP_CATALOG } from '../src/mixup/catalog';
import { PRISMS } from '../src/prisms/ids';
import { GRID_MODS } from '../src/gridmods/ids';
import { SHAPE_MODS } from '../src/shapemods/ids';
import { REMOLDS } from '../src/remold/ids';
import { CUBEMODS } from '../src/cubemods/ids';
import { LIBRARY_CATEGORIES, PUZZLE_LIBRARY, activeLibraryEntry, filterPuzzleLibrary } from '../src/ui/puzzleLibrary';
import {
  PUZZLE_TABS,
  isPuzzleTabReleased,
  cuboidFaviconHref,
  faviconHref,
  gear3FaviconHref,
  mixupFaviconHref,
  puzzleFromUrl,
  puzzleHref,
  puzzleTabsHtml,
} from '../src/ui/puzzleTabs';

const FAVICONS = import.meta.glob<string>('../public/favicons/*.svg', { query: '?raw', import: 'default', eager: true });
const CUBOID_FAVICONS = import.meta.glob<string>('../public/favicons/cuboids/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const GEAR_FAVICONS = import.meta.glob<string>('../public/favicons/gears/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const MIXUP_FAVICONS = import.meta.glob<string>('../public/favicons/mixup/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The puzzles of src/remold in one sub-group of the library. */
const remolds = (subGroup: string) => REMOLDS.filter((p) => p.subGroup === subGroup).map((p) => p.id);

const from = (query: string) => puzzleFromUrl(new URLSearchParams(query));

describe('puzzle selector', () => {
  it('lists all 75 puzzle tabs, the Extreme first', () => {
    expect(PUZZLE_TABS.map((t) => t.label)).toEqual([
      'Tangram Cube Extreme',
      'Tangram Cube',
      'Curvy Copter Plus',
      'Curvy Copter',
      'Maltese Gear Cube',
      "David's Gear Cube",
      'Geared Mixup',
      'Gear Shift',
      'Bram & Oskar Gear 2×2',
      'Bram & Oskar Gear 2×2 Plus',
      'Gear 5×5×5',
      'Gear Cubes (3×3)',
      'CrazyBad 4×4×5',
      "Carl's Bubbloid 5×5×4",
      "Carl's Bubbloid 4×4×5",
      'DaYan Bagua Cube',
      'DaYan ShuangFeiYan',
      'DaYan BiYiNiao',
      'DaYan Gem Cube I',
      'DaYan Gem Cube II',
      'DaYan Gem Cube III',
      'DaYan Gem Cube IV',
      'DaYan Gem Cube V',
      'DaYan Gem Cube VI',
      'DaYan Gem Cube VII',
      'DaYan Gem Cube VIII',
      'DaYan Gem 9 Cube',
      'DaYan Gem 10 Cube',
      'MF8 Sun Cube',
      'MF8 Bandaged Sun Cube',
      'MF8 Sunminx',
      'AJ Bauhinia Dodecahedron II',
      'VeryPuzzle Clover Octahedron Fragmentation',
      'DianSheng Galaxy Dual Octahedron',
      'LanLan 4×4 Octahedron',
      'VeryPuzzle Clover Octahedron',
      'Eitan & LanLan Edge Turning Octahedron',
      'LimCube Hexagram Octahedron',
      'Timur Corner-Turning Gear Octahedron',
      "MF8 Heaven's Eyes",
      'MF8 Big Dipper',
      'MF8 Cullinan Cube',
      'XJ Tutt-Starminx',
      'MF8 Void Megaminx Pentultimate',
      'MF8 Void Master Pentultimate',
      'MF8 & Vergo Pentagram',
      'AJ 4x4 Curvy Dinominx',
      'LanLan Gear Megaminx',
      'MF8 Quantum Cube V1',
      'MF8 Quantum Cube V2',
      'MF8 Quantum Cube V3',
      'MF8 Quantum Cube V4',
      'MF8 Duo Axis Cube',
      'MF8 DeCETH Cube',
      'MF8 Elite Skewb Cube',
      'DaYan 7x7 Skewb',
      'MF8 Twins Skewb',
      'MF8 Skewby Copter Plus',
      'LimCube Skewby Copter Extreme',
      'LimCube Discrete Pyraminx',
      'LimCube 3x3 Dreidel',
      'MF8 Grilles II',
      'Pitcher Insanity Cube',
      'Galaxy Hexastar Prism',
      'LanLan Andromeda Cube',
      'LanLan Butterflower Cube',
      'LanLan Flower Copter',
      'LanLan Master Clover Cube',
      'AJ Clover Mastermorphix Plus',
      'LanLan Mosaic Cube',
      'LanLan Sunflower Cube',
      'YuXin Multi-Skewb Cube',
      'MFJS MeiLong Polaris Cube',
      'MFJS MeiLong Skewb Mixup I',
      'MFJS MeiLong Skewb Mixup II',
      'MFJS MeiLong Skewb Mixup III',
      'MoYu Puppet Cube I',
      'MoYu Puppet Cube II',
      'Kilominx',
      'Master Kilominx',
      'Elite Kilominx',
      '8×8 Kilominx',
      "Meffert's 4D8",
      'Pyraminx',
      'Master Pyraminx',
      'Lee Pyraminx II',
      'LimCube Trefoil Tetrahedron V1',
      'LimCube Trefoil Tetrahedron V2',
      'LimCube Trefoil Tetrahedron V3',
      "Meffert's Vulcano",
      'Z Magic Volcano',
      'QiYi DuoMo Cube',
      'ShengShou Q-Platypus V3',
      'DianSheng Carnation Tetrahedron',
      'HeShu Gear Pyraminx',
      'YuXin 5x5 Pyraminx',
      'Professor Pyraminx',
      'ShengShou 6x6 Pyraminx',
      'Royal Pyraminx',
      'Tetraminx (Mod)',
      'QiYi DNA Pyraminx',
      'QiYi Dimension Pyraminx',
      'QiYi Volcano Pyraminx',
      "Flat Jing's Pyraminx",
      "Jing's Pyraminx",
      'ShengShou Void Pyraminx',
      'QiYi Tori Pyraminx',
      'Face Obstructed Tetrahedron',
      'Pyraminx Duo',
      'MoYu Corner Twist Pyraminx',
      'MoYu Bead Pyraminx',
      'MoYu Boomerang Pyraminx',
      'MoYu Windmill Pyraminx',
      'MoYu Triangle Pyraminx',
      'MoYu Maple Leaf Pyraminx',
      'QiYi Coin Pyraminx',
      'YJ Petal Pyraminx',
      'Time Wheel Pyraminx',
      'QiYi Clover Pyraminx',
      'ZePuzzles Tricky Pyraminx',
      'LeFun Gemini Pyraminx',
      'Lee 3-Axis Mutabilis Pyraminx',
      'LanLan Star Pyraminx',
      'More Madness Pyraminx',
      'Megaminx',
      'Gigaminx',
      'Teraminx',
      'Petaminx',
      '1×1 Megaminx',
      'ShengShou Examinx',
      'ShengShou Zettaminx',
      'ShengShou Yottaminx',
      'ShengShou Ronnaminx',
      'Hanoiminx',
      'Void Hanoiminx',
      'MF8 Constrained Megaminx',
      'AJ Split Megaminx',
      'MF8 Multi Dodecahedron',
      'MF8 Skewby Multi Dodecahedron',
      'QJ Pyraminx Crystal',
      'MF8 Starminx I',
      'MF8 Starminx II',
      'MF8 Curvy Starminx',
      'Evgeniy Curvy Megaminx',
      'MFJS MeiLong Rediminx',
      'MF8 Bauhinia Rex Dodecahedron',
      'MF8 Bauhinia Ball',
      'MF8 Helicopter Dodecahedron',
      'MF8 Helicopter Ball',
      'YuXin Petal Dodecahedron',
      'VeryPuzzle Clover Dodecahedron',
      'Andromeda Dodecahedron',
      'Andromeda Dodecahedron Plus',
      'LanLan 12-Axis Dodecahedron',
      'Square-1',
      'Ji Camouflage 2×2×6 SQ2',
      '2×2 Time Machine',
      'MF8 Icosaminx',
      'MF8 Icosamate',
      'MF8 Regular Astrominx',
      'Evgeniy Icosahedron Standard',
      'Evgeniy Icosahedron Dogix',
      'Evgeniy Icosahedron Carousel',
      'YuXin 20-Axis Soccer Cube',
      "MF8 Eitan's Star",
      'MF8 Radiolarian',
      "MF8 Oskar's Icosaix",
      'YuXin Petal Icosahedron',
      'YuXin Petal Icosahedron Ultimate',
      'ShengShou 3-Layer Helicopter Icosahedron',
      'ShengShou 5-Layer Helicopter Icosahedron',
      'AJ Clover Icosahedron',
      'VeryPuzzle Clover Icosahedron D1',
      'XJ Curvy Rhombic Triacontahedron Plus',
      'VeryPuzzle Classical Tuttminx',
      'VeryPuzzle Speed Tuttminx',
      'VeryPuzzle Wandering Tuttminx',
      'VeryPuzzle Lovebird',
      'VeryPuzzle Void Tuttminx',
      'VeryPuzzle Truncated Icosidodecahedron',
      'VeryPuzzle Void Truncated Icosidodecahedron',
      'ZePuzzles Hexecontaminx',
      ...PRISMS.map((p) => p.title),
      'QiYi Magnetic Clock',
      'Cube4You 4×4 Clock',
      'Cube4You 5×5 Clock',
      'Cube4You 6×6 Clock',
      'Cube4You 7×7 Clock',
      'Cube4You 8×8 Clock',
      'Cube4You Clock-21',
      'Cube4You 3×3 Clock Plus',
      'Cube4You 5×5 Clock Plus',
      'Cube4You 7×7 Clock Plus',
      'Cube4You Maze 4×4 Clock',
      'Cube4You 8×8 Maze Clock',
      'Cube4You 4×4 Uni-Wheel Clock',
      'Cube4You 5×5 Uni-Wheel Clock',
      'Cube4You 6×6 Uni-Wheel Clock',
      'Cube4You Hexagram-19 Uni-Wheel Clock',
      'Cube4You Hexagram-13 Clock',
      'Cube4You Hexagram-19 Clock',
      'Cube4You Hexagram-22 Clock',
      'Cube4You Hexagram-37 Clock',
      'QiYi Pentagram Clock',
      'QiYi Triangle Clock',
      'Cube4You Triangle-10 Clock',
      'Cube4You Pentagon Clock',
      ...BANDAGED.map((p) => p.title),
      ...SHAPE_MODS.map((p) => p.title),
      ...GRID_MODS.map((p) => p.title),
      ...REMOLDS.map((p) => p.title),
      ...CUBEMODS.map((p) => p.title),
      'Cuboids',
      'Mixup Cubes',
    ]);
  });

  it('round-trips every tab through its link', () => {
    for (const t of PUZZLE_TABS) expect(from(puzzleHref(t.id).slice(1))).toBe(t.id);
    expect(puzzleHref('tangram-cube-extreme')).toBe('?puzzle=tangram-cube-extreme');
  });

  it('opens the landing page for a bare or unknown URL', () => {
    expect(from('')).toBeNull();
    expect(from('theme=dark')).toBeNull();
    expect(from('puzzle=nonsense')).toBeNull();
  });

  it('keeps old links working', () => {
    expect(from('puzzle=tangram')).toBe('tangram-cube-extreme');
    expect(from('variant=original')).toBe('tangram-cube');
    expect(from('puzzle=tangram&variant=original')).toBe('tangram-cube');
    expect(from('variant=extreme')).toBe('tangram-cube-extreme');
  });

  it('marks only the active tab as the current page', () => {
    const html = puzzleTabsHtml('curvy-copter');
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html).toMatch(/href="\?puzzle=curvy-copter" aria-current="page">Curvy Copter</);
  });

  it('gives every tab its own favicon (a face of that puzzle, generated by tools/favicons)', () => {
    const svgs = PUZZLE_TABS.map((t) => {
      const href = faviconHref(t.id);
      expect(href).toBe(`./favicons/${t.id}.svg`);
      const svg = FAVICONS[`../public/favicons/${t.id}.svg`];
      expect(svg, t.id).toBeTypeOf('string');
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64">/);
      const xmlLabel = t.label.replace(/&/g, '&amp;');
      expect(svg).toContain(`<title>${xmlLabel}</title>`);
      return svg;
    });
    expect(new Set(svgs).size).toBe(PUZZLE_TABS.length);
    expect(faviconHref('maltese-gear-cube', '/')).toBe('/favicons/maltese-gear-cube.svg');
    // index.html links the landing page's icon.
    expect(indexHtml).toContain('href="/favicons/home.svg"');
  });
});

describe('searchable puzzle library', () => {
  it('indexes all 186 unique puzzles with zero duplicates', () => {
    expect(PUZZLE_LIBRARY.length).toBe(186);
    expect(filterPuzzleLibrary('time machine', 'all').map((e) => e.id)).toEqual(['time-machine']);
    expect(filterPuzzleLibrary('square-1', 'shape').map((e) => e.id)).toEqual(['square-1', 'ji-2x2x6-sq2']);
    expect(filterPuzzleLibrary('square-1', 'shape').map((e) => e.id)).toEqual(['square-1', ...SHAPE_MODS.filter((p) => p.subGroup === 'Square-1').map((p) => p.id)]);
    expect(filterPuzzleLibrary('multi-skewb', 'corner').map((e) => e.id)).toEqual(['yuxin-multi-skewb-cube']);
    expect(filterPuzzleLibrary('grilles', 'hybrid').map((e) => e.id)).toEqual(['mf8-grilles-2']);
    expect(filterPuzzleLibrary('master clover', 'all').map((e) => e.id)).toEqual([
      'lanlan-master-clover-cube',
      'aj-clover-mastermorphix-plus',
    ]);
    expect(filterPuzzleLibrary('aj clover', 'all').map((e) => e.id)).toContain('aj-clover-mastermorphix-plus');
    expect(filterPuzzleLibrary('mosaic', 'corner').map((e) => e.id)).toEqual(['lanlan-mosaic-cube']);
    expect(filterPuzzleLibrary('bubbloid', 'corner').map((e) => e.id)).toEqual([
      'carls-bubbloid-5x5x4',
      'carls-bubbloid-4x4x5',
    ]);
    expect(filterPuzzleLibrary('deceth', 'all').map((e) => e.id)).toEqual(['mf8-deceth-cube']);
    // Shown in the top bar under the puzzle's name.
    expect(PUZZLE_LIBRARY.find((e) => e.id === 'mf8-deceth-cube')?.subGroup).toBe('Edge-Turning Cubes');
    expect(new Set(PUZZLE_LIBRARY.map((e) => e.id)).size).toBe(PUZZLE_LIBRARY.length);
    expect(filterPuzzleLibrary('butterflower', 'all').map((e) => e.id)).toEqual(['lanlan-butterflower-cube']);
    expect(filterPuzzleLibrary('flower copter', 'all').map((e) => e.id)).toContain('lanlan-flower-copter');
    expect(filterPuzzleLibrary('minh sanghsu', 'all').map((e) => e.id)).toEqual(['lanlan-flower-copter']);
    expect(filterPuzzleLibrary('shuangfeiyan', 'all').map((e) => e.id)).toEqual(['dayan-shuangfeiyan']);
    expect(filterPuzzleLibrary('biyiniao', 'all').map((e) => e.id)).toEqual(['dayan-biyiniao']);
    expect(filterPuzzleLibrary('bi yi niao', 'all').map((e) => e.id)).toEqual(['dayan-biyiniao']);
    // MoYu Puppet Cube I & II appear in search and library
    expect(filterPuzzleLibrary('puppet', 'all').map((e) => e.id)).toEqual([
      'moyu-puppet-cube-1',
      'moyu-puppet-cube-2',
    ]);
    // CrazyBad 4×4×5 routes cleanly to its dedicated app without duplicating inside Cuboids.
    const cbMatches = PUZZLE_LIBRARY.filter((e) => e.title.toLowerCase().includes('crazybad 4×4×5'));
    expect(cbMatches).toHaveLength(1);
    expect(cbMatches[0]!.href).toBe('?puzzle=crazybad-4x4x5');
    // Impossible non-EXT 3×5×7 is absent.
    expect(PUZZLE_LIBRARY.find((e) => e.cuboidId === '3x5x7')).toBeUndefined();
  });

  it('filters by search query (ASCII x or ×, designer, mechanic), category, and cuboid/gear sub-family', () => {
    expect(filterPuzzleLibrary('3x5x7', 'all').map((e) => e.cuboidId)).toEqual(['3x5x7-extended']);
    expect(filterPuzzleLibrary('3×5×7', 'all').map((e) => e.cuboidId)).toEqual(['3x5x7-extended']);
    expect(filterPuzzleLibrary('cube4you roadblock', 'all')).toHaveLength(4);
    expect(filterPuzzleLibrary('camouflage', 'all')).toHaveLength(3);
    expect(filterPuzzleLibrary('crossoid', 'all').map((e) => e.cuboidId)).toEqual(['3x3x5-crossoid', '3x3x5-super-crossoid']);
    expect(filterPuzzleLibrary('3x3x17', 'all').map((e) => e.cuboidId)).toEqual(['3x3x17-i', '3x3x17-ii']);
    // Gear puzzles: 2 existing (Maltese, David's) + 4 curved 3x3 mods + 6 standalone = 12
    expect(filterPuzzleLibrary('', 'gears')).toHaveLength(12);
    expect(filterPuzzleLibrary('', 'gears', 'curved-mods')).toHaveLength(4);
    expect(filterPuzzleLibrary('', 'gears', 'standalone-gears')).toHaveLength(8);
    expect(filterPuzzleLibrary('bram 2x2', 'gears').map((e) => e.id)).toEqual([
      'brams-gear-2x2',
      'brams-gear-2x2-plus',
    ]);
    expect(filterPuzzleLibrary('pull-apart', 'gears').map((e) => e.id)).toEqual(['gear-shift']);
    expect(filterPuzzleLibrary('gear 5x5', 'gears').map((e) => e.id)).toEqual(['gear-5x5']);
    // Cuboids
    expect(filterPuzzleLibrary('', 'cuboids')).toHaveLength(88);
    expect(filterPuzzleLibrary('', 'cuboids', 'cubes')).toHaveLength(20);
    expect(filterPuzzleLibrary('', 'cuboids', '2x2xN')).toHaveLength(5);
    expect(filterPuzzleLibrary('', 'cuboids', 'shifted')).toHaveLength(9);
    expect(filterPuzzleLibrary('', 'cuboids', 'extensions')).toHaveLength(10);
    // Mixup & 45° Cubes: 18 mixups (4 oskar + 4 edge-split + 4 plus + 1 30deg + 5 son-mum) + 8 face-turning 45° puzzles
    expect(filterPuzzleLibrary('', 'mixup')).toHaveLength(26);
    expect(filterPuzzleLibrary('', 'mixup', 'eighth-turns')).toHaveLength(8);
    expect(filterPuzzleLibrary('', 'cuboids', 'super')).toHaveLength(18);
    expect(filterPuzzleLibrary('witeden super', 'cuboids', 'super')).toHaveLength(9);
    expect(filterPuzzleLibrary('calvin', 'cuboids', 'super')).toHaveLength(9);
    // Mixup & 45° Cubes: 27 mixups (4 oskar + 4 edge-split + 4 plus + 1 30deg + 3 limcube4v4 + 5 limcube-master + 6 son-mum) + 7 face-turning 45° cubes
    // Mixup & 45° Cubes: 25 mixups (4 oskar + 4 edge-split + 4 plus + 1 30deg + 5 son-mum + 7 octahedral) + 7 face-turning 45° cubes
    expect(filterPuzzleLibrary('', 'mixup', 'octahedral')).toHaveLength(7);
    expect(filterPuzzleLibrary('octahedral mixup', 'all')).toHaveLength(7);
    // Mixup & 45° Cubes: 19 mixups (1 icosahedral + 4 oskar + 4 edge-split + 4 plus + 1 30deg + 5 son-mum) + 7 face-turning 45° cubes
    // Mixup & 45° Cubes: 18 mixups (4 oskar + 4 edge-split + 4 plus + 1 30deg + 5 son-mum) + 7 face-turning 45° cubes + Crucis Mixup
    expect(filterPuzzleLibrary('', 'mixup', 'oskar')).toHaveLength(4);
    expect(filterPuzzleLibrary('', 'mixup', 'edge-split')).toHaveLength(4);
    expect(filterPuzzleLibrary('', 'mixup', 'plus')).toHaveLength(4);
    expect(filterPuzzleLibrary('', 'mixup', '30deg')).toHaveLength(1);
    expect(filterPuzzleLibrary('', 'mixup', 'limcube4v4').map((e) => e.mixupId)).toEqual([
      'limcube-4x4-mixup-i',
      'limcube-4x4-mixup-iv',
      'limcube-4x4-mixup-ii',
    ]);
    expect(filterPuzzleLibrary('', 'mixup', 'limcube-master').map((e) => e.mixupId)).toEqual([
      'limcube-master-mixup-0',
      'limcube-master-mixup-i',
      'limcube-master-mixup-ii',
      'limcube-master-mixup-iii',
      'limcube-master-mixup-vii',
    ]);
    expect(filterPuzzleLibrary('', 'mixup', 'sonmum-hybrid').map((e) => e.mixupId)).toEqual(['son-mum-hybrid']);
    expect(filterPuzzleLibrary('master mixup vii', 'all').map((e) => e.mixupId)).toEqual(['limcube-master-mixup-vii']);
    expect(filterPuzzleLibrary('', 'mixup', 'icosahedral').map((e) => e.mixupId)).toEqual(['icosahedral-mixup']);
    expect(filterPuzzleLibrary('tuttminx', 'all').map((e) => e.id)).toEqual(expect.arrayContaining(['verypuzzle-classical-tuttminx', 'verypuzzle-lovebird']));
    expect(filterPuzzleLibrary('', 'mixup', 'sonmum-v1').map((e) => e.mixupId)).toEqual(['3x3-son-mum-v1', '4x4-son-mum-v1']);
    expect(filterPuzzleLibrary('', 'mixup', 'sonmum').map((e) => e.mixupId)).toEqual(['son-mum-v2', '4x4-son-mum-v2']);
    expect(filterPuzzleLibrary('', 'mixup', 'sonmum4-v3').map((e) => e.mixupId)).toEqual(['4x4-son-mum-v3']);
    expect(filterPuzzleLibrary('son-mum armbrust', 'mixup').map((e) => e.mixupId)).toEqual(['3x3-son-mum-v1', 'son-mum-v2']);
    expect(filterPuzzleLibrary('son-mum 4x4', 'mixup').map((e) => e.mixupId)).toEqual(['4x4-son-mum-v1', '4x4-son-mum-v2', '4x4-son-mum-v3', 'son-mum-hybrid']);
    expect(filterPuzzleLibrary('witeden edge-split', 'mixup')).toHaveLength(4);
  });

  it('lists every cube mod', () => {
    for (const { id } of CUBEMODS) expect(PUZZLE_LIBRARY.some((e) => e.id === id), id).toBe(true);
  });

  it('groups puzzles that turn and play alike, with no catch-all category', () => {
    const ids = (cat: Parameters<typeof filterPuzzleLibrary>[1]) => filterPuzzleLibrary('', cat).map((e) => e.id);
    const mods = (cat: string) => CUBEMODS.filter((p) => p.category === cat).map((p) => p.id);
    expect(ids('face')).toEqual([
      'kilominx',
      'master-kilominx',
      'elite-kilominx',
      'kilominx-8x8',
      'megaminx',
      'gigaminx',
      'teraminx',
      'petaminx',
      '1x1-megaminx',
      'shengshou-examinx',
      'shengshou-zettaminx',
      'shengshou-yottaminx',
      'shengshou-ronnaminx',
      'hanoiminx',
      'void-hanoiminx',
      'mf8-constrained-megaminx',
      'aj-split-megaminx',
      'mf8-multi-dodecahedron',
      'mf8-skewby-multi-dodecahedron',
      'pyraminx-crystal',
      'mf8-starminx-2',
      'mf8-curvy-starminx',
      'evgeniy-curvy-megaminx',
      'pillowed-hexaminx',
      ...remolds('Dodecahedra'),
      'mf8-sunminx',
      'mefferts-4d8',
      'yuxin-20-axis-soccer-cube',
      'mf8-eitans-star',
      'mf8-radiolarian',
      'mf8-oskars-icosaix',
      'verypuzzle-classical-tuttminx',
      'verypuzzle-speed-tuttminx',
      'verypuzzle-wandering-tuttminx',
      'verypuzzle-lovebird',
      'verypuzzle-void-tuttminx',
      'mf8-heavens-eyes',
      'mf8-big-dipper',
      'mf8-cullinan-cube',
      'xj-tutt-starminx',
      'mf8-void-megaminx-pentultimate',
      'mf8-void-master-pentultimate',
      'rhomdo-plus',
      ...PRISMS.filter((p) => p.category === 'face' && p.id !== 'rhomdo-plus').map((p) => p.id),
      ...remolds('3x3x3 Mods'),
      ...mods('face'),
    ]);
    expect(ids('corner')).toEqual([
      'pyraminx',
      'master-pyraminx',
      'mefferts-vulcano',
      'z-magic-volcano',
      'qiyi-duomo-cube',
      'shengshou-q-platypus-3',
      'heshu-gear-pyraminx',
      'yuxin-5x5-pyraminx',
      'mefferts-professor-pyraminx',
      'shengshou-6x6-pyraminx',
      'timur-royal-pyraminx',
      'mefferts-tetraminx-mod',
      'qiyi-dna-pyraminx',
      'qiyi-dimension-pyraminx',
      'qiyi-volcano-pyraminx',
      'mefferts-flat-jing-pyraminx',
      'qj-jing-pyraminx',
      'shengshou-void-pyraminx',
      'qiyi-tori-pyraminx',
      'kanyon-fot-face-obstructed-tetrahedron',
      'moyu-pyraminx-duo',
      'moyu-corner-twist-pyraminx',
      'moyu-bead-pyraminx',
      'moyu-boomerang-pyraminx',
      'moyu-windmill-pyraminx',
      'moyu-triangle-pyraminx',
      'moyu-maple-leaf-pyraminx',
      'qiyi-coin-pyraminx',
      'yj-petal-pyraminx',
      'calvins-time-wheel-pyraminx',
      'mf8-starminx-1',
      'meilong-rediminx',
      'mf8-bauhinia-rex-dodecahedron',
      'mf8-bauhinia-ball',
      'slim-pyraminx',
      'pyramonx',
      ...remolds('Pyraminxes'),
      'mf8-elite-skewb-cube',
      'dayan-7x7-skewb',
      'yuxin-multi-skewb-cube',
      'mfjs-meilong-polaris',
      'mfjs-meilong-skewb-mixup-1',
      'mfjs-meilong-skewb-mixup-2',
      'mfjs-meilong-skewb-mixup-3',
      'qiyi-corner-mastermorphix',
      'mfjs-container-cube',
      'golden-dodecahedron',
      ...remolds('Skewb Mods'),
      // Beside the other Skewb mods.
      'limcube-mixup-skewb-prism',
      'lanlan-mosaic-cube',
      'carls-bubbloid-5x5x4',
      'carls-bubbloid-4x4x5',
      'aj-bauhinia-dodecahedron-ii',
      'dayan-gem-4',
      'dayan-gem-5',
      'dayan-gem-8',
      'mf8-icosaminx',
      'mf8-icosamate',
      'mf8-regular-astrominx',
      'evgeniy-icosahedron-standard',
      'evgeniy-icosahedron-dogix',
      'evgeniy-icosahedron-carousel',
      'diansheng-dual-octahedron',
      'lanlan-4x4-octahedron',
      'mf8-vergo-pentagram',
      'aj-4x4-curvy-dinominx',
      'jumble-prism-1',
      'jumble-prism-2',
      'okamoto-lattice-cube',
      'qiyi-ivy-mastermorphix',
      ...remolds('Dino Mods'),
      ...remolds('Ivy and Rex Cubes'),
      ...remolds('4-Corner Cubes'),
      ...mods('corner').filter((id) => id !== 'limcube-mixup-skewb-prism'),
    ]);
    expect(ids('curvy')).toEqual([
      'curvy-copter-plus',
      'curvy-copter',
      'lanlan-master-clover-cube',
      'aj-clover-mastermorphix-plus',
      'mf8-deceth-cube',
      'lanlan-sunflower-cube',
      'clover-octahedron-fragmentation',
      'dayan-gem-1',
      'dayan-gem-9',
      'yuxin-petal-icosahedron',
      'yuxin-petal-icosahedron-ultimate',
      'shengshou-3-layer-helicopter-icosahedron',
      'shengshou-5-layer-helicopter-icosahedron',
      'aj-clover-icosahedron-12-color',
      'verypuzzle-clover-icosahedron-d1',
      'xj-curvy-face-turning-rhombic-triacontahedron-plus',
      'verypuzzle-truncated-icosidodecahedron',
      'verypuzzle-void-truncated-icosidodecahedron',
      'zepuzzles-hexecontaminx',
      'verypuzzle-clover-octahedron',
      'lanlan-edge-turning-octahedron',
      'mf8-helicopter-ball',
      'mf8-helicopter-dodecahedron',
      'yuxin-petal-dodecahedron',
      'verypuzzle-clover-dodecahedron',
      'andromeda-dodecahedron',
      'andromeda-dodecahedron-plus',
      'lanlan-12-axis-dodecahedron',
      ...mods('curvy'),
    ]);
    expect(ids('hybrid')).toEqual([
      'tangram-cube-extreme',
      'tangram-cube',
      'lanlan-flower-copter',
      'lanlan-butterflower-cube',
      'mf8-twins-skewb',
      'mf8-skewby-copter-plus',
      'limcube-skewby-copter-extreme',
      'limcube-fission-skewb',
      'limcube-3x3-dreidel',
      'mf8-grilles-2',
      ...mods('hybrid').filter((id) => id !== 'limcube-fission-skewb'),
      'time-machine',
      'dayan-gem-2',
      'dayan-gem-3',
      'dayan-gem-7',
      'dayan-gem-10',
      'limcube-hexagram-octahedron',
      'eitans-tricube',
    ]);
    expect(ids('tilted')).toEqual([
      'pitcher-insanity-cube',
      'galaxy-hexastar-prism',
      'lanlan-andromeda-cube',
      'dayan-shuangfeiyan',
      'dayan-biyiniao',
    ]);
    expect(ids('shape')).toEqual([
      'square-1',
      'ji-2x2x6-sq2',
      ...SHAPE_MODS.filter((p) => p.subGroup === 'Square-1').map((p) => p.id),
      'limcube-discrete-pyraminx',
      'lee-pyraminx-2',
      'limcube-trefoil-1',
      'limcube-trefoil-2',
      'limcube-trefoil-3',
      'diansheng-carnation-tetrahedron',
      'qiyi-clover-pyraminx',
      'zepuzzles-tricky-pyraminx',
      'lefun-gemini-pyraminx',
      'lee-3-axis-mutabilis-pyraminx',
      'lanlan-star-pyraminx',
      'mf8-oskar-more-madness-pyraminx',
      'mf8-duo-axis-cube',
      'troy-3d-star',
      'troy-truncated-3d-star',
      ...remolds('Shape Mods'),
      ...mods('shape'),
      'moyu-puppet-cube-1',
      'moyu-puppet-cube-2',
      'calvins-evil-twin-4x4',
      'devil-twin-5x5',
      'muscle-man',
    ]);
    expect(ids('clocks')).toEqual([
      'qiyi-magnetic-clock',
      'cube4you-4x4-clock',
      'cube4you-5x5-clock',
      'cube4you-6x6-clock',
      'cube4you-7x7-clock',
      'cube4you-8x8-clock',
      'cube4you-clock-21',
      'cube4you-3x3-clock-plus',
      'cube4you-5x5-clock-plus',
      'cube4you-7x7-plus-clock',
      'cube4you-maze-4x4-clock',
      'cube4you-8x8-maze-clock',
      'cube4you-4x4-uni-wheel-clock',
      'cube4you-5x5-uni-wheel-clock',
      'cube4you-6x6-uni-wheel-clock',
      'cube4you-hexagram-19-uni-wheel-clock',
      'cube4you-hexagram-13-clock',
      'cube4you-hexagram-19-clock',
      'cube4you-hexagram-22-clock',
      'cube4you-hexagram-37-clock',
      'qiyi-pentagram-clock',
      'qiyi-triangle-clock',
      'cube4you-triangle-10-clock',
      'cube4you-pentagon-clock',
      ...GRID_MODS.filter((p) => p.category === 'shape').map((p) => p.id),
    ]);
    // Every category is used and the library is listed category by category.
    const order = LIBRARY_CATEGORIES.map((c) => c.id);
    const seen = PUZZLE_LIBRARY.map((e) => order.indexOf(e.category));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    for (const c of LIBRARY_CATEGORIES) expect(ids(c.id).length, c.id).toBeGreaterThan(0);
  });

  it('resolves the active library entry from URL tab and cuboid/gear param', () => {
    expect(activeLibraryEntry('tangram-cube-extreme', new URLSearchParams()).id).toBe('tangram-cube-extreme');
    expect(activeLibraryEntry('crazybad-4x4x5', new URLSearchParams()).id).toBe('crazybad-4x4x5');
    expect(activeLibraryEntry('cuboids', new URLSearchParams('cuboid=2x2x7')).cuboidId).toBe('2x2x7');
    expect(activeLibraryEntry('cuboids', new URLSearchParams()).cuboidId).toBe('3x5x7-extended');
    expect(activeLibraryEntry('gear-3x3', new URLSearchParams('gear=gear-ball')).gear3Id).toBe('gear-ball');
    expect(activeLibraryEntry('gear-3x3', new URLSearchParams()).gear3Id).toBe('gear-ball');
    expect(activeLibraryEntry('gear-shift', new URLSearchParams()).id).toBe('gear-shift');
    expect(activeLibraryEntry('gear-5x5', new URLSearchParams()).id).toBe('gear-5x5');
    expect(activeLibraryEntry('mixup', new URLSearchParams('mixup=4x4-mixup-edge-split')).mixupId).toBe(
      '4x4-mixup-edge-split',
    );
    expect(activeLibraryEntry('mixup', new URLSearchParams()).mixupId).toBe('3x3-mixup');
  });

  it('gives every single cuboid in CUBOID_CATALOG its own unique scrambled 64×64 SVG favicon', () => {
    const svgs = CUBOID_CATALOG.map((spec) => {
      const expectedHref =
        spec.id === '4x4x5-crazybad'
          ? './favicons/crazybad-4x4x5.svg'
          : `./favicons/cuboids/${spec.id}.svg`;
      expect(cuboidFaviconHref(spec.id)).toBe(expectedHref);

      const svg = CUBOID_FAVICONS[`../public/favicons/cuboids/${spec.id}.svg`];
      expect(svg, spec.id).toBeTypeOf('string');
      expect(svg, spec.id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64">/);
      expect(svg, spec.id).toContain(`<title>${spec.name}</title>`);
      expect(svg, spec.id).toContain('fill="#141416"');
      const fills = new Set(
        Array.from(svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g), (m) => m[1]!.toLowerCase()).filter(
          (c) => c !== '#141416',
        ),
      );
      expect(fills.size, `${spec.id} scrambled color count`).toBeGreaterThanOrEqual(2);
      return svg;
    });
    expect(new Set(svgs).size).toBe(CUBOID_CATALOG.length);
  });

  it('gives every single 3×3 Gear Family model in GEAR3_CATALOG its own unique scrambled 64×64 SVG favicon', () => {
    const svgs = GEAR3_CATALOG.map((spec) => {
      expect(gear3FaviconHref(spec.id)).toBe(`./favicons/gears/${spec.id}.svg`);
      const svg = GEAR_FAVICONS[`../public/favicons/gears/${spec.id}.svg`];
      expect(svg, spec.id).toBeTypeOf('string');
      expect(svg, spec.id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64">/);
      expect(svg, spec.id).toContain(`<title>${spec.name}</title>`);
      expect(svg, spec.id).toContain('fill="#141416"');
      const fills = new Set(
        Array.from(svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g), (m) => m[1]!.toLowerCase()).filter(
          (c) => c !== '#141416',
        ),
      );
      // Monochrome crimson Gear Egg has 1 sticker color; all 16 other models show >= 2 scrambled colors
      const minColors = spec.id === 'gear-egg' ? 1 : 2;
      expect(fills.size, `${spec.id} scrambled color count`).toBeGreaterThanOrEqual(minColors);
      return svg;
    });
    expect(new Set(svgs).size).toBe(GEAR3_CATALOG.length);
  });

  it('gives every WitEden Mixup model in MIXUP_CATALOG its own unique 64×64 SVG favicon', () => {
    const svgs = MIXUP_CATALOG.map((spec) => {
      expect(mixupFaviconHref(spec.id)).toBe(`./favicons/mixup/${spec.id}.svg`);
      const svg = MIXUP_FAVICONS[`../public/favicons/mixup/${spec.id}.svg`];
      expect(svg, spec.id).toBeTypeOf('string');
      expect(svg, spec.id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64">/);
      const xmlName = spec.name.replace(/&/g, '&amp;');
      expect(svg, spec.id).toContain(`<title>${xmlName}</title>`);
      expect(svg, spec.id).toContain('fill="#141416"');
      const fills = new Set(
        Array.from(svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g), (m) => m[1]!.toLowerCase()).filter(
          (c) => c !== '#141416',
        ),
      );
      expect(fills.size, `${spec.id} solved corner color count`).toBeGreaterThanOrEqual(3);
      return svg;
    });
    expect(new Set(svgs).size).toBe(MIXUP_CATALOG.length);
  });
});

describe('unreleased puzzles stay off the production site', () => {
  const AJ = 'aj-clover-mastermorphix-plus';
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('shows AJ Clover on the production site (released)', () => {
    expect(isPuzzleTabReleased(AJ, false)).toBe(true);
    expect(isPuzzleTabReleased(AJ, true)).toBe(true);
  });

  it('keeps AJ Clover in the tab bar and the library in a production build', async () => {
    vi.stubEnv('PROD', true);
    vi.resetModules();
    const tabs = await import('../src/ui/puzzleTabs');
    const library = await import('../src/ui/puzzleLibrary');
    expect(tabs.PUZZLE_TABS.some((t) => t.id === AJ)).toBe(true);
    expect(library.PUZZLE_LIBRARY.some((e) => e.tabId === AJ)).toBe(true);
  });
});
