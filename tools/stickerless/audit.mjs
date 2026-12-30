/**
 * Looks for black insides. Opens puzzles in headless Chrome and measures how much of the picture is near black: solved, and cut open
 * through the middle (the camera's near plane), where every inner wall shows. A stickerless puzzle must have none in either.
 *
 *   node tools/stickerless/audit.mjs <out dir> <puzzle ids, * at the end for any ending, or --all> [--scramble] [--shots]
 *
 * Writes <out dir>/audit.json, and with --shots a picture of each puzzle: solved, cut open and, with --scramble, during and after a scramble.
 * PAGES=6 opens so many at once, PORT=4591 the server's port.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
if (!out || (!names.length && !flag('--all'))) throw new Error('usage: audit.mjs <out dir> <puzzle ids, or --all>');
mkdirSync(out, { recursive: true });
const PAGES = Number(process.env.PAGES) || 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await createServer({
  root,
  cacheDir: 'node_modules/.vite-audit',
  logLevel: 'error',
  server: { port: Number(process.env.PORT) || 4591, strictPort: true, hmr: false, watch: null },
  plugins: [{
    name: 'audit-stage',
    transform: (code, id) => (id.endsWith('/render/stageHook.ts') ? code.replace('onStage: null', 'onStage: (s) => { window.__stage = s; }') : undefined),
  }],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const { PUZZLE_LIBRARY } = await server.ssrLoadModule('/src/ui/puzzleLibrary.ts');
const { puzzleHref } = await server.ssrLoadModule('/src/ui/puzzleTabs.ts');
let list = PUZZLE_LIBRARY.flatMap((e) => (e.models ? e.models.map((m) => ({ id: m, title: `${e.title} / ${m}`, href: puzzleHref(m) })) : [{ id: e.id, title: e.title, href: e.href }]));
list = list.map((e) => ({ ...e, href: e.href.slice(e.href.indexOf('?')) }));
if (names.length) list = list.filter((e) => names.some((n) => (n.endsWith('*') ? e.id.startsWith(n.slice(0, -1)) : e.id === n)));

/** Runs in the page. */
const measure = async (opts) => {
  const s = window.__stage;
  const { renderer, scene, camera } = s;
  const cv = renderer.domElement;
  const S = 360;
  const sheet = document.createElement('canvas');
  const n = opts.scramble ? 4 : 2;
  sheet.width = S * n;
  sheet.height = S;
  const g = sheet.getContext('2d', { willReadFrequently: true });
  const flat = new Map();
  const basic = (m) => {
    if (!flat.has(m)) {
      const Basic = window.__Basic;
      const b = new Basic({ color: m.color ?? 0xffffff, vertexColors: m.vertexColors, map: m.map ?? null, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, toneMapped: false, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
      flat.set(m, b);
    }
    return flat.get(m);
  };
  const near = camera.near;
  const draw = (at, cut, plain) => {
    camera.near = cut === null ? near : camera.position.length() + cut;
    camera.updateProjectionMatrix();
    const was = [];
    if (plain) scene.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      was.push([o, o.material]);
      o.material = Array.isArray(o.material) ? o.material.map(basic) : basic(o.material);
    });
    renderer.render(scene, camera);
    const side = Math.min(cv.width, cv.height);
    g.clearRect(at * S, 0, S, S);
    g.drawImage(cv, (cv.width - side) / 2, (cv.height - side) / 2, side, side, at * S, 0, S, S);
    for (const [o, m] of was) o.material = m;
    camera.near = near;
    camera.updateProjectionMatrix();
    const px = g.getImageData(at * S, 0, S, S).data;
    let [dark, all] = [0, 0];
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) {
      all++;
      if (Math.max(px[i], px[i + 1], px[i + 2]) < 70) dark++;
    }
    return all ? dark / all : -1;
  };
  const cuts = [-0.5, 0, 0.35].map((d) => [draw(1, d, true), d]).sort(([a], [b]) => b - a);
  const r = { solved: draw(0, null, true), cut: cuts[0][0] };
  if (opts.shots) {
    draw(0, null, false);
    // The darkest cut, or the one through the middle.
    draw(1, cuts[0][0] > 0.005 ? cuts[0][1] : 0, false);
  }
  if (opts.scramble) {
    const btn = [...document.querySelectorAll('#panel button')].find((b) => /^\s*(scramble|shuffle|mix)/i.test(b.textContent));
    if (!btn) r.note = 'no scramble button';
    else {
      btn.click();
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      r.during = 0;
      for (let i = 0; i < 12; i++) {
        await wait(170 + 37 * (i % 3));
        const d = draw(2, null, true);
        if (d >= r.during) {
          r.during = d;
          if (opts.shots) draw(2, null, false);
        }
      }
      for (let i = 0; i < 12 && document.querySelector('.scramble__text .is-ahead'); i++) await wait(200);
      await wait(900);
      r.after = draw(3, null, true);
      const all = document.querySelectorAll('.scramble__text span').length;
      r.played = `${all - document.querySelectorAll('.scramble__text .is-ahead').length}/${all}`;
      if (opts.shots) draw(3, null, false);
    }
  }
  if (opts.shots) {
    const back = document.createElement('canvas');
    [back.width, back.height] = [sheet.width, sheet.height];
    const b = back.getContext('2d');
    b.fillStyle = '#c9ced6';
    b.fillRect(0, 0, back.width, back.height);
    b.drawImage(sheet, 0, 0);
    r.image = back.toDataURL('image/jpeg', 0.85);
  }
  return r;
};

const profile = mkdtempSync(join(tmpdir(), 'audit-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank',
]);
const wsUrl = await new Promise((ok) => {
  let s = '';
  chrome.stderr.on('data', (d) => {
    s += d;
    const m = /ws:\/\/\S+/.exec(s);
    if (m) ok(m[0]);
  });
});
const ws = new WebSocket(wsUrl);
await new Promise((ok) => (ws.onopen = ok));
let n = 0;
const waiting = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (!m.id) return;
  waiting.get(m.id)?.(m);
  waiting.delete(m.id);
};
const send = (sessionId, method, params = {}) => new Promise((ok) => {
  const id = ++n;
  waiting.set(id, ok);
  ws.send(JSON.stringify({ id, method, params, sessionId }));
  setTimeout(() => waiting.delete(id) && ok({ error: 'timeout' }), 60000);
});
const file = join(out, 'audit.json');
const results = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const queue = [...list];
const total = queue.length;
let done = 0;
const worker = async () => {
  while (queue.length) {
    const e = queue.shift();
    const targetId = (await send(undefined, 'Target.createTarget', { url: 'about:blank', newWindow: true })).result.targetId;
    const sid = (await send(undefined, 'Target.attachToTarget', { targetId, flatten: true })).result.sessionId;
    const js = async (expression) => {
      const r = (await send(sid, 'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result;
      return r?.exceptionDetails ? { error: r.exceptionDetails.exception?.description ?? r.exceptionDetails.text } : r?.result?.value;
    };
    await send(sid, 'Page.enable');
    // A page in the background gets no animation frames.
    await send(sid, 'Emulation.setFocusEmulationEnabled', { enabled: true });
    await send(sid, 'Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false });
    await send(sid, 'Page.navigate', { url: `${base}${e.href}` });
    // Until the scene has meshes and no more are added.
    let [last, still] = [-1, 0];
    for (let i = 0; i < 400 && still < 3; i++) {
      await sleep(120);
      const c = await js('(() => { let c = 0; window.__stage?.scene.traverse((o) => { if (o.isMesh) c += 1 + (o.geometry?.index?.count ?? 0); }); return c; })()');
      still = c > 0 && c === last ? still + 1 : 0;
      last = c;
    }
    const three = await js("import('/node_modules/.vite-audit/deps/three.js').then((m) => { window.__Basic = m.MeshBasicMaterial; return 1; })");
    const r = three === 1 ? await js(`(${measure})(${JSON.stringify({ scramble: flag('--scramble'), shots: flag('--shots') })})`) : three;
    if (r?.image) {
      writeFileSync(join(out, `${e.id.replace(/\W+/g, '_')}.jpg`), Buffer.from(r.image.split(',')[1], 'base64'));
      delete r.image;
    }
    results[e.id] = { title: e.title, ...(r ?? { error: 'nothing measured' }) };
    await send(undefined, 'Target.closeTarget', { targetId });
    if (++done % 25 === 0 || done === total) {
      console.log(`${done}/${total}`);
      writeFileSync(file, JSON.stringify(results, null, 1));
    }
  }
};
await Promise.all(Array.from({ length: Math.min(PAGES, total) }, worker));
writeFileSync(file, JSON.stringify(results, null, 1));
await Promise.race([send(undefined, 'Browser.close'), sleep(2000)]);
chrome.kill();
await server.close();
await sleep(500);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
process.exit(0);
