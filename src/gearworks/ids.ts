/** The gear puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface GearworkEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

const e = <Id extends string>(id: Id, title: string, subtitle: string, badge: string) => ({ id, title, subtitle, badge });

export const GEARWORKS = [
  e('qiyi-speed-gear-cube', 'QiYi Speed Gear Cube', 'Gear Cube · 12 six-toothed edges · 180° turns that drive the middle layer', '3×3'),
  e('hellocube-gear-cube-extreme', 'HelloCube Gear Cube Extreme', 'Gear Cube with a plain middle layer · 8 geared edges · top and bottom turn by 90°', '3×3'),
  e('qiyi-crazy-gear-cube', 'QiYi Crazy Gear Cube', 'A Gear Cube turned by 60° about a body diagonal inside its cube', '3×3'),
  e('lanlan-geary-cube', 'LanLan Geary Cube', 'Oskar van Deventer · the gears are hidden inside · opposite faces turn together', '3×3'),
  e('timur-gear-cube-extreme', 'Timur Gear Cube Extreme', 'Timur Evbatyrov · 8 corners of nine teeth, 12 edges of eight · corner turns', 'Corners'),
  e('qiyi-2x2-gear-cube', 'QiYi 2×2 Gear Cube', 'Eight corner gears of nine and six teeth · pulls apart along three axes', '2×2'),
  e('qiyi-gear-ball', 'QiYi 2×2 Gear Ball', 'Four colours on a ball · eight gears of nine and six teeth', '2×2'),
  e('sam-gear-orbit-cube', 'Sam Gear Orbit Cube', "Calvin's Puzzle · 3×3×3 with 24 geared discs, each cut in quarters", '3×3'),
  e('sam-gear-orbit-city-cube', 'Sam Gear Orbit City Cube (½ Turn)', "Calvin's Puzzle · Gear Orbit with four split towers that block turns", '3×3'),
  e('sam-gear-orbit-bandaged-2', 'Sam Gear Orbit Bandaged-2 Cube', "Calvin's Puzzle · Gear Orbit with the discs of two opposite faces in halves · bandaged", '3×3'),
  e('sam-gear-orbit-bandaged-4', 'Sam Gear Orbit Bandaged-4 Cube', "Calvin's Puzzle · Gear Orbit with the discs of four faces in halves · bandaged", '3×3'),
] satisfies readonly GearworkEntry[];

export type GearworkId = (typeof GEARWORKS)[number]['id'];

export const isGearworkId = (id: string | null): id is GearworkId => GEARWORKS.some((p) => p.id === id);
