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
import { ROUNDS } from '../src/rounds/ids';
import { ASSORTED } from '../src/assorted/ids';
import { CUBEMODS } from '../src/cubemods/ids';
import { CLASSIFICATION, PLACEMENTS } from '../src/ui/classification';
import { PUZZLE_LIBRARY, activeLibraryEntry, filterPuzzleLibrary } from '../src/ui/puzzleLibrary';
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

const from = (query: string) => puzzleFromUrl(new URLSearchParams(query));

describe('puzzle selector', () => {
  it('lists all 80 puzzle tabs, the Extreme first', () => {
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
      'Timur Gear Skewb',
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
      "Calvin's Crazy Pyraminx",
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
      'Face-Turning Octahedron',
      'Master FTO',
      'Corner-Turning Octahedron',
      'Master CTO',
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
      'DaYan + MF8 Crazy Megaminx Plus: Mercury',
      'DaYan + MF8 Crazy Megaminx Plus: Venus',
      'DaYan + MF8 Crazy Megaminx Plus: Earth',
      'DaYan + MF8 Crazy Megaminx Plus: Mars',
      'DaYan + MF8 Crazy Megaminx Plus: Jupiter',
      'DaYan + MF8 Crazy Megaminx Plus: Saturn',
      'DaYan + MF8 Crazy Megaminx Plus: Uranus',
      'DaYan + MF8 Crazy Megaminx Plus: Neptune',
      'ShengShou Crazy Megaminx',
      "Calvin's Crazy Megaminx",
      'AJ Double Crazy Megaminx',
      'MF8 Triple-Crazy Megaminx',
      'MF8 Crazy Curvy Megaminx',
      'QJ Pyraminx Crystal',
      'MF8 Starminx I',
      'MF8 Starminx II',
      'MF8 Curvy Starminx',
      'Evgeniy Curvy Megaminx',
      'MFJS MeiLong Rediminx',
      'MF8 Bauhinia Rex Dodecahedron',
      'MF8 Bauhinia Ball',
      'VeryPuzzle Megaminx Ball C1',
      'MF8 Helicopter Dodecahedron',
      'MF8 Helicopter Ball',
      'YuXin Petal Dodecahedron',
      'VeryPuzzle Clover Dodecahedron',
      'Andromeda Dodecahedron',
      'Andromeda Dodecahedron Plus',
      'LanLan 12-Axis Dodecahedron',
      'Square-1',
      'Masterball',
      'Ji Camouflage 2×2×6 SQ2',
      '2×2 Time Machine',
      'OS Cube',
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
      'VeryPuzzle Rhombic Tuttminx',
      'VeryPuzzle Rhombic Tuttminx F1',
      'VeryPuzzle Rhombic Tuttminx F2',
      'VeryPuzzle Rhombic Tuttminx 66',
      'VeryPuzzle Giga Rhombic Tuttminx',
      'VeryPuzzle Tuttminx F2',
      'Rayminx (Gigatuttminx)',
      'VeryPuzzle Big Stingray',
      'VeryPuzzle Big Stingray F1',
      'VeryPuzzle Big Stingray F2',
      'VeryPuzzle Rhombic Triacontahedron F1',
      'VeryPuzzle Icosahedron Chaotic',
      'VeryPuzzle Icosahedron 77',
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
      'QiYi Speed Gear Cube',
      'HelloCube Gear Cube Extreme',
      'QiYi Crazy Gear Cube',
      'LanLan Geary Cube',
      'Timur Gear Cube Extreme',
      'QiYi 2×2 Gear Cube',
      'QiYi 2×2 Gear Ball',
      'Sam Gear Orbit Cube',
      'Sam Gear Orbit City Cube (½ Turn)',
      'Sam Gear Orbit Bandaged-2 Cube',
      'Sam Gear Orbit Bandaged-4 Cube',
      ...BANDAGED.map((p) => p.title),
      ...SHAPE_MODS.map((p) => p.title),
      ...GRID_MODS.map((p) => p.title),
      ...REMOLDS.map((p) => p.title),
      ...CUBEMODS.map((p) => p.title),
      ...ASSORTED.map((p) => p.title),
      ...ROUNDS.map((p) => p.title),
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
  /** What a search finds, as the names in the page address. */
  const found = (query: string, category?: Parameters<typeof filterPuzzleLibrary>[1], section?: string) => filterPuzzleLibrary(query, category, section).map((e) => e.mixupId ?? e.cuboidId ?? e.gear3Id ?? e.id);

  it('indexes every puzzle once', () => {
    expect(PUZZLE_LIBRARY.length).toBe(1027);
    expect(new Set(PUZZLE_LIBRARY.map((e) => e.id)).size).toBe(PUZZLE_LIBRARY.length);
    for (const { id } of [...ASSORTED, ...CUBEMODS, ...BANDAGED, ...PRISMS, ...GRID_MODS, ...SHAPE_MODS, ...REMOLDS]) expect(PUZZLE_LIBRARY.some((e) => e.id === id), id).toBe(true);
    // Shown in the top bar under the puzzle's name.
    expect(PUZZLE_LIBRARY.find((e) => e.id === 'mf8-deceth-cube')?.subGroup).toBe(PLACEMENTS.get('mf8-deceth-cube')?.subGroup);
  });

  it('finds puzzles by name, maker, size and mechanism', () => {
    expect(found('time machine')).toEqual(['time-machine', 'ji-sq1-time-machine']);
    expect(found('multi-skewb', 'skewbs')).toEqual(['yuxin-multi-skewb-cube']);
    expect(found('grilles')).toEqual(['mf8-grilles-2', 'mf8-grilles-i', 'mf8-crazy-grilles-i']);
    expect(found('master clover').sort()).toEqual(['aj-clover-mastermorphix-plus', 'lanlan-master-clover-cube']);
    expect(found('aj clover')).toContain('aj-clover-mastermorphix-plus');
    expect(found('mosaic')).toEqual(['lanlan-mosaic-cube']);
    expect(found('bubbloid').sort()).toEqual(['carls-bubbloid-4x4x5', 'carls-bubbloid-5x5x4']);
    expect(found('deceth')).toEqual(['mf8-deceth-cube']);
    expect(found('butterflower')).toEqual(['lanlan-butterflower-cube']);
    expect(found('flower copter')).toContain('lanlan-flower-copter');
    expect(found('bram 2x2', 'gears')).toEqual(['brams-gear-2x2', 'brams-gear-2x2-plus']);
    expect(found('pull-apart', 'gears')).toEqual(['gear-shift']);
    expect(found('gear 5x5', 'gears')).toEqual(['gear-5x5']);
    expect(found('witeden super', 'cuboids')).toHaveLength(9);
    expect(found('calvin super', 'cuboids', 'Super Cuboids (Turning Circles)')).toHaveLength(9);
    expect(found('octahedral mixup')).toEqual(expect.arrayContaining(['octahedral-mixup-1', 'mike-armbrust-octahedral-mixup', 'octahedral-mixup-30deg']));
    expect(found('limcube mixup ultimate')).toEqual(['limcube-3x3-mixup-ultimate']);
    expect(found('master mixup vii')).toEqual(['limcube-master-mixup-vii']);
    expect(found('tuttminx')).toEqual(expect.arrayContaining(['verypuzzle-classical-tuttminx', 'verypuzzle-lovebird']));
    expect(found('son-mum armbrust').sort()).toEqual(['3x3-son-mum-v1', 'son-mum-v2']);
    expect(found('son-mum 4x4').sort()).toEqual(['4x4-son-mum-v1', '4x4-son-mum-v2', '4x4-son-mum-v3', 'son-mum-hybrid']);
    expect(found('witeden edge-split')).toHaveLength(4);
    expect(found('square-1', 'square1')).toEqual(expect.arrayContaining(['square-1', 'kanyon-ghost-square-1']));
    expect(found('crazy megaminx mars')).toEqual(['dayan-crazy-megaminx-mercury']);
    expect(found('crazy megaminx').length).toBeGreaterThanOrEqual(6);
    expect(found('no such puzzle')).toEqual([]);
  });

  it('filters by category and by section', () => {
    // How many of what stands where is in tests/classification.test.ts.
    for (const c of CLASSIFICATION) {
      expect(found('', c.id)).toHaveLength(c.sections.reduce((n, s) => n + s.puzzles.length, 0));
      for (const s of c.sections) expect(found('', c.id, s.name), s.name).toHaveLength(s.puzzles.length);
    }
    expect(found('', 'cubes', '2×2×2 to 7×7×7')).toEqual(['2x2x2', '3x3x3', '4x4x4', '5x5x5', '6x6x6', '7x7x7']);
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

  it('hides the Circus House from a production build only', async () => {
    const CIRCUS = 'diansheng-2x2-house-circus';
    expect(PUZZLE_TABS.some((t) => t.id === CIRCUS)).toBe(true);
    vi.stubEnv('PROD', true);
    vi.resetModules();
    const tabs = await import('../src/ui/puzzleTabs');
    const library = await import('../src/ui/puzzleLibrary');
    expect(tabs.PUZZLE_TABS.some((t) => t.id === CIRCUS)).toBe(false);
    expect(tabs.puzzleFromUrl(new URLSearchParams(`puzzle=${CIRCUS}`))).toBe(null);
    expect(library.PUZZLE_LIBRARY.some((e) => e.id === CIRCUS || e.models?.includes(CIRCUS))).toBe(false);
  });
});
