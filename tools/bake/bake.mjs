/**
 * Makes the ready-made geometry of the puzzles whose pieces are cut with mesh booleans (src/render/baked.ts).
 *
 *   npm run bake                    the engines whose code has changed, and new puzzles
 *   npm run bake -- remold tetra    these engines or puzzles
 *   npm run bake -- --all           everything (about ten minutes)
 *   npm run bake -- --models        only the models
 *
 * First the models that take long to work out (src/render/modelStore.ts), in Node. Then it opens every puzzle in headless Chrome on a vite server of its own, lets it cut its pieces, and stores what the page
 * hands back in public/geometry/<puzzle>-<hash>.geo and tools/bake/index.json. Commit both. Set CHROME if the browser is not in the usual place.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import { GROUPS, MODELS, hashOf } from './groups.mjs';
import { INDEX, readIndex, staleGroups } from './plugin.mjs';

const root = resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const out = resolve(root, 'public/geometry');
mkdirSync(out, { recursive: true });
/** Without the entries that JSON leaves out, and to the digits that are stored. */
const clean = (v) => (typeof v === 'number' ? Number(v.toPrecision(10)) + 0 : v === null || typeof v !== 'object' ? v : ArrayBuffer.isView(v) ? v.map(clean) : Array.isArray(v) ? v.map(clean) : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)])));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9393;
const PAGES = 3;

const index = readIndex(root);
/** What the pages have sent, by puzzle. */
const sent = new Map();
const server = await createServer({
  root,
  logLevel: 'error',
  server: { port: 4391, hmr: false, watch: null },
  plugins: [{
    name: 'bake-sink',
    configureServer(s) {
      s.middlewares.use('/__bake', (req, res) => {
        const q = new URL(req.url, 'http://x').searchParams;
        const parts = [];
        req.on('data', (d) => parts.push(d));
        req.on('end', () => {
          sent.set(q.get('key'), { group: q.get('group'), before: +q.get('before'), after: +q.get('after'), bytes: Buffer.concat(parts) });
          res.end('ok');
        });
      });
    },
  }],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const { PUZZLE_LIBRARY } = await server.ssrLoadModule('/src/ui/puzzleLibrary.ts');
const { puzzleHref } = await server.ssrLoadModule('/src/ui/puzzleTabs.ts');
const { geometryKey } = await server.ssrLoadModule('/src/render/bakedFiles.ts');
const pages = new Map(PUZZLE_LIBRARY.flatMap((e) => (e.models ? e.models.map((m) => puzzleHref(m)) : [e.href])).map((href) => {
  const params = new URLSearchParams(href.slice(href.indexOf('?')));
  const puzzle = params.get('puzzle');
  return [puzzle === 'cuboids' ? null : geometryKey(puzzle, params), href.slice(href.indexOf('?'))];
}).filter(([key]) => key));

const stale = new Set(staleGroups(root, index));
const names = args.filter((a) => !a.startsWith('--'));
const todo = [...pages].filter(([key]) => {
  const group = index.files[key]?.[0];
  if (names.length) return names.includes(key) || names.includes(group);
  return args.includes('--all') || (group ? stale.has(group) : !index.plain.includes(key));
});

const store = (key, group, bytes) => {
  const packed = gzipSync(bytes, { level: 9 });
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  for (const f of readdirSync(out)) if (f.endsWith('.geo') && f.slice(0, -13) === key) rmSync(join(out, f));
  writeFileSync(join(out, `${key}-${hash}.geo`), packed);
  index.files[key] = [group, hash];
  return packed.length;
};
const save = () => {
  const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(resolve(root, INDEX), `${JSON.stringify({ groups: sorted(index.groups), files: sorted(index.files), plain: [...plain].filter((k) => pages.has(k)).sort() }, null, 1).replace(/\[\n\s+"([^"]+)",\n\s+"([^"]+)"\n\s+\]/g, '["$1", "$2"]')}\n`);
};
const plain = new Set(index.plain);

// The models. What a puzzle's model stores must come back from the file as it was.
const { encodeParts, decodeParts, recordParts } = await server.ssrLoadModule('/src/render/modelStore.ts');
const models = new Set();
for (const [engine, { make }] of Object.entries(MODELS)) {
  const group = `${engine}.model`;
  const [ids, model] = await make((file) => server.ssrLoadModule(`/src/${engine}/${file}`));
  for (const id of ids) models.add(`${id}.model`);
  const wanted = ids.filter((id) => (names.length ? names.includes(id) || names.includes(engine) || names.includes(group) : args.includes('--all') || stale.has(group) || !index.files[`${id}.model`]));
  let size = 0;
  const from = Date.now();
  for (const id of wanted) {
    const parts = {};
    recordParts((key, part, value) => {
      if (key === id) parts[part] = value;
    });
    model(id);
    recordParts(null);
    if (!Object.keys(parts).length) continue;
    const text = encodeParts(parts);
    if (!isDeepStrictEqual(clean(parts), clean(decodeParts(text)))) throw new Error(`${id}: its model does not survive being stored`);
    size += store(`${id}.model`, group, Buffer.from(text));
  }
  if (wanted.length === ids.length) index.groups[group] = hashOf(root, group);
  if (wanted.length) console.log(`${engine}: ${wanted.length} models, ${(size / 1024 / wanted.length).toFixed(0)} kB each, ${((Date.now() - from) / 1000).toFixed(0)} s`);
}
save();
if (args.includes('--models')) {
  await server.close();
  process.exit(0);
}
console.log(`${todo.length} puzzles to open`);

const profile = mkdtempSync(join(tmpdir(), 'bake-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--window-size=900,700',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], { stdio: 'ignore' });
for (let i = 0; i < 80; i++) {
  await sleep(250);
  if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.ok, () => false)) break;
}

const SINK = `window.__bake = (group, key, bytes, t) => {
  fetch('/__bake?' + new URLSearchParams({ group, key, before: t.before, after: t.after }), { method: 'POST', body: bytes });
};
(() => {
  const P = WebGL2RenderingContext.prototype, bind = P.bindFramebuffer;
  P.bindFramebuffer = function (t, f) { this.__f = f; return bind.call(this, t, f); };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const o = P[n];
    P[n] = function (...a) { if (!this.__f) window.__drawn = true; return o.apply(this, a); };
  }
  const oe = console.error; console.error = (...a) => { window.__error = a.map(String).join(' '); oe(...a); };
  addEventListener('unhandledrejection', (e) => { window.__error = String(e.reason?.stack ?? e.reason); });
})()`;

async function openPage() {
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
  const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: SINK });
  return { send, run: async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true }))?.result?.value };
}

const failed = [];
let total = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: PAGES }, async () => {
  const page = await openPage();
  for (let next; (next = queue.shift()); ) {
    const [key, href] = next;
    sent.delete(key);
    await page.send('Page.navigate', { url: base + href });
    let drawn = 0;
    let error = null;
    let since = Date.now();
    for (const from = Date.now(); Date.now() - from < 240000 && !sent.has(key) && !error; ) {
      await sleep(100);
      // Vite answers 504 to a page that asks while it bundles a new dependency: such a page never starts.
      if (Date.now() - since > 15000 && !(await page.run('!!window.__baking || !!window.__drawn'))) {
        since = Date.now();
        await page.send('Page.navigate', { url: base + href });
      }
      error = await page.run('window.__error ?? null');
      // Drawn without having cut anything: this puzzle needs no file.
      if (!(await page.run('!!window.__baking')) && (await page.run('!!window.__drawn')) && ++drawn > 8) break;
    }
    const got = sent.get(key);
    if (got) {
      const size = store(key, got.group, got.bytes);
      plain.delete(key);
      total += size;
      console.log(`${key}: ${got.before} -> ${got.after} triangles, ${(size / 1024).toFixed(0)} kB`);
    } else if (drawn > 8) plain.add(key);
    else {
      failed.push(key);
      console.log(`${key}: FAILED ${error ?? 'nothing came'}`);
    }
    sent.delete(key);
  }
}));

// Only an engine whose puzzles have all been done counts as up to date.
const done = new Set(todo.map(([key]) => key));
for (const g of new Set(Object.values(index.files).map(([g]) => g))) {
  if (g.endsWith('.model')) continue;
  if (!GROUPS[g]) throw new Error(`tools/bake/groups.mjs does not say which files ${g} is made from`);
  const own = Object.keys(index.files).filter((k) => index.files[k][0] === g);
  if (own.every((k) => (done.has(k) && !failed.includes(k)) || !pages.has(k))) index.groups[g] = hashOf(root, g);
}
// Files of puzzles that are gone.
for (const key of Object.keys(index.files)) if (!pages.has(key) && !models.has(key)) delete index.files[key];
for (const f of readdirSync(out)) if (f.endsWith('.geo') && index.files[f.slice(0, -13)]?.[1] !== f.slice(-12, -4)) rmSync(join(out, f));
save();
console.log(`${(total / 1e6).toFixed(1)} MB written${failed.length ? `, FAILED: ${failed.join(', ')}` : ''}`);
chrome.kill();
await server.close();
await sleep(300);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {
  // Chrome may still hold it.
}
process.exit(failed.length ? 1 : 0);
