/**
 * Moves a real mouse over the turn tiles in a real browser, into each from below, above, left and right and out on the
 * other side, stopping every few pixels: wherever the pointer rests on a tile, the part of that tile stands out on the
 * puzzle, and nowhere else does anything. Then it clicks inside the tile, and the part has to stand out again after.
 *
 *   node tools/panel/hover.mjs [puzzle ids, * at the end for any ending] [--part=1/8]
 *
 * --part=1/8 takes every eighth puzzle, some of nearly every engine; several parts can run side by side, each with its PORT.
 * TILES sets how many tiles of each puzzle are tried (3), PAGES how many puzzles are open at once, PORT the port of the
 * server.
 */
import { eachPuzzle } from '../stickers/pages.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TILES = Number(process.env.TILES) || 3;
const STEP = 9;
const CORNER = [40, 860];
let failed = 0;
const args = process.argv.slice(2);
const [part, parts] = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number);

/** What the pointer is on, by the page, and what the tiles make of it. */
const state = ([x, y]) => `(() => {
  const on = document.elementFromPoint(${x}, ${y});
  const el = on?.closest('.turn');
  const name = turnTiles.tiles.find((t) => t.el === el)?.name ?? null;
  const part = on?.closest('.turn__back') ? 'back button' : on?.closest('.mv, .sq1-slash') ? 'button' : on?.closest('canvas') ? 'picture' : on?.closest('.turn__label') ? 'name' : 'edge';
  // A part that cannot turn just now may have nothing to light up.
  return { name, part, unlit: !!el?.matches('.is-unlit'), hovered: turnTiles.hovered };
})()`;

await eachPuzzle(args.filter((a) => !a.startsWith('--')), async (p, e) => {
  const problems = new Set();
  const js = async (code) => JSON.parse(await p.js(`(async () => JSON.stringify(await ${code} ?? null))()`));
  const move = (at) => p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] });
  const right = (s) => (s.name === null ? !s.hovered : s.hovered?.name === s.name && (s.hovered.lit || s.unlit));
  /** The state at a place, given a few frames to become right. */
  const settle = async (at) => {
    let s;
    for (let i = 0; i < 8; i++) {
      await sleep(i ? 60 : 25);
      s = await js(state(at));
      if (right(s)) break;
    }
    return s;
  };
  await js(`(async () => { for (let i = 0; i < 80 && !(window.turnTiles?.tiles.length && !turnTiles.waiting); i++) await new Promise((r) => setTimeout(r, 250)); })()`);
  const count = await js('turnTiles.tiles.length');
  const chosen = [...new Set(Array.from({ length: Math.min(TILES, count) }, (_, i) => Math.round((i * (count - 1)) / Math.max(1, Math.min(TILES, count) - 1))))];
  let tried = 0;
  for (const n of chosen) {
    await move(CORNER);
    const box = await js(`(() => {
      const t = turnTiles.tiles[${n}];
      if (!t.el.getClientRects().length || t.el.matches('.is-unlit')) return null;
      t.el.scrollIntoView({ block: 'center' });
      const r = t.el.getBoundingClientRect();
      const m = t.main.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, main: m.x + m.width / 2 };
    })()`);
    if (!box) continue;
    const middle = [box.x + box.w / 2, box.y + 0.35 * box.h];
    await move(middle);
    if (!right(await settle(middle))) continue;
    tried++;
    const out = 14;
    const up = Array.from({ length: Math.ceil((box.h + 2 * out) / STEP) + 1 }, (_, i) => box.y + box.h + out - i * STEP);
    const across = Array.from({ length: Math.ceil((box.w + 2 * out) / STEP) + 1 }, (_, i) => box.x - out + i * STEP);
    const low = box.y + box.h - 20;
    const paths = {
      'from below': up.map((y) => [box.main, y]),
      'from above': up.toReversed().map((y) => [box.main, y]),
      'from the left': across.map((x) => [x, low]),
      'from the right': across.toReversed().map((x) => [x, low]),
      // As a quick hand does it: no stop between the button and the picture.
      'button, then picture': [[box.main, low], middle, [box.main, low]],
    };
    for (const [how, path] of Object.entries(paths)) {
      await move(CORNER);
      await sleep(40);
      let was = 'outside';
      for (const at of path) {
        await move(at);
        const s = await settle(at);
        const part = s.name === null ? 'outside' : s.part;
        if (!right(s)) problems.add(`${s.name ?? 'no tile'} ${how}: on the ${part} after the ${was}, ${JSON.stringify(s.hovered)}`);
        was = part;
      }
    }
    // Clicks inside the tile move the focus; once the turn is over the part under the pointer stands out again.
    const spots = await js(`[...(turnTiles.tiles[${n}]?.el.querySelectorAll('.mv, .sq1-slash, canvas') ?? [])].map((b) => b.getBoundingClientRect()).map((r) => [r.x + r.width / 2, r.y + r.height / 2])`);
    // The picture comes first, then the buttons: on each of the first two, and on the picture again.
    for (const at of [spots[1], spots[0], spots[2] ?? spots[1], spots[0]]) {
      await move(at);
      for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await sleep(250);
      let s;
      for (let i = 0; i < 25 && !right((s = await js(state(at)))); i++) await sleep(100);
      if (!right(s) && s.name !== null) problems.add(`${s.name} after a click on the ${s.part}: ${JSON.stringify(s.hovered)}`);
    }
  }
  if (problems.size) failed++;
  const all = [...problems];
  console.log(e.id, tried ? '' : '(nothing to try) ', all.length ? `\n   ${all.slice(0, 12).join('\n   ')}${all.length > 12 ? `\n   and ${all.length - 12} more` : ''}` : 'ok');
}, { width: 1300, height: 900, skip: (i) => i % parts !== part - 1 });
console.log(`${failed} with problems`);
process.exit(0);
