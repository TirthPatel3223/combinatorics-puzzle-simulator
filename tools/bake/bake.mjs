/**
 * Makes the ready-made geometry of the puzzles whose pieces are cut with mesh booleans (src/render/baked.ts).
 *
 *   npm run bake                    the engines whose code has changed, and new puzzles
 *   npm run bake -- remold tetra    these engines or puzzles
 *   npm run bake -- --all           everything (about ten minutes)
 *   npm run bake -- --models        only the models
 *   npm run bake -- --scrambles     only the scrambles
 *   npm run bake -- --check         writes nothing; tells which puzzles do not fit their files in another browser (check.mjs)
 *
 * First the models that take long to work out (src/render/modelStore.ts), in Node. Then it opens every puzzle in headless Chrome on a vite server of its own, lets it cut its pieces, and stores what the page
 * hands back in public/geometry/<puzzle>-<hash>.geo and tools/bake/index.json. Commit both. Set CHROME if the browser is not in the usual place.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import { NOISE, difference } from './check.mjs';
import { GROUPS, MODELS, hashOf } from './groups.mjs';
import { INDEX, readIndex, staleGroups } from './plugin.mjs';

const root = resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const out = resolve(root, 'public/geometry');
mkdirSync(out, { recursive: true });
/** Without the entries that JSON leaves out, and to the digits that are stored. */
const clean = (v) => (typeof v === 'number' ? Number(v.toPrecision(10)) + 0 : v === null || typeof v !== 'object' ? v : ArrayBuffer.isView(v) ? v.map(clean) : Array.isArray(v) ? v.map(clean) : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)])));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** BAKE=1 (2, ...) takes other ports, to bake while another checkout does. */
const SHIFT = Number(process.env.BAKE ?? 0);
const PORT = 9393 + SHIFT;
/** BAKE_PAGES=2 opens so many pages at once, where memory is short. */
const PAGES = Number(process.env.BAKE_PAGES) || Math.max(2, Math.min(6, Math.floor(availableParallelism() / 3)));
/** So many scrambles are stored of a puzzle, if finding one takes longer than this, ms. */
const STORED = 24;
const QUICK = 20;
const LARGE = 100 * 1024;

const index = readIndex(root);
/** What the pages have sent, by puzzle. */
const sent = new Map();
const server = await createServer({
  root,
  // Its own: another vite server at work here would swap the shared one from under the pages.
  cacheDir: 'node_modules/.vite-bake',
  logLevel: 'error',
  server: { port: 4391 + SHIFT, strictPort: true, hmr: false, watch: null },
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
const only = args.includes('--scrambles');
const todo = only ? [] : [...pages].filter(([key]) => {
  const group = index.files[key]?.[0];
  if (names.length) return names.includes(key) || names.includes(group);
  if (check) return !!group;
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
  writeFileSync(resolve(root, INDEX), `${JSON.stringify({ groups: sorted(index.groups), files: sorted(index.files), plain: [...plain].filter((k) => pages.has(k)).sort(), quick: [...quick].filter((k) => pages.has(k)).sort() }, null, 1).replace(/\[\n\s+"([^"]+)",\n\s+"([^"]+)"\n\s+\]/g, '["$1", "$2"]')}\n`);
};
const plain = new Set(index.plain);
/** Puzzles whose scrambles are found so fast that none are stored. */
const quick = new Set(index.quick);

// The models. What a puzzle's model stores must come back from the file as it was.
const { encodeParts, decodeParts, recordParts } = await server.ssrLoadModule('/src/render/modelStore.ts');
const models = new Set();
const unlike = [];
if (check) {
  // The whole models, not only what is stored of them.
  const all = [];
  for (const [engine, { make }] of Object.entries(MODELS)) {
    const [ids, model] = await make((file) => server.ssrLoadModule(`/src/${engine}/${file}`));
    for (const id of ids) if (!names.length || names.includes(id) || names.includes(engine)) all.push([engine, id, model(id)]);
  }
  const real = Object.fromEntries(Object.getOwnPropertyNames(Math).map((k) => [k, Math[k]]));
  (0, eval)(NOISE);
  const other = await createServer({ root, cacheDir: 'node_modules/.vite-bake-check', optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null } });
  // As in a page: what is stored comes from the file, the rest is worked out there.
  const { decodeParts: decode, provideModel } = await other.ssrLoadModule('/src/render/modelStore.ts');
  for (const [engine, { make }] of Object.entries(MODELS)) {
    const own = all.filter(([e]) => e === engine);
    if (!own.length) continue;
    const [, model] = await make((file) => other.ssrLoadModule(`/src/${engine}/${file}`));
    for (const [, id, was] of own) {
      const file = index.files[`${id}.model`];
      if (file) provideModel(id, decode(gunzipSync(readFileSync(join(out, `${id}.model-${file[1]}.geo`))).toString()));
      const d = difference(was, model(id), 1e-5);
      if (d) unlike.push(`${id} (model) ${d}`);
    }
    console.log(`${engine}: ${own.length} models compared`);
  }
  await other.close();
  for (const k of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'hypot', 'exp', 'log', 'pow', 'cbrt']) Math[k] = real[k];
  console.log(unlike.join('\n') || 'all alike');
} else for (const [engine, { make }] of Object.entries(only ? {} : MODELS)) {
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
if (!check) save();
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

async function openPage(more = '') {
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
  if (check) await send('Page.addScriptToEvaluateOnNewDocument', { source: NOISE });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: SINK + more });
  const close = async () => {
    ws.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`);
  };
  return { send, close, run: async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value };
}

/** A page keeps memory of every puzzle it has opened, several GB after a hundred: a fresh one after each dozen. */
const FRESH = 12;
async function eachInPages(queue, more, work) {
  await Promise.all(Array.from({ length: PAGES }, async () => {
    let page = await openPage(more);
    let opened = 0;
    for (let next; (next = queue.shift()); opened++) {
      if (opened === FRESH) {
        await page.close();
        page = await openPage(more);
        opened = 0;
      }
      await work(page, next);
    }
    await page.close();
  }));
}

const failed = [];
const { unpackGeometry } = await server.ssrLoadModule('/src/render/geometryFile.ts');
let total = 0;
await eachInPages([...todo], '', async (page, [key, href]) => {
  sent.delete(key);
  await page.send('Page.navigate', { url: base + href });
  let drawn = 0;
  let error = null;
  let since = Date.now();
  let again = 0;
  for (const from = Date.now(); Date.now() - from < 240000 && !sent.has(key) && !error; ) {
    await sleep(100);
    // Vite answers 504 to a page that asks while it bundles a new dependency: such a page never starts.
    if (Date.now() - since > 15000 && !(await page.run('!!window.__baking || !!window.__drawn'))) {
      since = Date.now();
      await page.send('Page.navigate', { url: base + href });
    }
    error = await page.run('window.__error ?? null');
    // The same while the page is already running.
    if (/dynamically imported module/.test(error ?? '') && again++ < 5) {
      error = null;
      await sleep(1000);
      await page.send('Page.navigate', { url: base + href });
    }
    // Drawn without having cut anything: this puzzle needs no file.
    if (!(await page.run('!!window.__baking')) && (await page.run('!!window.__drawn')) && ++drawn > 8) break;
  }
  const got = sent.get(key);
  if (got && check) {
    if (process.env.BAKE_KEEP) writeFileSync(join(process.env.BAKE_KEEP, key), got.bytes);
    const file = readFileSync(join(out, `${key}-${index.files[key][1]}.geo`));
    const [was, now] = [gunzipSync(file), got.bytes].map((b) => unpackGeometry(new Uint8Array(b)));
    const d = difference(was, now, 1e-4);
    if (d) {
      unlike.push(`${key} ${d}`);
      console.log(`${key} ${d}`);
    }
  } else if (got) {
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
});

if (check) {
  console.log(unlike.length ? `NOT ALIKE:\n${unlike.join('\n')}` : failed.length ? `NOT CHECKED: ${failed.join(', ')}` : 'Every file fits.');
  chrome.kill();
  await server.close();
  process.exit(unlike.length || failed.length ? 1 : 0);
}

// The scrambles that take long to find (src/render/readyScrambles.ts): each page finds some more after a click on Scramble.
const FIND = `(async () => {
  const { engine, make } = window.__scrambler;
  const plainData = (v, at) => {
    if (typeof v === 'number' ? !Number.isFinite(v) : v !== null && !['string', 'boolean', 'object'].includes(typeof v)) throw new Error(at + ' is no plain data');
    if (v === null || typeof v !== 'object') return;
    if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) throw new Error(at + ' is a ' + v.constructor.name);
    for (const [k, x] of Object.entries(v)) if (Array.isArray(v) || x !== undefined) plainData(x, at + '.' + k);
  };
  try {
    make();
    const list = [];
    const from = performance.now();
    while (list.length < ${STORED}) {
      list.push(make());
      if (list.length === 4 && (performance.now() - from) / 4 < ${QUICK}) return { engine, ms: (performance.now() - from) / 4 };
      await new Promise((r) => setTimeout(r));
    }
    plainData(list, 'scramble');
    return { engine, ms: (performance.now() - from) / list.length, text: JSON.stringify(list) };
  } catch (e) {
    return { engine, error: String(e.stack ?? e) };
  }
})()`;
const wanted = check ? [] : [...pages].filter(([key]) => {
  const group = index.files[`${key}.scrambles`]?.[0];
  if (names.length) return names.includes(key) || names.includes(group) || names.includes(group?.slice(0, -10)) || names.includes(index.files[key]?.[0]);
  return args.includes('--all') || (group ? stale.has(group) : !quick.has(key));
});
if (wanted.length) console.log(`${wanted.length} puzzles to scramble`);
await eachInPages([...wanted], '; window.__bakeScrambles = true; delete window.__bake;', async (page, [key, href]) => {
  await page.send('Page.navigate', { url: base + href });
  let found = null;
  for (const from = Date.now(); Date.now() - from < 60000; ) {
    await sleep(100);
    if (!(await page.run('!!window.__drawn'))) continue;
    const asked = await page.run(`(() => {
      const b = document.querySelector('[data-action="scramble"]') ?? [...document.querySelectorAll('#panel button')].find((x) => /scramble/i.test(x.textContent));
      if (!window.__clicked && b && !b.disabled) { b.click(); window.__clicked = performance.now(); }
      return window.__scrambler ? 'yes' : window.__clicked && performance.now() - window.__clicked > 400 ? 'no' : '';
    })()`);
    if (asked === 'yes') found = await page.run(FIND);
    if (asked) break;
  }
  delete index.files[`${key}.scrambles`];
  quick.delete(key);
  if (found?.error) {
    failed.push(`${key} (scrambles)`);
    console.log(`${key}: FAILED ${found.error}`);
  } else if (found?.text) {
    // The longest ones, with thousands of turns in all, get by with fewer.
    let list = JSON.parse(found.text);
    while (list.length > 8 && gzipSync(JSON.stringify(list)).length > LARGE) list = list.slice(0, Math.floor(list.length * 0.8));
    const size = store(`${key}.scrambles`, `${found.engine}.scrambles`, Buffer.from(JSON.stringify(list)));
    console.log(`${key}: ${found.ms.toFixed(0)} ms a scramble, ${(size / 1024).toFixed(0)} kB`);
  } else quick.add(key);
});
{
  const tried = new Set(wanted.map(([key]) => key));
  for (const g of new Set(Object.values(index.files).map(([g]) => g).filter((g) => g.endsWith('.scrambles')))) {
    const own = Object.keys(index.files).filter((k) => index.files[k][0] === g).map((k) => k.slice(0, -10));
    if (own.every((k) => tried.has(k))) index.groups[g] = hashOf(root, g);
  }
}

// Only an engine whose puzzles have all been done counts as up to date.
const done = new Set(todo.map(([key]) => key));
for (const g of new Set(Object.values(index.files).map(([g]) => g))) {
  if (g.endsWith('.model') || g.endsWith('.scrambles')) continue;
  if (!GROUPS[g]) throw new Error(`tools/bake/groups.mjs does not say which files ${g} is made from`);
  const own = Object.keys(index.files).filter((k) => index.files[k][0] === g);
  if (own.every((k) => (done.has(k) && !failed.includes(k)) || !pages.has(k))) index.groups[g] = hashOf(root, g);
}
// Files of puzzles that are gone.
for (const key of Object.keys(index.files)) if (!pages.has(key.replace(/\.scrambles$/, '')) && !(only ? key.endsWith('.model') : models.has(key))) delete index.files[key];
// And groups that have no files any more, as when all scrambles of an engine have become quick: nothing would ever bring them up to date.
for (const g of Object.keys(index.groups)) if (!Object.values(index.files).some(([own]) => own === g)) delete index.groups[g];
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
