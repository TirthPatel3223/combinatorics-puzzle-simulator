// Uses everything on the pages of the Gear Orbits, for tools/clocks/shot.mjs: node halvesjobs.mjs <out dir> - writes two.json, four.json, orbit.json and city.json
import { writeFileSync } from 'node:fs';
const check = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), out = {};
  for (let i = 0; i < 400 && !window.gearworks; i++) await sleep(50);
  const g = window.gearworks, idle = async () => { await sleep(50); for (let i = 0; i < 900 && g.busy; i++) await sleep(20); await sleep(50); };
  const solved = () => g.machine.isSolved(g.animator.state), off = () => [...document.querySelectorAll('[data-turn]:disabled')].map(b => b.textContent).join(' ');
  const text = (r) => $('[data-ref="' + r + '"]').textContent, reset = async () => { $('[data-action="reset"]').click(); await idle(); };
  $('[data-ref="speed"]').value = 2.5; $('[data-ref="speed"]').dispatchEvent(new Event('input'));
  out.buttons = [];
  for (const b of document.querySelectorAll('[data-turn]')) { b.click(); await idle(); const t = b.textContent, o = off(), s = text('status'); $('[data-action="undo"]').click(); await idle(); out.buttons.push(t + ': greyed [' + o + '] "' + s + '" undone ' + solved()); }
  $('[data-action="redo"]').click(); await idle(); out.redoWorks = !solved(); await reset();
  out.keys = [];
  for (const k of 'UDLRFB') { window.dispatchEvent(new KeyboardEvent('keydown', { key: k.toLowerCase() })); await idle(); out.keys.push(k + (solved() ? ' refused' : ' turned')); await reset(); }
  const alg = async (t) => { $('[data-ref="alg"]').value = t; $('[data-ref="algForm"]').requestSubmit(); const e = text('algError'); await idle(); return t + ' -> ' + (e || 'ok') + ', moves ' + text('count'); };
  const ex = $('[data-ref="alg"]').placeholder; out.alg = [await alg(ex)]; await reset();
  for (const t of ['F2', 'U', 'R U', 'R7', 'Q', '(R2)3']) { out.alg.push(await alg(t)); await reset(); }
  $('[data-action="scramble"]').click(); const t0 = performance.now(); await idle(); out.scrambleMs = Math.round(performance.now() - t0); out.scrambled = !solved(); out.status = text('status'); out.movesAfterScramble = text('count') + ' ' + text('history');
  out.views = [...document.querySelectorAll('[data-view]')].map(b => b.textContent).join();
  out.scrambleCard = [...document.querySelectorAll('section.card')].map(s => s.innerText.replace(/\\s+/g, ' ')).find(s => /scramble/i.test(s));
  await alg('(' + ex + ')8'); out.long = text('count'); return out; })()`;
const over = `JSON.stringify([document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(), p = e.parentElement?.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || s.visibility === 'hidden' || s.position === 'absolute' || s.position === 'fixed') return false; return (e.scrollWidth > e.clientWidth + 1 && !/auto|scroll/.test(s.overflowX) && s.display !== 'inline') || (p && (r.right > p.right + 1 || r.left < p.left - 1)); }).map(e => (e.className?.baseVal ?? e.className) || e.tagName).slice(0, 12)])`;
const view = (v) => `document.querySelector('[data-view="${v}"]').click(); 1`;
for (const [n, id, mid] of [['two', 'sam-gear-orbit-bandaged-2', 'U'], ['four', 'sam-gear-orbit-bandaged-4', 'F'], ['orbit', 'sam-gear-orbit-cube', 'F'], ['city', 'sam-gear-orbit-city-cube', 'U']]) writeFileSync(`${process.argv[2]}/${n}.json`, JSON.stringify([
  { url: `/?puzzle=${id}`, w: 1366, h: 900, load: 1500, steps: [
    { js: check }, { js: over }, { shot: `${n}-scrambled.png` },
    { js: `document.querySelector('.panel, #panel').scrollTo?.(0, 9999); document.querySelector('[data-ref="history"]').scrollIntoView(); 1` }, { wait: 300 }, { shot: `${n}-lower.png` },
    { js: `document.querySelector('[data-action="reset"]').click(); document.querySelector('[data-ref="labels"]').click(); ` + view('face') }, { wait: 1200 }, { shot: `${n}-face.png` },
    { js: view('edge') }, { wait: 1200 }, { shot: `${n}-edge.png` },
    { js: view('corner') + `; document.querySelector('[data-turn="R"]').click()` }, { wait: 1500 }, { move: [330, 520] }, { wait: 500 }, { shot: `${n}-locked.png` },
    { js: `document.querySelector('[data-action="reset"]').click(); gearworks.animator.update = () => {}; gearworks.animator.pose({ name: '${mid}', n: 1 }, .5); 1` }, { wait: 300 }, { shot: `${n}-mid.png` },
  ] },
  { url: `/?puzzle=${id}`, w: 390, h: 844, load: 2500, steps: [{ js: over }, { shot: `${n}-phone.png` }, { js: `document.querySelector('[data-action="scramble"]').click(); 1` }, { wait: 6500 }, { js: over }, { js: `document.querySelector('.actions').scrollIntoView(); 1` }, { wait: 400 }, { shot: `${n}-phone2.png` }] },
]));
