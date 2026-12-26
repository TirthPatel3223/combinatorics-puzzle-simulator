/** Prints the layouts as JSON for the Python tools: node tools/clocks/layouts.mjs */
import * as L from '../../src/clocks/layouts.ts';
const all = {
  'qiyi-magnetic-clock': L.square(3), 'cube4you-3x3-clock-plus': L.checkerboard(3), 'cube4you-4x4-clock': L.square(4), 'cube4you-5x5-clock': L.square(5),
  'cube4you-5x5-clock-plus': L.checkerboard(4), 'cube4you-6x6-clock': L.square(6), 'cube4you-7x7-clock': L.square(7), 'cube4you-7x7-plus-clock': L.checkerboard(5),
  'cube4you-8x8-clock': L.square(8), 'cube4you-8x8-maze-clock': L.square(8), 'cube4you-maze-4x4-clock': L.square(4), 'cube4you-4x4-uni-wheel-clock': L.square(4, false),
  'cube4you-5x5-uni-wheel-clock': L.square(5, false), 'cube4you-6x6-uni-wheel-clock': L.checkerboard(4, false),
  'cube4you-clock-21': L.clock21(), 'cube4you-hexagram-13-clock': L.hexagram13(),
  'cube4you-hexagram-19-clock': L.hexagon(3, true), 'cube4you-hexagram-19-uni-wheel-clock': L.hexagon(3, true), 'cube4you-hexagram-22-clock': L.triangular([4, 5, 4, 5, 4]),
  'cube4you-hexagram-37-clock': L.hexagon(4, false), 'cube4you-triangle-10-clock': L.triangular([1, 2, 3, 4]), 'qiyi-triangle-clock': L.star(3),
  'cube4you-pentagon-clock': L.pentagon(), 'qiyi-pentagram-clock': L.star(5),
};
console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, mesh: L.meshOf(v) }]))));
