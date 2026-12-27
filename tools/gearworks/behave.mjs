// Writes jobs for tools/clocks/shot.mjs that use every page: scramble, undo, algorithm, blocked turns, phone width. node behave.mjs <out dir>
import { writeFileSync } from 'node:fs';
const EX = { 'qiyi-speed-gear-cube': "R4 U2 R4' U2'", 'hellocube-gear-cube-extreme': "R2 U R2' U'", 'qiyi-crazy-gear-cube': "R2 U2 R2' U2'", 'lanlan-geary-cube': "R2 U2 F2'", 'timur-gear-cube-extreme': "UFR UFL' [UBR, DFR]", 'qiyi-2x2-gear-cube': "U3 R2' G4", 'qiyi-gear-ball': "U3 R2' G4", 'sam-gear-orbit-cube': "R U R' U'", 'sam-gear-orbit-city-cube': "R2 U R2' U'" };
const run = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const $ = (s) => document.querySelector(s); const out = {};
  for (let i = 0; i < 300 && !window.gearworks; i++) await sleep(50);
  const g = window.gearworks; const idle = async () => { for (let i = 0; i < 400 && g.busy; i++) await sleep(40); await sleep(120); };
  const solved = () => g.machine.isSolved(g.animator.state);
  $('[data-ref="speed"]').value = 2.5; $('[data-ref="speed"]').dispatchEvent(new Event('input'));
  $('[data-turn]').click(); await idle(); out.turned = !solved(); $('[data-action="undo"]').click(); await idle(); out.undone = solved();
  $('[data-ref="alg"]').value = EXAMPLE; $('[data-ref="algForm"]').requestSubmit(); out.err = $('[data-ref="algError"]').textContent; await idle(); out.moves = $('[data-ref="count"]').textContent;
  $('[data-action="reset"]').click(); await sleep(50); const t = performance.now(); $('[data-action="scramble"]').click(); await sleep(60); await idle(); out.scrambleMs = Math.round(performance.now() - t); out.scrambled = !solved(); out.listed = $('[data-ref="count"]').textContent;
  out.status = $('[data-ref="status"]').textContent; out.off = [...document.querySelectorAll('[data-turn]:disabled')].length; out.overflow = document.documentElement.scrollWidth - innerWidth; return out; })()`;
const ids = Object.keys(EX);
for (const i of [0, 1, 2]) writeFileSync(`${process.argv[2]}/behave${i}.json`, JSON.stringify(ids.filter((_, j) => j % 3 === i).map((id) => ({ url: `/?puzzle=${id}`, w: 1366, h: 800, load: 800, steps: [
  { js: run.replace('EXAMPLE', JSON.stringify(EX[id])) }, { shot: `${id}-scrambled.png` }, { size: [390, 844] }, { wait: 700 }, { js: `JSON.stringify([document.documentElement.scrollWidth, [...document.querySelectorAll('.panel *, #panel *')].filter(e => e.getBoundingClientRect().right > 391).length])` }, { shot: `${id}-phone.png` }] }))));
