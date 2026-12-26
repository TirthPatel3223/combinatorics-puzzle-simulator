/**
 * Plays every puzzle in a headless browser: node tools/tetra/play.mjs <base url> <out dir> <id ...>
 * Types the example, clicks every button for a part, clicks a piece, scrambles, undoes it all, and reads the page's width at
 * 1280 and 390 px. Prints one line of readings per puzzle.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base, out, ...ids] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const HELP = `
  const T = () => window.tetra, $ = (a) => document.querySelector(a), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, ms) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await nap(60); } return true; };
  const idle = () => until(() => !T().busy, 200000);
  const text = (ref) => $('[data-ref="' + ref + '"]').textContent.trim();
  const wide = () => document.documentElement.scrollWidth - innerWidth;`;
const run = (body) => `(async () => { ${HELP} ${body} })()`;
const steps = (id) => [
  { js: run(`const t = performance.now(); const ok = await until(() => T(), 280000); const s = $('[data-ref="speed"]'); s.value = '2.5'; s.dispatchEvent(new Event('input', { bubbles: true })); return { ready: ok, ms: Math.round(performance.now() - t), wide: wide(), views: [...document.querySelectorAll('[data-view]')].map((b) => b.textContent.trim()).join('/'), status: text('status') };`) },
  { js: run(`const i = $('#alg-input'); i.value = i.placeholder; i.form.requestSubmit(); await nap(100); await idle(); const e = $('[data-ref="algError"]'); const a = { example: i.placeholder, error: e.hidden ? '' : e.textContent, count: text('count'), status: text('status') }; $('[data-action="reset"]').click(); let n = 0; for (const b of document.querySelectorAll('[data-grip]')) { const c = Number(text('count')); b.click(); await idle(); if (Number(text('count')) > c) n++; } return { ...a, buttons: n + ' of ' + document.querySelectorAll('[data-grip]').length }; `) },
  { js: run(`$('[data-action="reset"]').click(); await nap(80); return text('status');`) },
  { move: [400, 330] }, { wait: 250 }, { click: [400, 330] }, { wait: 500 },
  { js: run(`await idle(); return { clicked: text('count') };`) },
  { js: run(`$('[data-action="reset"]').click(); $('[data-action="scramble"]').click(); await nap(150); const ok = await until(() => !$('[data-action="undo"]').disabled, 280000); await idle(); return { scramble: ok, length: $('[data-ref="scrambleText"]').textContent.trim().split(/\\s+/).length, count: text('count'), status: text('status') };`) },
  { shot: `${id}.scrambled.png` },
  { js: run(`const u = $('[data-action="undo"]'); let n = 0; while (!u.disabled && n < 400) { u.click(); n++; if (n % 12 === 0) await idle(); } await idle(); return { undone: n, status: text('status'), solved: T().state.isSolved() };`) },
  { size: [390, 844] }, { wait: 700 }, { js: run(`return { wide390: wide() };`) }, { shot: `${id}.phone.png` },
];
const lanes = Number(process.env.LANES ?? 4);
await Promise.all(Array.from({ length: Math.min(lanes, ids.length) }, async (_, lane) => {
  const file = `${out}/play${lane}.json`;
  writeFileSync(file, JSON.stringify(ids.filter((_, i) => i % lanes === lane).map((id) => ({ url: `?puzzle=${id}`, w: 1280, h: 820, load: 300, steps: steps(id) }))));
  await new Promise((done) => spawn(process.execPath, ['tools/tetra/shot.mjs', base, out, file], { stdio: 'inherit' }).on('exit', done));
}));
