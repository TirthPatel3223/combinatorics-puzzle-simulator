/**
 * Pictures of the running app in headless Chrome. Usage: node shots.mjs <dev server url> <out dir> <job file .json>
 * Jobs: [{ "name": "corner", "size": [900, 900], "js": "code run in the page first", "wait": 500, "log": true }]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, jobs] = process.argv.slice(2);
const PORT = 9431;
mkdirSync(out, { recursive: true });
const proc = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'tgs-'))}`, '--no-first-run', '--hide-scrollbars', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
for (let i = 0; i < 240 && !page; i++) {
  await sleep(250);
  page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page'), () => null);
}
process.on('exit', () => proc.kill());
if (!page) throw new Error('Chrome did not start');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
const trouble = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) waiting.get(m.id)?.(m);
  else if (m.method === 'Runtime.exceptionThrown') trouble.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) trouble.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
const run = async (js) => {
  const r = (await send('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true })).result;
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
  return r.result.value;
};
await send('Runtime.enable');
await send('Page.enable');
try {
  let loaded = '';
  for (const j of JSON.parse(readFileSync(jobs, 'utf8'))) {
    const [w, h] = j.size ?? [1280, 860];
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: j.scale ?? 1, mobile: w < 600 });
    const at = j.url ?? '?puzzle=timur-gear-skewb';
    if (loaded !== at || j.reload) {
      await send('Page.navigate', { url: url + at });
      loaded = at;
      for (let i = 0; i < 160; i++) if ((await sleep(250), await run(`return !!window.timurgearskewb || ${!at.includes('timur-gear-skewb')}`))) break;
    }
    await sleep(300);
    const v = j.js ? await run(j.js) : undefined;
    if (typeof v === 'string' && v.startsWith('data:image')) {
      writeFileSync(join(out, `${j.name}.png`), Buffer.from(v.split(',')[1], 'base64'));
      continue;
    }
    if (v !== undefined) console.log(j.name, JSON.stringify(v));
    await sleep(j.wait ?? 700);
    writeFileSync(join(out, `${j.name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  }
} finally {
  console.log(trouble.length ? `console: ${trouble.join('\n')}` : 'console clean');
  await send('Browser.close');
  proc.kill();
}
