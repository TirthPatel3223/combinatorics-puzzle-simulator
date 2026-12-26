/**
 * Drives the running dev server in headless Chrome and writes screenshots.
 *   node tools/clocks/shot.mjs <base url> <out dir> <job.json>
 * job: [{ url, w, h, steps: [{ js }, { wait }, { shot }, { size: [w, h] }, { move: [x, y] }, { click: [x, y], shift }] }]
 * GPU=1 draws on the graphics card: real speed, and light on the processor. Prints what each `js` step returns, and every console error.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [base, out, jobFile] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'clockshot-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', ...(process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--hide-scrollbars', 'about:blank',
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
        const r = (await send('Runtime.evaluate', { expression: s.js, awaitPromise: true, returnByValue: true })).result;
        // `save` writes a data URL that the script returned.
        if (s.save && r.result?.value) writeFileSync(join(out, s.save), Buffer.from(r.result.value.split(',')[1], 'base64'));
        else console.log(job.url, JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description));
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
  // Chrome may close the socket before it answers.
  await Promise.race([send('Browser.close'), sleep(2000)]);
  chrome.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
// Chrome's children can keep the pipe open.
process.exit(0);
