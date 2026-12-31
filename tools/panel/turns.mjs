/**
 * Tries the turn buttons of puzzles in a real browser, all of them and in several states:
 *   - a turn that cannot be made is red, and a red one cannot be made;
 *   - the nudge of a hovered button has the axis and the way of the turn that a click then makes;
 *   - a click anywhere on a tile turns its part, and no button has a colour of its own.
 *
 *   node tools/panel/turns.mjs <out.json> [puzzle ids, * at the end for any ending] [--part=1/4] [--walk=10] [--tiles=60]
 *
 * PAGES and PORT as for audit.mjs. The pages have a clock of their own and draw nothing, so that turns take no time.
 */
import { writeFileSync } from 'node:fs';
import { eachPuzzle } from '../stickers/pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [part, parts] = opt('part', '1/1').split('/').map(Number);

/**
 * Before anything else in the page: a clock of its own. Once `__turbo` is called with a number, frames follow each other without
 * waiting for the screen, and each takes so many milliseconds.
 */
const CLOCK = `(() => {
  const now = performance.now.bind(performance);
  const raf = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const wait = window.setTimeout.bind(window);
  const channel = new MessageChannel();
  let [step, at, id, asked] = [0, 0, 1e9, false];
  let due = new Map();
  channel.port1.onmessage = () => {
    asked = false;
    at += step;
    const list = due;
    due = new Map();
    for (const f of list.values()) f(at);
  };
  // A loop that works until some time has passed has to see it pass.
  performance.now = () => (step ? (at += 0.001) : now());
  window.requestAnimationFrame = (f) => {
    if (!step) return raf(() => f(performance.now()));
    due.set(++id, f);
    if (!asked) (asked = true), channel.port2.postMessage(0);
    return id;
  };
  window.cancelAnimationFrame = (i) => (due.delete(i) ? undefined : cancel(i));
  window.setTimeout = (f, ms = 0, ...a) => wait(f, step ? ms / 30 : ms, ...a);
  window.__wait = (ms) => new Promise((ok) => wait(ok, ms));
  window.__frame = () => new Promise((ok) => window.requestAnimationFrame(ok));
  window.__turbo = (ms) => { if (!step) at = now(); step = ms; };
})()`;

/** Runs in the page. */
const check = async (walk, most) => {
  const { __wait: wait, __frame: frame, __turbo: turbo } = window;
  const T = window.turnTiles;
  const S = window.__stage;
  const panel = document.getElementById('panel');
  const report = { problems: [], buttons: 0, tried: 0, red: 0, axes: 0 };
  const bad = (s) => report.problems.push(s);
  if (!T || !S) return { ...report, problems: ['no tiles module or stage'] };
  const action = (a) => panel.querySelector(`.panel > .actions [data-action="${a}"], .actions [data-action="${a}"]`);
  if (!panel.querySelector('button')) return { ...report, problems: [`page: ${panel.textContent.trim().slice(0, 80) || 'empty panel'}`] };
  if (!action('reset') || !action('undo')) return { ...report, skipped: 'no reset or undo' };
  const buttons = () => [...panel.querySelectorAll('.turn .mv, .turn .sq1-slash')].filter((b) => b.getClientRects().length);
  const listed = () => panel.querySelector('[data-ref="history"]').innerHTML;
  const nameOf = (b) => b.dataset.code ?? b.textContent;
  const isRed = (b) => b.classList.contains('is-blocked');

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
      else (own.name = o.uuid), list.push(own);
    });
    // Some engines hang the turning pieces elsewhere for the time of the turn, so the order may change.
    list.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
    return list.map((m) => ({ q: new Q().setFromRotationMatrix(new M().extractRotation(m)), p: new V().setFromMatrixPosition(m) }));
  };
  const same = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x.q.dot(b[i].q)) > 0.999999 && x.p.distanceToSquared(b[i].p) < 1e-8);
  /** Until nothing moves any more. */
  const settle = async (n = 200) => {
    turbo(400);
    for (let was = poses(), still = 0; still < 6 && n > 0; n--) {
      await frame();
      const now = poses();
      still = same(was, now) ? still + 1 : 0;
      was = now;
    }
  };
  for (let i = 0; i < 250 && !(T.tiles.length && T.tiles.every((t) => t.drawn || !t.el.getClientRects().length)); i++) await wait(40);
  // The pictures are there; from now on nothing has to be drawn.
  S.renderer.render = () => {};
  turbo(16);
  await frame();
  await settle();
  report.buttons = buttons().length;
  if (!report.buttons) return { ...report, skipped: 'no turn buttons' };

  // ---- colours: every button looks like the others while nothing is hovered ----
  const look = (b) => { const c = getComputedStyle(b); return `${c.backgroundColor} ${c.color}`; };
  report.looks = [...new Set(buttons().filter((b) => !isRed(b) && !b.disabled).map(look))];

  // ---- the nudge against the turn, from solved and once more after a few turns ----
  const measured = new Set();
  const axes = async () => {
    const all = buttons();
    // Every tile one way, and one tile in four the other way as well.
    const tiles = [...new Set(all.map((b) => b.closest('.turn')))];
    const main = new Set(tiles.map((el) => all.indexOf(T.tiles.find((t) => t.el === el)?.main)));
    const step = Math.max(1, Math.ceil(all.length / most));
    for (let k = 0; k < all.length; k++) {
      const n = tiles.indexOf(all[k].closest('.turn'));
      if (n % step || (!main.has(k) && n % 4)) continue;
      const b = buttons()[k];
      if (!b || isRed(b) || b.disabled || measured.has(k)) continue;
      const tile = b.closest('.turn');
      const name = nameOf(b);
      turbo(40);
      b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
      if (!b.classList.contains('turn__back')) b.dispatchEvent(new PointerEvent('pointerenter'));
      for (let i = 0; i < 60 && !T.nudge; i++) await frame();
      turbo(16);
      const nudge = T.nudge;
      const from = poses();
      const before = listed();
      b.click();
      const grew = listed() !== before;
      let turned = null;
      if (grew && nudge) {
        // A turn of some 400 ms: look at it part-way.
        const dot = (t) => t.axis.reduce((s, c, i) => s + c * nudge.axis[i], 0);
        const want = nudge.way === 'half' ? null : nudge.way === 'cw' ? -1 : 1;
        const right = (f) => (want ? f * want > 0.98 : Math.abs(f) > 0.98);
        for (let i = 0; i < 40; i++) {
          await frame();
          const now = poses();
          const count = new Map();
          for (let j = 0; j < Math.min(now.length, from.length); j++) {
            const d = now[j].q.clone().multiply(from[j].q.clone().invert());
            if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
            const s = Math.hypot(d.x, d.y, d.z);
            if (s < 0.02) continue;
            const axis = [d.x / s, d.y / s, d.z / s];
            const key = axis.map((c) => (Math.round(c * 10) / 10 + 0).toFixed(1)).join();
            const e = count.get(key) ?? { n: 0, axis };
            e.n++;
            count.set(key, e);
          }
          if (count.size) turned = [...count.values()].sort((x, y) => y.n - x.n);
          if (turned && turned.some((t) => right(dot(t)))) break;
        }
        measured.add(k);
        report.axes++;
        if (!turned) bad(`axis ${name}: listed but nothing moved`);
        else if (!turned.some((t) => right(dot(t)))) bad(`axis ${name}: nudge ${nudge.way} ${nudge.axis.map((c) => c.toFixed(2))} but turned ${turned.slice(0, 3).map((t) => t.axis.map((c) => c.toFixed(2)).join(',')).join(' | ')}`);
      } else if (grew) (report.noNudge ??= []).push(name);
      (T.tiles.find((t) => t.el.contains(b))?.el ?? tile).dispatchEvent(new PointerEvent('pointerleave'));
      if (grew) action('undo').click();
      await settle();
    }
  };

  // ---- which buttons work ----
  const works = async (where) => {
    const all = buttons();
    const step = Math.max(1, Math.ceil(all.length / most));
    for (let k = 0; k < all.length; k += step) {
      const b = buttons()[k];
      if (!b) continue;
      const [red, off, name, before] = [isRed(b), b.disabled, nameOf(b), listed()];
      b.click();
      if (listed() === before && !red) {
        // Some puzzles take no click while they turn.
        await settle();
        const again = buttons()[k];
        if (again && !isRed(again)) again.click();
      }
      const grew = listed() !== before;
      report.tried++;
      if (red) report.red++;
      if (red && grew) bad(`red ${name} ${where}: is red but turns`);
      if (!red && !grew) bad(`red ${name} ${where}: ${off ? 'is only greyed out' : 'does nothing and is not red'}`);
      if (grew) action('undo').click();
      if (listed().replace(/<span[^>]*is-undone[^>]*>.*?<\/span>/g, '').trim() !== before.replace(/<span[^>]*is-undone[^>]*>.*?<\/span>/g, '').trim()) {
        await settle();
      }
    }
    await settle();
  };

  // ---- a click beside the buttons ----
  const tileClick = async () => {
    const t = T.tiles.find((x) => x.el.getClientRects().length && !isRed(x.main) && !x.main.disabled);
    if (!t) return;
    const before = listed();
    t.el.click();
    await wait(0);
    if (listed() === before) bad(`tile ${t.name}: a click on it does nothing`);
    else action('undo').click();
    await settle();
  };

  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  await axes();
  await tileClick();
  await works('solved');
  for (let round = 1; round <= 2; round++) {
    let last = null;
    for (let i = 0; i < walk; i++) {
      const open = buttons().filter((b) => !isRed(b) && !b.disabled && b.closest('.turn') !== last);
      if (!open.length) break;
      const b = open[Math.floor(random() * open.length)];
      last = b.closest('.turn');
      b.click();
      await settle();
    }
    await works(`after ${round * walk} turns`);
  }
  await axes();
  const scramble = action('scramble');
  if (scramble) {
    scramble.click();
    await wait(60);
    await settle(400);
    // Some scrambles are searched for some seconds first, and no turn is taken until they have been played.
    const text = panel.querySelector('[data-ref="scrambleText"]');
    for (let i = 0; i < 300 && text && (!text.childElementCount || text.querySelector('.is-ahead')); i++) await wait(50);
    await settle();
    await works('scrambled');
  }
  return report;
};

const all = [];
const started = Date.now();
await eachPuzzle(names, async (p, e) => {
  const r = await p.js(`(${check})(${Number(opt('walk', 10))}, ${Number(opt('tiles', 60))})`);
  all.push(r.error || !r.problems ? { id: e.id, problems: [`page: ${r.error}`] } : { id: e.id, ...r });
  writeFileSync(out, JSON.stringify(all, null, 1));
}, { width: 1440, height: 1000, before: CLOCK, skip: (i) => i % parts !== part - 1 });
const wrong = all.filter((r) => r.problems.length);
console.log(`${all.length} puzzles, ${wrong.length} with problems, ${Math.round((Date.now() - started) / 1000)} s`);
for (const r of wrong.slice(0, 80)) console.log(`${r.id}: ${r.problems.length}: ${r.problems.join('; ').slice(0, 260)}`);
process.exit(0);
