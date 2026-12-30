/**
 * Checks the side panel of puzzles in a real browser:
 *   - every turn tile gets its picture;
 *   - the nudge shown for a turn has the axis and the direction in which the pieces then really turn;
 *   - a hovered part at the back comes into sight, and the puzzle goes back to where it was;
 *   - a scramble leaves the Moves card empty, and the buttons and clicks on the puzzle fill it.
 *
 *   node tools/panel/audit.mjs <out.json> [puzzle ids, * at the end for any ending] [--turns=6] [--part=1/4]
 *
 * PAGES sets how many puzzles are open at once, PORT the port of the server (give each run its own to run several).
 */
import { writeFileSync } from 'node:fs';
import { eachPuzzle } from '../stickers/pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const turns = Number(opt('turns', 6));
const [part, parts] = opt('part', '1/1').split('/').map(Number);

/** Runs in the page. */
const check = async (turns) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const until = async (ok, ms) => {
    for (const end = performance.now() + ms; performance.now() < end; await sleep(40)) if (ok()) return true;
    return ok();
  };
  const report = { problems: [], tiles: 0 };
  const bad = (s) => report.problems.push(s);
  const T = window.turnTiles;
  const S = window.__stage;
  const panel = document.getElementById('panel');
  const button = (a) => panel.querySelector(`.panel > .actions [data-action="${a}"]`);
  const chips = () => [...panel.querySelectorAll('[data-ref="history"] > *')].filter((e) => !e.classList.contains('history__empty') && !/is-undone|redo/.test(e.className)).map((e) => e.textContent);
  report.dials = !!panel.querySelector('[data-hours]');
  if (!T || !S) return { ...report, problems: ['no tiles module or stage'] };
  await until(() => T.tiles.length && T.tiles.every((t) => t.drawn), 9000);
  report.tiles = T.tiles.length;
  const seen = T.tiles.filter((t) => t.el.getClientRects().length);
  const blank = seen.filter((t) => !t.drawn).map((t) => t.name);
  if (blank.length) bad(`no picture: ${blank.join(' ')}`);
  if (!seen.length && button('scramble') && !report.dials) bad('no tiles');
  if (!button('scramble')) return report;
  const first = panel.querySelector('.card:not([data-ref="scrambleBox"])');
  if (button('scramble').getBoundingClientRect().bottom > first.getBoundingClientRect().top) bad('Scramble is not above the turns');
  if (panel.scrollWidth > panel.clientWidth + 1) bad('panel wider than its place');

  // What moves, and how it stands in the frame of the puzzle.
  const V = S.root.position.constructor;
  const M = S.root.matrixWorld.constructor;
  const Q = S.root.quaternion.constructor;
  const poses = () => {
    S.root.updateMatrixWorld(true);
    const back = S.root.matrixWorld.clone().invert();
    const list = [];
    S.root.traverse((o) => {
      if (!o.isMesh) return;
      const own = new M().multiplyMatrices(back, o.matrixWorld);
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) list.push(own.clone().multiply(new M().fromArray(o.instanceMatrix.array, 16 * i)));
      else list.push(own);
    });
    return list.map((m) => new Q().setFromRotationMatrix(m.extractRotation(m.clone())));
  };
  const reset = async () => {
    button('reset').click();
    // Some puzzles turn back piece by piece.
    for (let was = poses(), still = 0, i = 0; still < 3 && i < 80; i++) {
      // Frames, not time: with several pages open one can take long.
      await frame();
      await frame();
      await sleep(15);
      const now = poses();
      still = now.length === was.length && now.every((q, j) => Math.abs(q.dot(was[j])) > 0.999999) ? still + 1 : 0;
      was = now;
    }
  };
  for (let k = 0; k < seen.length; k += Math.max(1, Math.floor(seen.length / 12))) {
    const { main, name, el } = seen[k];
    main.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
    main.dispatchEvent(new PointerEvent('pointerenter'));
    await frame();
    await frame();
    if (!(await until(() => T.sight === null || T.sight > 0.29, 4000))) bad(`${name}: stays hidden (${T.sight.toFixed(2)})`);
    if (T.sight !== null) report.sights = (report.sights ?? 0) + 1;
    if (T.lean > 0.1) report.leans = (report.leans ?? 0) + 1;
    el.dispatchEvent(new PointerEvent('pointerleave'));
  }
  if (!(await until(() => T.lean < 0.01, 5000))) bad('the puzzle does not go back');
  const free = seen.filter((t) => t.el.querySelector('.mv:not(.is-blocked), .sq1-slash'));
  const step = Math.max(1, Math.floor(free.length / turns));
  let listed = 0;
  let clicked = 0;
  for (let k = 0; k < free.length && clicked < turns; k += step) {
    const tile = free[k];
    for (const b of [...tile.el.querySelectorAll('.mv, .sq1-slash')].slice(0, 2)) {
      if (b.disabled) continue;
      clicked++;
      await reset();
      b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
      if (b === tile.main) b.dispatchEvent(new PointerEvent('pointerenter'));
      await frame();
      await frame();
      await until(() => T.nudge, 500);
      const nudge = T.nudge;
      const from = poses();
      const before = chips().length;
      b.click();
      await sleep(0);
      const grew = chips().length > before;
      if (grew) listed++;
      let turned = null;
      const want = !nudge || nudge.way === 'half' ? null : nudge.way === 'cw' ? -1 : 1;
      const dot = (t) => t.axis.reduce((s, c, i) => s + c * nudge.axis[i], 0);
      const right = (f) => (want ? f * want > 0.97 : Math.abs(f) > 0.97);
      // Gears start sooner than the layer that drives them, so look on for a while.
      for (let i = 0; i < 40 && !(turned && (!nudge || i > 30 || turned.some((t) => right(dot(t))))); i++) {
        await frame();
        const now = poses();
        const count = new Map();
        for (let j = 0; j < from.length; j++) {
          const d = now[j].clone().multiply(from[j].clone().invert());
          if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
          const s = Math.hypot(d.x, d.y, d.z);
          if (s < 0.03) continue;
          const key = [d.x / s, d.y / s, d.z / s].map((c) => c.toFixed(1).replace('-0.0', '0.0')).join();
          const e = count.get(key) ?? { n: 0, axis: [d.x / s, d.y / s, d.z / s], angle: 2 * Math.asin(Math.min(1, s)) };
          e.n++;
          count.set(key, e);
        }
        if (count.size) turned = [...count.values()].sort((a, c) => c.n - a.n);
      }
      tile.el.dispatchEvent(new PointerEvent('pointerleave'));
      const name = b.dataset.code;
      if (grew && !turned) bad(`${name}: listed but nothing moved`);
      if (!grew && turned) bad(`${name}: moved but not listed`);
      if (!turned) continue;
      if (!nudge) {
        report.noNudge = (report.noNudge ?? 0) + 1;
        continue;
      }
      // The layer may carry gears that turn otherwise, or drive the opposite one: one of the common rotations has to fit.
      const fits = turned.map(dot);
      const best = fits.find(right);
      if (best === undefined) bad(`${name}: nudge ${nudge.way} ${nudge.axis.map((c) => c.toFixed(2))} but turned ${fits.slice(0, 5).map((f) => f.toFixed(2))}`);
      else if (fits.indexOf(best) > 0) (report.second ??= []).push(name);
    }
  }
  if (clicked && !listed) bad('no button is listed under Moves');
  report.listed = `${listed}/${clicked}`;

  // A scramble is not listed; what comes after it is.
  await reset();
  if (chips().length) bad('Moves not empty after Reset');
  button('scramble').click();
  const text = panel.querySelector('[data-ref="scrambleText"]');
  const playing = () => !text.childElementCount || text.querySelector('.is-ahead');
  if (!(await until(() => !playing(), 16000))) bad('the scramble did not end');
  if (chips().length) bad(`the scramble is listed under Moves: ${chips().length}`);
  await sleep(400);
  return report;
};
/** After the scramble: where on the canvas to click. */
const spots = `(() => { const r = document.querySelector('.stage-canvas').getBoundingClientRect(); return [[0,0],[-.12,.1],[.12,.1],[0,-.16],[-.2,0],[.2,0],[.05,.2]].map(([x,y]) => [r.x + r.width/2 + x*r.height, r.y + r.height/2 + y*r.height]); })()`;
const count = `[...document.querySelectorAll('#panel [data-ref="history"] > *')].filter((e) => !e.classList.contains('history__empty')).length`;

const all = [];
let index = 0;
/** Written after each puzzle, so that a run that is cut short still tells. */
const keep = (r) => {
  all.push(r);
  writeFileSync(out, JSON.stringify(all, null, 1));
};
await eachPuzzle(names, async (p, e) => {
  if (index++ % parts !== part - 1) return;
  const r = await p.js(`(${check})(${turns})`);
  if (r.error || !r.problems) return void keep({ id: e.id, problems: [`page: ${r.error}`] });
  if (await p.js(`!!document.querySelector('#panel [data-action="scramble"]')`) === true) {
    let hit = false;
    // Scrambled first, where a piece may be blocked, then solved.
    for (const again of [false, true]) {
    if (hit) break;
    if (again) {
      await p.js(`document.querySelector('#panel .panel > .actions [data-action="reset"], #panel .actions [data-action="reset"]').click()`);
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    const at = await p.js(count);
    for (const [x, y] of await p.js(spots)) {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      await new Promise((ok) => setTimeout(ok, 450));
      if ((await p.js(count)) > at) {
        hit = true;
        break;
      }
    }
    }
    if (!hit) r.problems.push('clicks on the puzzle are not listed under Moves');
  }
  keep({ id: e.id, ...r });
}, { width: 1440, height: 1000 });
const wrong = all.filter((r) => r.problems.length);
console.log(`${all.length} puzzles, ${wrong.length} with problems`);
for (const r of wrong.slice(0, 60)) console.log(`${r.id}: ${r.problems.join('; ').slice(0, 300)}`);
process.exit(0);
