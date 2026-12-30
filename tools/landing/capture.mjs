/**
 * Landing page pictures: scrambled puzzles on a transparent background and the annotated puzzle page,
 * photographed from the running simulator in headless Chrome.
 *
 *   npm run dev                                  (in another terminal)
 *   node tools/landing/capture.mjs [url] [name…]   default url http://localhost:5173/
 *
 * Writes public/landing/<name>.webp. Set CHROME to the browser's path if it is not in the usual place.
 * puzzle-lens.webp is not taken here: it is a screenshot from the Puzzle Lens repository.
 * Scrambles are random, so every run gives different pictures.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/** Picture name -> page query. The names are used in src/landing/content.ts. */
const PUZZLES = {
  'square-1': 'puzzle=square-1',
  '3x3-double-cube-1': 'puzzle=3x3-double-cube-1',
  'curvy-copter-plus': 'puzzle=curvy-copter-plus',
  'lanlan-mosaic-cube': 'puzzle=lanlan-mosaic-cube',
  megaminx: 'puzzle=megaminx',
  'lanlan-andromeda-cube': 'puzzle=lanlan-andromeda-cube',
  'davids-gear-cube': 'puzzle=davids-gear-cube',
  'mixup-3x3': 'puzzle=mixup&mixup=3x3-mixup',
  'cuboid-3x5x7': 'puzzle=cuboids&cuboid=3x5x7',
  'cube-5x5x5': 'puzzle=cuboids&cuboid=5x5x5',
  'diansheng-galaxy-squished-4x4': 'puzzle=diansheng-galaxy-squished-4x4',
  'qiyi-skewb': 'puzzle=qiyi-skewb',
  'verypuzzle-classical-tuttminx': 'puzzle=verypuzzle-classical-tuttminx',
  'limcube-3x3-dreidel': 'puzzle=limcube-3x3-dreidel',
  pyraminx: 'puzzle=pyraminx',
  'evgeniy-fence-4x4': 'puzzle=evgeniy-fence-4x4',
  'geared-mixup': 'puzzle=geared-mixup',
  'cube4you-4x4-clock': 'puzzle=cube4you-4x4-clock',
  'crazy-3x3-plus': 'puzzle=dayan-mf8-crazy-3x3-plus-mercury',
  'mirror-blocks': 'puzzle=z-3x3-mirror-blocks',
  fto: 'puzzle=fto',
  'petal-icosahedron': 'puzzle=yuxin-petal-icosahedron',
  'bermuda-cube': 'puzzle=dayan-bermuda-cube-earth',
  geranium: 'puzzle=verypuzzle-geranium-plus',
};
const SCREENS = { 'screen-light': 'light', 'screen-dark': 'dark' };
const SIZE = 440;
const PARALLEL = 3;

const args = process.argv.slice(2);
const base = args[0]?.startsWith('http') ? args.shift() : 'http://localhost:5173/';
const wanted = (name) => args.length === 0 || args.includes(name);
const out = fileURLToPath(new URL('../../public/landing/', import.meta.url));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9377;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPage(width, height, scale) {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    pending.get(d.id)?.(d.result);
    pending.delete(d.id);
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      pending.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  // Tabs that are not in front would stop drawing.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  return {
    send,
    run: async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value,
    shot: async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
    close: () => fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`),
  };
}

async function openPuzzle(page, query) {
  await page.send('Page.navigate', { url: `${base}?${query}` });
  for (let i = 0; i < 100; i++) {
    await sleep(250);
    if (await page.run(`!!document.querySelector('.stage-canvas') && !!document.querySelector('[data-action="scramble"]')`)) break;
  }
  await sleep(800);
}

const SCRAMBLE = `(() => {
  const speed = document.querySelector('[data-ref="speed"]');
  if (speed) { speed.value = speed.max; speed.dispatchEvent(new Event('input', { bubbles: true })); }
  document.querySelector('[data-action="scramble"]').click();
})()`;

/** Scramble, then wait until it has started and played out: two pictures in a row are the same. */
async function scrambled(page) {
  const solved = await page.shot();
  await page.run(SCRAMBLE);
  let last = solved;
  for (let i = 0; i < 40 && last.equals(solved); i++) {
    await sleep(250);
    last = await page.shot();
  }
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    const next = await page.shot();
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error('the scramble never finished');
}

async function puzzlePicture(name) {
  const page = await openPage(900, 800, 1.5);
  await openPuzzle(page, PUZZLES[name]);
  await page.run(`(() => {
    const s = document.createElement('style');
    s.textContent = 'html,body{background:transparent!important}.stage::before,.stage-labels,.puzzles,.theme-toggle,.home-link,.rungs-link,.panel,.stage__tip{display:none!important}#app{display:block!important}.stage-wrap,.stage{height:100vh!important}';
    document.head.append(s);
  })()`);
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const png = await scrambled(page);
  await sharp(await sharp(png).trim().toBuffer())
    .resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 84 })
    .toFile(join(out, `${name}.webp`));
  await page.close();
}

async function screenPicture(name) {
  const page = await openPage(1280, 1100, 1.25);
  await openPuzzle(page, `puzzle=pyraminx&theme=${SCREENS[name]}`);
  writeFileSync(join(out, `${name}.webp`), await sharp(await scrambled(page)).webp({ quality: 82 }).toBuffer());
  await page.close();
}

const profile = mkdtempSync(join(tmpdir(), 'landing-capture-'));
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
let failed = false;
try {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORT}/json/version`);
      break;
    } catch {
      await sleep(200);
    }
  }
  const jobs = [
    ...Object.keys(PUZZLES).filter(wanted).map((n) => [n, puzzlePicture]),
    ...Object.keys(SCREENS).filter(wanted).map((n) => [n, screenPicture]),
  ];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const [name, take] = job;
        try {
          await take(name);
          console.log('wrote', name);
        } catch (err) {
          failed = true;
          console.error('failed', name, err);
        }
      }
    }),
  );
} finally {
  browser.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold a file; the profile is in the temp folder anyway.
  }
}
process.exit(failed ? 1 : 0);
