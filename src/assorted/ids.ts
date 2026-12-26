/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface AssortedEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'face' | 'corner' | 'curvy' | 'hybrid' | 'shape' | 'mixup';
  readonly subGroup: string;
  readonly subGroupId?: 'eighth-turns';
  readonly badge: string;
}

export const ASSORTED = [
  { id: 'dayan-bermuda-cube-mercury', title: 'DaYan Bermuda Cube - Mercury', subtitle: 'One triangle opposite a Fisher face · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-venus', title: 'DaYan Bermuda Cube - Venus', subtitle: 'Two triangles on opposite faces · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-earth', title: 'DaYan Bermuda Cube - Earth', subtitle: 'Two triangles and a Fisher face · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-mars', title: 'DaYan Bermuda Cube - Mars', subtitle: 'Three triangles · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-jupiter', title: 'DaYan Bermuda Cube - Jupiter', subtitle: 'Three triangles, one along an edge · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-saturn', title: 'DaYan Bermuda Cube - Saturn', subtitle: 'Four triangles, two along edges · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-uranus', title: 'DaYan Bermuda Cube - Uranus', subtitle: 'Four triangles · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-neptune', title: 'DaYan Bermuda Cube - Neptune', subtitle: 'Three triangles · layers lock at 45°', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-barrel', title: 'DaYan Bermuda Barrel', subtitle: 'Eight-sided 3×3×3 with one triangle', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-house-i', title: 'DaYan Bermuda House I', subtitle: 'Gabled 3×3×3 with a chimney, triangle along the eaves', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-house-ii', title: 'DaYan Bermuda House II', subtitle: 'Gabled 3×3×3 with a chimney, triangle towards a corner', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-sunflower', title: 'DaYan Bermuda Sunflower', subtitle: 'Eight-pointed star 3×3×3 with one triangle', category: 'mixup', subGroup: '45° Face Turns', subGroupId: 'eighth-turns', badge: 'Shape-shifting' },
  { id: 'tornado-wheel-cube', title: 'Tornado Wheel Cube', subtitle: 'Calvin’s Puzzle · wheels that hold the corners until they line up', category: 'corner', subGroup: 'Spherical-Cut Corner-Turners', badge: 'Wheels' },
  { id: 'lantern-wheel-cube', title: 'Lantern Wheel Cube', subtitle: 'Calvin’s Puzzle · four wheels with two whole leaves', category: 'corner', subGroup: 'Spherical-Cut Corner-Turners', badge: 'Wheels' },
  { id: 'multi-star-wheel-cube', title: 'Multi-Star Wheel Cube', subtitle: 'Calvin’s Puzzle · eight corners and a wheel on every face', category: 'corner', subGroup: 'Spherical-Cut Corner-Turners', badge: 'Wheels' },
  { id: 'moyu-wheel-of-time', title: 'MoYu Wheel of Time', subtitle: 'A 3×3 with a wheel standing out of every face', category: 'face', subGroup: '3×3 & Super 3×3', badge: 'Wheels' },
  { id: 'moyu-axis-time-wheel', title: 'MoYu Axis Time Wheel', subtitle: 'The Time Wheel turned 60° in its cube · changes shape', category: 'shape', subGroup: 'Fisher, Windmill & Axis Mods', badge: 'Axis' },
  { id: 'moyu-fisher-time-wheel', title: 'MoYu Fisher Time Wheel', subtitle: 'The Time Wheel turned 45° in its cube · changes shape', category: 'shape', subGroup: 'Fisher, Windmill & Axis Mods', badge: 'Fisher' },
] as const satisfies readonly AssortedEntry[];

export type AssortedId = (typeof ASSORTED)[number]['id'];

export const isAssortedId = (id: string | null): id is AssortedId => ASSORTED.some((p) => p.id === id);
