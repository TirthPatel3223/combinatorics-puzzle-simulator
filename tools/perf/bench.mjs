/**
 * How long every puzzle takes to load and to scramble, measured in headless Chrome on the built site.
 *
 *   npm run build && npx vite preview --port 4199        (in another terminal)
 *   node tools/perf/bench.mjs [--out file.json] [--only text,text] [--every n] [--no-scramble] [--generate-only] [--parallel n] [--url http://...]
 *
 * ready     from the start of the navigation to the first picture of the puzzle, in ms
 * generate  from the click on Scramble to the listed moves
 * play      from the click on Scramble to the last played move
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1];
};
const base = opt('url', 'http://localhost:4199/');
const outFile = opt('out', null);
const only = opt('only', '').split(',').filter(Boolean);
const scramble = !args.includes('--no-scramble');
/** Leaves a scramble as soon as it is listed. */
const generateOnly = args.includes('--generate-only');
const parallel = Number(opt('parallel', '1'));
const maxPlay = Number(opt('max-play', '90')) * 1000;
const PORT = Number(opt('port', '9391'));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in every page before its own scripts: notes the first picture and long tasks. */
const PROBE = `(() => {
  const w = window.__bench = { ready: null, errors: [], long: 0 };
  addEventListener('error', (e) => w.errors.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => w.errors.push(String(e.reason)));
  const oe = console.error; console.error = (...a) => { w.errors.push(a.map(String).join(' ').slice(0, 300)); oe(...a); };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) w.long += e.duration; }).observe({ type: 'longtask', buffered: true }); } catch {}
  const P = WebGL2RenderingContext.prototype;
  const bind = P.bindFramebuffer;
  P.bindFramebuffer = function (t, f) { if (t !== this.READ_FRAMEBUFFER) this.__fb = f; return bind.call(this, t, f); };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
    const o = P[n];
    P[n] = function (...a) { if (a[1] && w.ready === null && !this.__fb) w.ready = performance.now(); return o.apply(this, a); };
  }
  // The pieces are drawn many at a time (src/render/painter.ts), after a call that draws nothing.
  const many = P.getExtension;
  P.getExtension = function (n) {
    const e = many.call(this, n);
    if (e && n === 'WEBGL_multi_draw' && !e.__seen) {
      e.__seen = true;
      const o = e.multiDrawElementsWEBGL;
      e.multiDrawElementsWEBGL = function (...a) { if (w.ready === null) w.ready = performance.now(); return o.apply(e, a); };
    }
    return e;
  };
})()`;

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
  await send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  if (args.includes('--cold')) await send('Network.setCacheDisabled', { cacheDisabled: true });
  return { send, run: async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value };
}

const PLAY = (limit) => `new Promise((done) => {
  const b = document.querySelector('[data-action="scramble"]') ?? [...document.querySelectorAll('#panel button')].find((x) => /scramble/i.test(x.textContent));
  if (!b) return done({ error: 'no scramble button' });
  const box = document.querySelector('[data-ref="scrambleText"]');
  const t0 = performance.now(); let gen = null, worst = 0, frames = 0, last = t0;
  b.click();
  const clicked = performance.now() - t0;
  const look = () => {
    const now = performance.now(); worst = Math.max(worst, now - last); last = now; frames++;
    const n = box.childElementCount;
    if (n && gen === null) gen = now - t0;
    const ahead = n ? box.querySelectorAll('.is-ahead').length : -1;
    if (n && ${generateOnly}) return done({ generate: gen, play: null, moves: n, worst, frames, clicked });
    if (n && !ahead) return done({ generate: gen, play: now - t0, moves: n, worst, frames, clicked });
    if (now - t0 > ${limit}) return done({ generate: gen, play: null, moves: n, ahead, worst, frames, clicked });
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})`;

const list = JSON.parse(readFileSync(new URL('./puzzles.json', import.meta.url), 'utf8')).filter((q) => !only.length || only.some((o) => q.includes(o))).filter((_, i) => i % Number(opt('every', '1')) === 0);
const profile = mkdtempSync(join(tmpdir(), 'bench-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-size=1360,850'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) {
  await sleep(250);
  if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.ok, () => false)) break;
}
const rows = [];
const queue = [...list];
async function worker() {
  const page = await openPage();
  // Three.js and the shared files are in the cache for a visitor's second puzzle; the numbers are about the puzzle itself.
  await page.send('Page.navigate', { url: `${base}?puzzle=megaminx` });
  await sleep(2500);
  for (let q; (q = queue.shift()); ) {
    await page.send('Page.navigate', { url: `${base}${q}` });
    const t = Date.now();
    let r = null;
    while (Date.now() - t < 120000) {
      r = await page.run('window.__bench && document.readyState === "complete" ? JSON.stringify(window.__bench) : null');
      if (r && (JSON.parse(r).ready !== null || JSON.parse(r).errors.length)) break;
      await sleep(40);
    }
    const row = { q, ...(r ? JSON.parse(r) : {}) };
    if (scramble && row.ready) {
      await sleep(400);
      Object.assign(row, await page.run(PLAY(maxPlay)));
      row.errors = await page.run('window.__bench.errors');
    }
    rows.push(row);
    const f = (x) => (x == null ? '   -' : String(Math.round(x)).padStart(6));
    console.log(`${f(row.ready)} ${f(row.generate)} ${f(row.play)} ${f(row.moves)} ${f(row.worst)}  ${q}${row.errors?.length ? '  ERR ' + row.errors[0].slice(0, 150) : ''}${row.error ? '  ' + row.error : ''}`);
    if (outFile) writeFileSync(outFile, JSON.stringify(rows, null, 1));
  }
}
await Promise.all(Array.from({ length: parallel }, worker));
proc.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
const pct = (key, p) => {
  const v = rows.map((r) => r[key]).filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? Math.round(v[Math.min(v.length - 1, Math.floor(p * v.length))]) : null;
};
for (const k of ['ready', 'generate', 'play']) console.log(k, 'median', pct(k, 0.5), 'p90', pct(k, 0.9), 'max', pct(k, 1), 'sum', Math.round(rows.reduce((s, r) => s + (r[k] ?? 0), 0)));
