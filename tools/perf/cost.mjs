/**
 * How much work a puzzle makes for the computer, measured in headless Chrome on the built site.
 *
 *   npm run build && npx vite preview --port 4199        (in another terminal)
 *   node tools/perf/cost.mjs [--out file.json] [--only text,text] [--every n] [--url http://...]
 *   node tools/perf/cost.mjs --session 12                 one tab opens that many puzzles after another: does it get heavier?
 *
 * For every phase: frames drawn, draw calls, triangles sent to the graphics card, processor time of the page and of
 * Chrome's graphics process, and time the graphics card worked for the puzzle, in ms.
 *   load   the first 4 s of the page, with the pictures of the turn tiles
 *   idle   1.5 s in which nobody touches anything
 *   hover  1 s of moving the mouse over the puzzle
 *   drag   1 s of turning the puzzle about by hand
 *   turn   2 s of a scramble
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const base = opt('url', 'http://localhost:4199/');
const outFile = opt('out', null);
const only = opt('only', '').split(',').filter(Boolean);
const every = Number(opt('every', '1'));
const session = Number(opt('session', '0'));
const PORT = Number(opt('port', '9397'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in every page before its own scripts: counts what is drawn. */
const PROBE = `(() => {
  const w = window.__cost = { ready: null, calls: 0, triangles: 0, frames: 0, errors: [], card: 0 };
  addEventListener('error', (e) => w.errors.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => w.errors.push(String(e.reason)));
  let drawn = false;
  const clocks = [];
  const beat = () => {
    if (drawn) w.frames++;
    drawn = false;
    requestAnimationFrame(beat);
  };
  requestAnimationFrame(beat);
  setInterval(() => {
    while (clocks.length && (clocks[0].g.isContextLost() || clocks[0].g.getQueryParameter(clocks[0].q, 0x8867))) {
      const { g, q } = clocks.shift();
      if (!g.isContextLost()) { w.card += g.getQueryParameter(q, 0x8866) / 1e6; g.deleteQuery(q); }
    }
  }, 100);
  // From the first draw of a frame until its callback is over.
  const clock = (g) => {
    if (g.__timed) return;
    if (g.__timer === undefined) g.__timer = g.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!g.__timer) return;
    g.__timed = true;
    const q = g.createQuery();
    g.beginQuery(0x88BF, q);
    Promise.resolve().then(() => { g.endQuery(0x88BF); g.__timed = false; clocks.push({ g, q }); });
  };
  const P = WebGL2RenderingContext.prototype;
  const bind = P.bindFramebuffer;
  P.bindFramebuffer = function (t, f) { if (t !== this.READ_FRAMEBUFFER) this.__fb = f; return bind.call(this, t, f); };
  const wrap = (n, at, copies) => {
    const o = P[n];
    P[n] = function (...a) {
      if (w.ready === null && !this.__fb) w.ready = performance.now();
      clock(this); drawn = true; w.calls++; w.triangles += a[at] / 3 * (copies ? a[copies] : 1);
      return o.apply(this, a);
    };
  };
  wrap('drawElements', 1); wrap('drawArrays', 2); wrap('drawRangeElements', 3); wrap('drawElementsInstanced', 1, 4); wrap('drawArraysInstanced', 2, 3);
  const many = P.getExtension;
  P.getExtension = function (n) {
    const e = many.call(this, n);
    if (e && n === 'WEBGL_multi_draw' && !e.__seen) {
      e.__seen = true;
      for (const [f, c] of [['multiDrawElementsWEBGL', 1], ['multiDrawArraysWEBGL', 3]]) {
        const o = e[f];
        e[f] = function (...a) { if (w.ready === null) w.ready = performance.now(); drawn = true; w.calls++; for (const x of a[c]) w.triangles += x / 3; return o.apply(e, a); };
      }
    }
    return e;
  };
})()`;

const profile = mkdtempSync(join(tmpdir(), 'cost-'));
const proc = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-size=1360,850', 'about:blank'], { stdio: 'ignore' });
let version;
for (let i = 0; i < 80 && !version; i++) {
  await sleep(250);
  version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json(), () => null);
}
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    pending.get(d.id)?.(d.result ?? { error: d.error });
    pending.delete(d.id);
  };
  return (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
}
const browser = await connect(version.webSocketDebuggerUrl);
const { targetInfos } = await browser('Target.getTargets');
const page = targetInfos.find((t) => t.type === 'page');
const send = await connect(`ws://127.0.0.1:${PORT}/devtools/page/${page.targetId}`);
const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1.5, mobile: false });
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });

const processes = async () => {
  const { processInfo } = await browser('SystemInfo.getProcessInfo');
  const of = (type) => processInfo.filter((p) => p.type === type).reduce((s, p) => s + p.cpuTime * 1000, 0);
  return { page: of('renderer'), gpu: of('GPU') };
};
const read = async () => ({ ...(await run('({ frames: __cost.frames, calls: __cost.calls, triangles: __cost.triangles, card: __cost.card })')), ...(await processes()) });
const phase = async (act) => {
  const a = await read();
  await act();
  const b = await read();
  return Object.fromEntries(Object.keys(b).map((k) => [k, Math.round(b[k] - a[k])]));
};
const open = async (q) => {
  await send('Page.navigate', { url: `${base}${q}` });
  for (let i = 0; i < 1500; i++) {
    if ((await run('window.__cost ? (__cost.ready ?? (__cost.errors.length ? -1 : null)) : null')) !== null) break;
    await sleep(20);
  }
};
const mouse = (type, x, y, buttons = 0) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });

let list = JSON.parse(readFileSync(new URL('./puzzles.json', import.meta.url), 'utf8')).filter((q) => !only.length || only.some((o) => (o.endsWith('$') ? q.endsWith(o.slice(0, -1)) : q.includes(o))));
list = list.filter((_, i) => i % every === 0);
await open('?puzzle=megaminx');
await sleep(2500);
console.log(await run(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`));

if (session) {
  // Straight from one puzzle to the next, as somebody does who looks around.
  const step = Math.max(1, Math.floor(list.length / session));
  for (let n = 0; n < session; n++) {
    const q = list[(n * step) % list.length];
    await open(q);
    const ready = await run('__cost.ready');
    await sleep(2500);
    const idle = await phase(() => sleep(1000));
    const { processInfo } = await browser('SystemInfo.getProcessInfo');
    const memory = await new Promise((done) => {
      const ids = processInfo.filter((p) => p.type === 'renderer' || p.type === 'GPU').map((p) => `${p.id}`);
      const ps = spawn('powershell', ['-NoProfile', '-Command', `Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $([math]::Round($_.PrivateMemorySize64/1MB))" }`]);
      let text = '';
      ps.stdout.on('data', (d) => (text += d));
      ps.on('close', () => {
        const mb = new Map(text.trim().split(/\s*\n/).map((l) => l.trim().split(' ').map(Number)));
        const of = (type) => processInfo.filter((p) => p.type === type).reduce((s, p) => s + (mb.get(p.id) ?? 0), 0);
        done({ pages: of('renderer'), gpu: of('GPU'), count: processInfo.filter((p) => p.type === 'renderer').length });
      });
    });
    console.log(`${String(n + 1).padStart(3)}  ready ${String(Math.round(ready)).padStart(5)} ms   memory: pages ${String(memory.pages).padStart(5)} MB in ${memory.count}, graphics ${String(memory.gpu).padStart(5)} MB   idle cpu/s: page ${idle.page} gpu ${idle.gpu}   ${q}`);
  }
} else {
  const rows = [];
  for (const q of list) {
    const before = await processes();
    await open(q);
    const ready = await run('__cost.ready');
    await sleep(Math.max(0, 4000 - (await run('performance.now()'))));
    const after = await read();
    const load = { frames: after.frames, calls: after.calls, triangles: Math.round(after.triangles), card: Math.round(after.card), page: Math.round(after.page - before.page), gpu: Math.round(after.gpu - before.gpu) };
    // The pictures may still be on their way: idle starts when they are done.
    let late = 0;
    while (late < 40000 && (await run('window.turnTiles?.waiting ?? 0'))) await sleep(200), (late += 200);
    await sleep(400);
    const idle = await phase(() => sleep(1500));
    const hover = await phase(async () => {
      for (let i = 0; i < 40; i++) {
        await mouse('mouseMoved', 480 + 170 * Math.sin(i / 6), 450 + 150 * Math.sin(i / 9));
        await sleep(20);
      }
      await mouse('mouseMoved', 5, 845);
    });
    const drag = await phase(async () => {
      await mouse('mousePressed', 480, 450, 1);
      for (let i = 0; i < 36; i++) {
        await mouse('mouseMoved', 480 + 140 * Math.sin(i / 7), 450 + 90 * Math.sin(i / 11), 1);
        await sleep(28);
      }
      await mouse('mouseReleased', 480, 450);
      await mouse('mouseMoved', 5, 845);
    });
    await sleep(500);
    const turn = await phase(async () => {
      await run(`(document.querySelector('[data-action="scramble"]') ?? [...document.querySelectorAll('#panel button')].find((x) => /scramble/i.test(x.textContent)))?.click()`);
      await sleep(2000);
    });
    await send('HeapProfiler.collectGarbage');
    const heap = await run('Math.round(performance.memory.usedJSHeapSize / 1e6)');
    const errors = await run('__cost.errors');
    rows.push({ q, ready, late, load, idle, hover, drag, turn, heap, errors });
    const f = (p) => `${String(p.frames).padStart(4)}f ${String(p.calls).padStart(7)}c ${(p.triangles / 1e6).toFixed(1).padStart(7)}Mt ${String(p.page + p.gpu).padStart(5)}ms ${String(p.card).padStart(4)}g`;
    console.log(`${String(Math.round(ready)).padStart(5)} +${String(late).padStart(5)} | load ${f(load)} | idle ${f(idle)} | hover ${f(hover)} | drag ${f(drag)} | turn ${f(turn)} | ${heap}MB ${q}${errors?.length ? ` ERR ${errors[0].slice(0, 120)}` : ''}`);
    if (outFile) writeFileSync(outFile, JSON.stringify(rows, null, 1));
  }
  const sum = (p, k) => rows.reduce((s, r) => s + r[p][k], 0);
  for (const p of ['load', 'idle', 'hover', 'drag', 'turn']) console.log(p.padEnd(5), ['frames', 'calls', 'triangles', 'page', 'gpu', 'card'].map((k) => `${k} ${(sum(p, k) / rows.length).toFixed(0)}`).join('  '), `cpu ${((sum(p, 'page') + sum(p, 'gpu')) / rows.length).toFixed(0)} ms`);
  const ready = rows.map((r) => r.ready).sort((a, b) => a - b);
  console.log('ready median', Math.round(ready[ready.length >> 1]), 'p90', Math.round(ready[Math.floor(0.9 * ready.length)]), 'max', Math.round(ready.at(-1)));
}
await browser('Browser.close');
await sleep(500);
proc.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold it. */ }
process.exit(0);
