/**
 * Whether the painter (src/render/painter.ts) draws every puzzle as three.js draws it mesh by mesh: both pictures are taken
 * in the same instant, at rest, with a part lit up and in the middle of a scramble, and compared pixel by pixel.
 *
 *   npm run build && npx vite preview --port 4199        (in another terminal)
 *   node tools/perf/same.mjs [--only text,text] [--every n] [--from k] [--pages 6] [--shots folder] [--url http://...]
 *
 * Lists the puzzles where more than one pixel in 800 differs by more than 8 of 255 steps (fewer than that is the rounding of
 * single samples on the edges), or where something went wrong.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const base = opt('url', 'http://localhost:4199/');
const only = opt('only', '').split(',').filter(Boolean);
const every = Number(opt('every', '1'));
const from = Number(opt('from', '0'));
const shots = opt('shots', null);
const PORT = Number(opt('port', '9401'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (shots) mkdirSync(shots, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), 'same-'));
const proc = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-size=1100,700', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 80; i++) {
  await sleep(250);
  if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.ok, () => false)) break;
}
async function openPage() {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    pending.get(d.id)?.(d.result ?? { error: d.error });
    pending.delete(d.id);
  };
  const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__errors = []; addEventListener('error', (e) => __errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => __errors.push(String(e.reason)));
    { const e = console.error; console.error = (...a) => { __errors.push(a.map(String).join(' ').slice(0, 300)); e(...a); }; }` });
  return {
    send,
    run: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      return r.exceptionDetails ? { error: r.exceptionDetails.exception?.description ?? r.exceptionDetails.text } : r.result?.value;
    },
  };
}

const COMPARE = `(() => {
  const s = window.__stage;
  const c = s.renderer.domElement;
  const [w, h] = [c.width, c.height];
  const take = (draw) => {
    draw();
    const o = new OffscreenCanvas(w, h);
    const g = o.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    return { o, d: g.getImageData(0, 0, w, h).data };
  };
  const b = take(() => s.drawScene());
  const calls = s.renderer.info.render.calls;
  const a = take(() => { s.scene.updateMatrixWorld(); s.renderer.render(s.scene, s.camera); });
  const before = s.renderer.info.render.calls;
  s.repaint();
  let off = 0, most = 0, ink = 0, sum = 0;
  for (let i = 0; i < a.d.length; i += 4) {
    if (a.d[i + 3]) ink++;
    const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
    if (d > 8) off++;
    sum += d;
    most = Math.max(most, d);
  }
  window.__pair = [a.o, b.o];
  return { off, most, ink, mean: sum / Math.max(1, ink), calls, before, ...s.painter.report };
})()`;
const PAIR = `(async () => {
  const o = new OffscreenCanvas(__pair[0].width * 2, __pair[0].height);
  const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1e4, 1e4);
  g.drawImage(__pair[0], 0, 0); g.drawImage(__pair[1], __pair[0].width, 0);
  const b = new Uint8Array(await (await o.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer());
  let t = ''; for (const x of b) t += String.fromCharCode(x); return btoa(t);
})()`;

const list = JSON.parse(readFileSync(new URL('./puzzles.json', import.meta.url), 'utf8')).filter((q) => !only.length || only.some((o) => q.includes(o))).filter((_, i) => i % every === from);
const queue = [...list];
let bad = 0;
const totals = { before: 0, calls: 0, n: 0, mean: 0 };
async function worker() {
  const page = await openPage();
  for (let q; (q = queue.shift()); ) {
    const said = [];
    try {
      await page.send('Page.navigate', { url: `${base}${q}` });
      const t = Date.now();
      while (Date.now() - t < 60000 && !(await page.run(`!!window.__stage && document.querySelector('#panel .mv, #panel button') !== null && (() => { let n = 0; __stage.root.traverse((o) => { if (o.isMesh) n++; }); return n > 0; })()`))) await sleep(50);
      await sleep(700);
      const moments = [['rest', '1'],
        ['lit', `(() => { const b = document.querySelector('#panel .mv:not(.turn__back)'); b?.dispatchEvent(new PointerEvent('pointerenter')); return new Promise((r) => setTimeout(r, 120)); })()`],
        ['turning', `(() => { document.querySelector('#panel .mv')?.dispatchEvent(new PointerEvent('pointerleave')); (document.querySelector('[data-action="scramble"]') ?? [...document.querySelectorAll('#panel button')].find((x) => /scramble/i.test(x.textContent)))?.click(); return new Promise((r) => setTimeout(r, 700)); })()`]];
      for (const [name, act] of moments) {
        await page.run(act);
        const r = await page.run(COMPARE);
        if (!r || r.error) {
          said.push(`${name}: ${r?.error ?? 'nothing'}`);
          continue;
        }
        if (name === 'rest') {
          totals.before += r.before;
          totals.calls += r.calls;
          totals.mean += r.mean;
          totals.n++;
        }
        if (!r.ink) said.push(`${name}: empty`);
        if (r.off > 0.0012 * r.ink || r.mean > 0.06) {
          said.push(`${name}: ${r.off} of ${r.ink} pixels differ, by up to ${r.most}, mean ${r.mean.toFixed(3)}`);
          if (shots) writeFileSync(join(shots, `${q.replace(/[^\w-]+/g, '_')}-${name}.jpg`), Buffer.from(await page.run(PAIR), 'base64'));
        }
        if (r.calls > 60) said.push(`${name}: ${r.calls} draw calls (${r.before} before)`);
      }
      const errors = await page.run('window.__errors');
      if (errors?.length) said.push(`error: ${errors[0]}`);
    } catch (e) {
      said.push(String(e));
    }
    if (said.length) {
      bad++;
      console.log(`${q}\n    ${said.join('\n    ')}`);
    }
  }
}
await Promise.all(Array.from({ length: Number(opt('pages', '6')) }, worker));
console.log(`${list.length} puzzles, ${bad} to look at. Draw calls a frame: ${(totals.before / totals.n).toFixed(0)} before, ${(totals.calls / totals.n).toFixed(1)} now. Mean difference ${(totals.mean / totals.n).toFixed(4)} of 255.`);
proc.kill();
await sleep(400);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold it. */ }
process.exit(0);
