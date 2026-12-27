// Writes the screenshot jobs for tools/clocks/shot.mjs: node tools/gearworks/jobs.mjs <out dir> [id ...]
import { writeFileSync } from 'node:fs';
const ALL = ['qiyi-speed-gear-cube', 'hellocube-gear-cube-extreme', 'qiyi-crazy-gear-cube', 'lanlan-geary-cube', 'timur-gear-cube-extreme', 'qiyi-2x2-gear-cube', 'qiyi-gear-ball', 'sam-gear-orbit-cube', 'sam-gear-orbit-city-cube'];
const MID = { 'timur-gear-cube-extreme': 'UFR', 'qiyi-2x2-gear-cube': 'U', 'qiyi-gear-ball': 'U', 'hellocube-gear-cube-extreme': 'R', 'sam-gear-orbit-city-cube': 'F' };
const [out, ...ids] = process.argv.slice(2);
for (const [i, group] of [0, 1, 2].map((k) => (ids.length ? ids : ALL).filter((_, j) => j % 3 === k)).entries()) {
  writeFileSync(`${out}/job${i}.json`, JSON.stringify(group.map((id) => ({
    url: `/?puzzle=${id}`, w: 1280, h: 820, load: 1500,
    steps: [
      { js: 'new Promise(r => { const t = setInterval(() => { if (window.gearworks) { clearInterval(t); setTimeout(() => r(gearworks.visuals.bodies.length), 400); } }, 100); setTimeout(() => r("never ready"), 40000); })' },
      { shot: `${id}-corner.png` },
      { js: `gearworks.animator.update = () => {}; gearworks.animator.pose({ name: '${MID[id] ?? 'R'}', n: 1 }, .5); 1` }, { wait: 300 }, { shot: `${id}-mid.png` },
      { js: `gearworks.animator.pose(null, 0); document.querySelector('[data-view="face"]').click(); 1` }, { wait: 1200 }, { shot: `${id}-face.png` },
    ],
  }))));
}
