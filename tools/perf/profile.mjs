/**
 * Where the time goes while one puzzle loads: a CPU profile of the built site, summed by function.
 *
 *   node tools/perf/profile.mjs "?puzzle=hanoiminx" [--url http://localhost:4199/] [--scramble] [--top 25]
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const query = args.find((a) => a.startsWith('?'));
const base = opt('url', 'http://localhost:4199/');
const PORT = 9395;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profileDir = mkdtempSync(join(tmpdir(), 'profile-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--window-size=1360,850', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 80 && !targets; i++) {
  await sleep(250);
  targets = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json(), () => null);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === 'Runtime.exceptionThrown') console.log('exception:', d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled') console.log('console:', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  pending.get(d.id)?.(d.result);
  pending.delete(d.id);
};
const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Page.navigate', { url: `${base}?puzzle=megaminx` });
await sleep(2500);
await send('Profiler.enable');
await send('Profiler.setSamplingInterval', { interval: 200 });
const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
if (args.includes('--scramble')) {
  await send('Page.navigate', { url: base + query });
  await sleep(3000);
  await send('Profiler.start');
  await run(`document.querySelector('[data-action="scramble"]').click()`);
  await sleep(Number(opt('wait', '1500')));
} else {
  await send('Profiler.start');
  await send('Page.navigate', { url: base + query });
  await sleep(Number(opt('wait', '4000')));
}
const { profile } = await send('Profiler.stop');
const self = new Map();
const total = new Map();
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber + 1}`;
profile.samples.forEach((s, i) => {
  const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
  self.set(name(byId.get(s)), (self.get(name(byId.get(s))) ?? 0) + dt);
  const seen = new Set();
  for (let n = s; n !== undefined; n = parent.get(n)) seen.add(name(byId.get(n)));
  for (const k of seen) total.set(k, (total.get(k) ?? 0) + dt);
});
const top = Number(opt('top', '25'));
const show = (title, map) => {
  console.log(`\n${title}`);
  for (const [k, v] of [...map].filter(([k]) => !/^\((root|idle|program)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${v.toFixed(0).padStart(6)} ms  ${k}`);
};
show('self', self);
show('total', total);
console.log(await run('JSON.stringify(performance.getEntriesByType("resource").map((e) => [e.name.split("/").pop().slice(0, 60), Math.round(e.startTime), Math.round(e.responseEnd)]))'));
chrome.kill();
await sleep(400);
try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* Chrome may still hold it. */ }
process.exit(0);
