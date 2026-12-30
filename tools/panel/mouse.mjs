/**
 * Works the turn tiles with a real mouse in a real browser:
 *   - after a click the puzzle is back to normal as soon as the pointer has left the tile;
 *   - a drag right after that turns the puzzle with the hand, also while it still leans towards a part at the back.
 *
 *   node tools/panel/mouse.mjs [puzzle ids, * at the end for any ending]
 *
 * PAGES sets how many puzzles are open at once, PORT the port of the server.
 */
import { eachPuzzle } from '../stickers/pages.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CORNER = [40, 860];
const STEP = 20;
let failed = 0;

/** What still shows of a hovered part, or nothing. `plain`: how many pieces glow by nature. */
const state = `(() => {
  let glow = 0;
  __stage.root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.emissive && Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity > 1e-4) glow++; });
  return { glow, lean: turnTiles.lean, tiles: document.querySelectorAll('.turn.is-hovered').length, caption: !document.querySelector('.stage__say').hidden, labels: document.querySelectorAll('.part-label.is-active').length };
})()`;
const pose = `(() => { const q = __stage.root.quaternion.clone().premultiply(__stage.lean); return [q.x, q.y, q.z, q.w]; })()`;
/** The rotation from pose a to pose b, on the screen: axis times angle. */
const between = (a, b) => {
  const [x, y, z, w] = [-a[0], -a[1], -a[2], a[3]];
  const [p, q, r, s] = b;
  const d = [s * x + p * w + q * z - r * y, s * y - p * z + q * w + r * x, s * z + p * y - q * x + r * w, s * w - p * x - q * y - r * z];
  const sign = d[3] < 0 ? -1 : 1;
  const sin = Math.hypot(d[0], d[1], d[2]);
  const angle = 2 * Math.atan2(sin, Math.abs(d[3]));
  return sin < 1e-9 ? [0, 0, 0] : d.slice(0, 3).map((c) => (sign * c * angle) / sin);
};

await eachPuzzle(process.argv.slice(2), async (p, e) => {
  const problems = [];
  const js = async (code) => JSON.parse(await p.js(`(async () => JSON.stringify(await ${code} ?? null))()`));
  const mouse = (type, at, more = {}) => p.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], ...more });
  const left = { button: 'left', clickCount: 1 };
  await js(`(async () => { for (let i = 0; i < 60 && !(window.turnTiles?.tiles.length && !turnTiles.waiting); i++) await new Promise((r) => setTimeout(r, 250)); })()`);
  const plain = (await js(state)).glow;
  /** The middle of a button of the nth tile that can turn; from the end, as the parts at the back come last. */
  const place = (nth, sel) => js(`(() => {
    const free = turnTiles.tiles.filter((t) => t.el.getClientRects().length && t.el.querySelector('.mv:not(.is-blocked), .sq1-slash'));
    const b = free.at(-1 - (${nth} % free.length))?.el.querySelector('${sel}');
    if (!b) return null;
    b.scrollIntoView({ block: 'nearest' });
    const r = b.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  })()`);
  const click = async (at) => {
    await mouse('mouseMoved', at);
    await sleep(550);
    await mouse('mousePressed', at, left);
    await mouse('mouseReleased', at, left);
  };
  let n = 0;
  for (const [what, sel, wait] of [['arrow', '.mv, .sq1-slash', 0], ['arrow', '.mv, .sq1-slash', 500], ['second arrow', '.mv:nth-of-type(2)', 200], ['picture', 'canvas', 0], ['picture', 'canvas', 500]]) {
    const at = await place(n++, sel);
    if (!at) continue;
    await click(at);
    await sleep(wait);
    await mouse('mouseMoved', n % 2 ? CORNER : [1290, 6]);
    let s;
    const shows = () => s.glow > plain || s.lean > 0.01 || s.tiles || s.caption || s.labels;
    // A move that is blocked flashes what is in its way for 1.4 seconds.
    for (let i = 0; i < 12; i++) {
      await sleep(200);
      s = await js(state);
      if (!shows()) break;
    }
    if (shows()) problems.push(`${what}, left after ${wait} ms: still ${JSON.stringify(s)}`);
  }
  for (const wait of [0, 120, 600]) {
    const at = await place(n++, 'canvas');
    if (!at) continue;
    await click(at);
    await mouse('mouseMoved', CORNER);
    await sleep(wait);
    await mouse('mousePressed', CORNER, left);
    // The first steps only tell a drag from a click.
    await mouse('mouseMoved', [CORNER[0] + STEP, CORNER[1]], { button: 'left', buttons: 1 });
    await sleep(60);
    let was = await js(pose);
    let first = 0;
    for (let i = 2; i <= 6; i++) {
      await mouse('mouseMoved', [CORNER[0] + STEP * i, CORNER[1]], { button: 'left', buttons: 1 });
      await sleep(60);
      const now = await js(pose);
      const [x, y, z] = between(was, now);
      first ||= y;
      if (!(y > 0.02) || Math.hypot(x, z) > 0.01 || Math.abs(y - first) > 0.01) problems.push(`drag ${wait} ms after leaving, step ${i}: turned ${[x, y, z].map((c) => c.toFixed(3))}`);
      was = now;
    }
    // Held still for a moment, so that it does not go on spinning.
    await sleep(120);
    await mouse('mouseReleased', [CORNER[0] + STEP * 6, CORNER[1]], left);
  }
  if (problems.length) failed++;
  console.log(e.id, problems.length ? `\n   ${problems.join('\n   ')}` : 'ok');
}, { width: 1300, height: 900 });
console.log(`${failed} with problems`);
process.exit(0);
