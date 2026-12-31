/**
 * Opens puzzles in headless Chrome, several at once, and runs a function of a module on each: what the tools here have in common.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * `names`: puzzle ids, with * at the end for any ending, or none for all. `run(page, entry)` gets `page.js(expression)`; every page
 * has `window.__stage`, the stage of its puzzle. `width` and `height` are those of the window. `before`: a script that runs before
 * the page's own. `skip`: leaves out the puzzles of these numbers in the list.
 */
export async function eachPuzzle(names, run, { pages = Number(process.env.PAGES) || 6, port = Number(process.env.PORT) || 4593, width = 1000, height = 640, query = '', close = true, before = '', skip = () => false } = {}) {
  const server = await createServer({
    root,
    cacheDir: `node_modules/.vite-stickers-${port}`,
    logLevel: 'error',
    server: { port, strictPort: true, hmr: false, watch: null },
    plugins: [{
      name: 'show-stage',
      transform: (code, id) => (id.endsWith('/render/stageHook.ts') ? code.replace('onStage: null', 'onStage: (s) => { window.__stage = s; }') : undefined),
    }],
  });
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const { ALL_ENTRIES } = await server.ssrLoadModule('/tools/stickers/entries.ts');
  const list = ALL_ENTRIES.filter((e) => !names.length || names.some((n) => (n.endsWith('*') ? e.id.startsWith(n.slice(0, -1)) : e.id === n))).filter((_, i) => !skip(i));

  const profile = mkdtempSync(join(tmpdir(), 'stickers-'));
  const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank',
  ]);
  const wsUrl = await new Promise((ok) => {
    let s = '';
    chrome.stderr.on('data', (d) => {
      const m = /ws:\/\/\S+/.exec((s += d));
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
    setTimeout(() => waiting.delete(id) && ok({ error: 'timeout' }), 180000);
  });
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
        return r?.exceptionDetails ? { error: r.exceptionDetails.exception?.description ?? r.exceptionDetails.text } : (r?.result?.value ?? { error: 'no answer' });
      };
      await send(sid, 'Page.enable');
      if (before) await send(sid, 'Page.addScriptToEvaluateOnNewDocument', { source: before });
      // A page in the background gets no animation frames.
      await send(sid, 'Emulation.setFocusEmulationEnabled', { enabled: true });
      await send(sid, 'Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await send(sid, 'Page.navigate', { url: `${base}${e.href}${query}` });
      // Until the scene has meshes and no more are added.
      let [last, still] = [-1, 0];
      for (let i = 0; i < 400 && still < 3; i++) {
        await sleep(120);
        const c = await js('(() => { let c = 0; window.__stage?.scene.traverse((o) => { if (o.isMesh) c += 1 + (o.geometry?.index?.count ?? 0); }); return c; })()');
        still = c > 0 && c === last ? still + 1 : 0;
        last = c;
      }
      const shot = async (clip) => Buffer.from((await send(sid, 'Page.captureScreenshot', { format: 'jpeg', quality: 88, ...(clip && { clip: { ...clip, scale: 1 } }) })).result.data, 'base64');
      await run({ js, shot, send: (m, p) => send(sid, m, p) }, e);
      await send(undefined, 'Target.closeTarget', { targetId });
      if (++done % 50 === 0 || done === total) console.log(`${done}/${total}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(pages, total) }, worker));
  if (close) {
    await Promise.race([send(undefined, 'Browser.close'), sleep(2000)]);
    chrome.kill();
    await server.close();
    await sleep(500);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
  }
}
