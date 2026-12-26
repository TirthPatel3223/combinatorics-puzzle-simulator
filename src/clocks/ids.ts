/** The clocks as the library lists them. Kept apart from specs.ts, which only loads with a clock. */

export interface ClockEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'clocks';
  readonly subGroup: 'Square Clocks' | 'Plus Clocks' | 'Maze Clocks' | 'Uni-Wheel Clocks' | 'Hexagon & Star Clocks' | 'Triangle & Pentagon Clocks';
  readonly badge: string;
}

const e = <Id extends string>(id: Id, title: string, subtitle: string, subGroup: ClockEntry['subGroup'], badge: string) => ({ id, title, subtitle, category: 'clocks' as const, subGroup, badge });

export const CLOCKS = [
  e('qiyi-magnetic-clock', 'QiYi Magnetic Clock', "Rubik's Clock · 9 dials a side, 4 pins, 4 wheels · 14 independent clocks", 'Square Clocks', '3×3'),
  e('cube4you-4x4-clock', 'Cube4You 4×4 Clock', '16 dials a side, 9 pins, 4 wheels · 28 independent clocks', 'Square Clocks', '4×4'),
  e('cube4you-5x5-clock', 'Cube4You 5×5 Clock', '25 dials a side, 16 pins, 4 wheels · 46 independent clocks', 'Square Clocks', '5×5'),
  e('cube4you-6x6-clock', 'Cube4You 6×6 Clock', '36 dials a side, 25 pins, 4 wheels · 68 independent clocks', 'Square Clocks', '6×6'),
  e('cube4you-7x7-clock', 'Cube4You 7×7 Clock', '49 dials a side, 36 pins, 4 wheels · 94 independent clocks', 'Square Clocks', '7×7'),
  e('cube4you-8x8-clock', 'Cube4You 8×8 Clock', '64 dials a side, 49 pins, 4 wheels · 124 independent clocks', 'Square Clocks', '8×8'),
  e('cube4you-clock-21', 'Cube4You Clock-21', '3×3 with three more dials at each corner · 21 dials a side, 12 pins, 4 wheels · 30 independent clocks', 'Square Clocks', '21 dials'),
  e('cube4you-3x3-clock-plus', 'Cube4You 3×3 Clock Plus', 'Zhanqiang Li · 3×3 with four dials between · 13 dials a side, 12 pins, 4 wheels', 'Plus Clocks', '3×3+'),
  e('cube4you-5x5-clock-plus', 'Cube4You 5×5 Clock Plus', '4×4 with nine dials between · 25 dials a side, 24 pins, 4 wheels', 'Plus Clocks', '5×5+'),
  e('cube4you-7x7-plus-clock', 'Cube4You 7×7 Clock Plus', '5×5 with sixteen dials between · 41 dials a side, 40 pins, 4 wheels', 'Plus Clocks', '7×7+'),
  e('cube4you-maze-4x4-clock', 'Cube4You Maze 4×4 Clock', 'A line instead of hands: join it up on both sides · 16 dials a side, 9 pins', 'Maze Clocks', '4×4 maze'),
  e('cube4you-8x8-maze-clock', 'Cube4You 8×8 Maze Clock', 'A line through all 64 dials instead of hands · 49 pins, 4 wheels', 'Maze Clocks', '8×8 maze'),
  e('cube4you-4x4-uni-wheel-clock', 'Cube4You 4×4 Uni-Wheel Clock', 'Unicycle · 4×4 without corners, driven by one wheel · 12 dials a side, 9 pins', 'Uni-Wheel Clocks', 'One wheel'),
  e('cube4you-5x5-uni-wheel-clock', 'Cube4You 5×5 Uni-Wheel Clock', 'Unicycle · 5×5 without corners, driven by one wheel · 21 dials a side, 16 pins', 'Uni-Wheel Clocks', 'One wheel'),
  e('cube4you-6x6-uni-wheel-clock', 'Cube4You 6×6 Uni-Wheel Clock', 'Unicycle · 24 dials a side set like a checkerboard, 21 pins, one wheel', 'Uni-Wheel Clocks', 'One wheel'),
  e('cube4you-hexagram-19-uni-wheel-clock', 'Cube4You Hexagram-19 Uni-Wheel Clock', 'Unicycle · 19 dials a side in a hexagon, 24 pins, one wheel', 'Uni-Wheel Clocks', 'One wheel'),
  e('cube4you-hexagram-13-clock', 'Cube4You Hexagram-13 Clock', 'Six-pointed star · 13 dials a side, 9 pins, 6 wheels', 'Hexagon & Star Clocks', '13 dials'),
  e('cube4you-hexagram-19-clock', 'Cube4You Hexagram-19 Clock', 'Hexagon · 19 dials a side, 24 pins, 6 wheels', 'Hexagon & Star Clocks', '19 dials'),
  e('cube4you-hexagram-22-clock', 'Cube4You Hexagram-22 Clock', 'Five rows of 4 and 5 · 22 dials a side, 28 pins, 4 wheels', 'Hexagon & Star Clocks', '22 dials'),
  e('cube4you-hexagram-37-clock', 'Cube4You Hexagram-37 Clock', 'Hexagon · 37 dials a side, 54 pins, 6 wheels', 'Hexagon & Star Clocks', '37 dials'),
  e('qiyi-pentagram-clock', 'QiYi Pentagram Clock', 'Magnetic · 10 dials a side in a star, 5 pins, 5 wheels', 'Hexagon & Star Clocks', '10 dials'),
  e('qiyi-triangle-clock', 'QiYi Triangle Clock', 'Magnetic · 6 dials a side, 3 pins, 3 wheels · the smallest of the clocks', 'Triangle & Pentagon Clocks', '6 dials'),
  e('cube4you-triangle-10-clock', 'Cube4You Triangle-10 Clock', 'Rows of 1, 2, 3 and 4 · 10 dials a side, 9 pins, 3 wheels', 'Triangle & Pentagon Clocks', '10 dials'),
  e('cube4you-pentagon-clock', 'Cube4You Pentagon Clock', 'Every pin joins just two dials · 16 dials a side, 20 pins, 5 wheels', 'Triangle & Pentagon Clocks', '16 dials'),
] satisfies readonly ClockEntry[];

export type ClockId = (typeof CLOCKS)[number]['id'];

export const isClockId = (id: string | null): id is ClockId => CLOCKS.some((p) => p.id === id);
