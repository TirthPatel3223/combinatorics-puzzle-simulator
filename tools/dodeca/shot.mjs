/**
 * Drives the running dev server in headless Chrome and writes screenshots.
 *   node tools/dodeca/shot.mjs <base url> <out dir> <job.json>
 * job: [{ url, w, h, steps: [{ js }, { wait }, { shot }, { size: [w, h] }, { move: [x, y] }, { click: [x, y], shift }] }]
 * Prints what each `js` step returns, and every console error.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [base, out, jobFile] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'dodecashot-'));
/** Starts Chrome and waits for its address; a busy machine sometimes needs a second try. */
const start = (dir) => new Promise((ok) => {
  const c = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', 'about:blank',
  ]);
  const late = setTimeout(() => {
    c.kill();
    ok(null);
  }, 30000);
  let text = '';
  c.stderr.on('data', (d) => {
    text += d;
    const m = /ws:\/\/\S+/.exec(text);
    if (!m) return;
    clearTimeout(late);
    ok([c, m[0]]);
  });
});
let started = null;
for (let k = 0; k < 4 && !started; k++) started = await start(join(profile, String(k)));
if (!started) throw new Error('Chrome did not start');
const [chrome, wsUrl] = started;
const ws = new WebSocket(wsUrl);
await new Promise((ok) => (ws.onopen = ok));
let n = 0;
const waiting = new Map();
const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) {
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
};
let sessionId;
const send = (method, params = {}) => new Promise((ok) => {
  waiting.set(++n, ok);
  ws.send(JSON.stringify({ id: n, method, params, sessionId }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const target = (await send('Target.createTarget', { url: 'about:blank' })).result.targetId;
  sessionId = (await send('Target.attachToTarget', { targetId: target, flatten: true })).result.sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  for (const job of JSON.parse(readFileSync(jobFile, 'utf8'))) {
    await size(job.w ?? 1280, job.h ?? 820);
    await send('Page.navigate', { url: base + job.url });
    await sleep(job.load ?? 2500);
    for (const s of job.steps ?? []) {
      if (s.size) await size(...s.size);
      if (s.wait) await sleep(s.wait);
      if (s.js) {
        // No answer means that the page was still being replaced by the next one.
        let r;
        for (let k = 0; k < 20 && !r; k++) {
          if (k) await sleep(500);
          r = (await send('Runtime.evaluate', { expression: s.js, awaitPromise: true, returnByValue: true })).result;
        }
        console.log(job.url, JSON.stringify(r?.result?.value ?? r?.exceptionDetails?.exception?.description));
      }
      const mouse = (type, [x, y], extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
      if (s.move) await mouse('mouseMoved', s.move);
      if (s.click) {
        const o = { button: 'left', clickCount: 1, modifiers: s.shift ? 8 : 0 };
        await mouse('mousePressed', s.click, { ...o, buttons: 1 });
        await mouse('mouseReleased', s.click, o);
      }
      if (s.shot) {
        const r = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(join(out, s.shot), Buffer.from(r.result.data, 'base64'));
      }
    }
  }
} finally {
  console.log(errors.length ? 'console errors:\n' + [...new Set(errors)].join('\n') : 'no console errors');
  await send('Browser.close').catch(() => {});
  chrome.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
