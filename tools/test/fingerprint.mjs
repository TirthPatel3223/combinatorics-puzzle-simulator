/** What a test file depends on, as one hash. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Whatever these say holds for every test. */
const SHARED = ['package-lock.json', 'vite.config.ts', 'tools/bake/plugin.mjs', 'tools/bake/groups.mjs'];
/** Static and dynamic imports, exports from elsewhere, and files named by a URL (workers, WebAssembly). */
const PATHS = [/\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g, /\bimport\s*['"]([^'"]+)['"]/g, /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, /\bnew URL\(\s*['"]([^'"]+)['"]/g, /\bvi\.(?:do)?[mM]ock\(\s*['"]([^'"]+)['"]/g];
/** Code that takes in files nobody can see from its imports. */
const HIDDEN = /import\.meta\.glob(?!<[^(]*>\(\[?['"]\.\/|\(\[?['"]\.\/)|['"](?:node:)?(?:fs|child_process)(?:\/promises)?['"]|\bimport\s*\(\s*[^'"\s)]/;

/** The fingerprint of every test file under tests/, by its path; null for one that must always run. */
export function fingerprints(root) {
  const text = new Map();
  const read = (file) => {
    if (!text.has(file)) text.set(file, readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
    return text.get(file);
  };
  const links = new Map();
  /** The files a file names, or null if there may be others. */
  const linksOf = (file) => {
    if (links.has(file)) return links.get(file);
    let out = [];
    if (/\.[mc]?[jt]s$/.test(file)) {
      const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
      if (HIDDEN.test(code)) out = null;
      else {
        // A glob beside the file: all that lies there.
        if (code.includes('import.meta.glob')) out.push(...readdirSync(dirname(file), { recursive: true }).map((f) => resolve(dirname(file), String(f))).filter((f) => f !== file && statSync(f).isFile()));
        for (const pattern of PATHS) {
          for (const [, name] of code.matchAll(pattern)) {
            if (name === 'virtual:baked-geometry') out.push(resolve(root, 'tools/bake/index.json'));
            if (!name.startsWith('.')) continue;
            const at = resolve(dirname(file), name.replace(/\?.*$/, ''));
            const found = [at, `${at}.ts`, `${at}.mjs`, join(at, 'index.ts')].find((f) => existsSync(f) && statSync(f).isFile());
            if (!found) throw new Error(`${relative(root, file)} names ${name}, which is not there`);
            out.push(found);
          }
        }
      }
    }
    links.set(file, out);
    return out;
  };
  const shared = createHash('sha256').update(process.version.split('.')[0]);
  for (const f of SHARED) shared.update(read(resolve(root, f)));
  const base = shared.digest('hex');
  const tests = readdirSync(resolve(root, 'tests'), { recursive: true }).map(String).filter((f) => f.endsWith('.test.ts')).map((f) => resolve(root, 'tests', f));
  return Object.fromEntries(tests.map((test) => {
    const name = (f) => relative(root, f).replaceAll('\\', '/');
    const seen = new Set([test]);
    for (const file of seen) {
      const next = linksOf(file);
      if (!next) return [name(test), null];
      for (const f of next) seen.add(f);
    }
    const hash = createHash('sha256').update(base);
    for (const f of [...seen].sort((a, b) => (name(a) < name(b) ? -1 : 1))) hash.update(`${name(f)}\n`).update(read(f));
    return [name(test), hash.digest('hex').slice(0, 16)];
  }));
}
