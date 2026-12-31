/**
 * What a test file depends on, as one hash.
 *
 * The bundler puts each test file together with all it imports and leaves out what is not used, as it does for the site; the hash is of
 * the code that remains. So a new function in a shared file, a comment or a type changes nothing for tests that do not use it. Tests with
 * code whose files cannot be seen that way get a hash of all files they name, directly or through others, or none: those always run.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { rolldown } from 'rolldown';

/** Whatever these say holds for every test: after a change to one of them, all run. */
const SHARED = ['package-lock.json', 'vite.config.ts', 'tsconfig.json', 'tests/setup.ts', 'tests/ready.ts', 'src/render/modelStore.ts', 'src/render/geometryFile.ts', 'tools/bake/plugin.mjs', 'tools/bake/groups.mjs', 'tools/test/fingerprint.mjs'];
/**
 * Hands out ready-made models and pieces. They count only while the code that made them is unchanged, and every test that asks for them
 * names that code as well, to do it itself if need be: so what they are follows from the rest of the hash.
 */
const READY = 'tests/ready.ts';
/** Static and dynamic imports, exports from elsewhere, and files named by a URL (workers, WebAssembly). */
const PATHS = [/\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g, /\bimport\s*['"]([^'"]+)['"]/g, /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, /\bnew URL\(\s*['"]([^'"]+)['"]/g, /\bvi\.(?:do)?[mM]ock\(\s*['"]([^'"]+)['"]/g];
/** Code that takes in files nobody can see from its imports. */
const HIDDEN = /import\.meta\.glob(?!<[^(]*>\(\[?['"]\.\/|\(\[?['"]\.\/)|['"](?:node:)?(?:fs|child_process)(?:\/promises)?['"]|\bimport\s*\(\s*[^'"\s)]/;

/** The code a test file runs, all in one, or null if there may be more to it. */
async function codeOf(root, test) {
  const bundle = await rolldown({
    input: test,
    cwd: root,
    logLevel: 'silent',
    // Packages are fixed by package-lock.json.
    external: (id) => !/^(?:[./]|[A-Za-z]:)/.test(id) && !id.startsWith('virtual:') && !id.startsWith('\0'),
    plugins: [{
      name: 'files-that-are-not-code',
      resolveId(id, from) {
        if (id.startsWith('.') && from && resolve(dirname(from), id).replaceAll('\\', '/').endsWith(READY.replace(/\.ts$/, ''))) return { id: READY, external: true };
        if (id.startsWith('virtual:') || (id.startsWith('.') && id.includes('?'))) {
          return { id, external: true, moduleSideEffects: false };
        }
        return null;
      },
    }],
  });
  try {
    const { output } = await bundle.generate({ codeSplitting: false, minify: true });
    for (const chunk of output) {
      if (chunk.type !== 'chunk' || [...chunk.imports, ...chunk.dynamicImports].some((id) => id.includes('?') && id.startsWith('.'))) return null;
      for (const [id, { renderedLength }] of Object.entries(chunk.modules)) {
        if (!renderedLength || id.startsWith('\0')) continue;
        const source = readFileSync(id, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        if (HIDDEN.test(source) || source.includes('import.meta.glob')) return null;
      }
    }
    const code = output.map((chunk) => chunk.code).join('\n');
    return code.includes('virtual:baked-geometry') ? code + readFileSync(resolve(root, 'tools/bake/index.json'), 'utf8') : code;
  } catch {
    // It does not even bundle: the test run will say why.
    return null;
  } finally {
    await bundle.close();
  }
}

const testsOf = (root) => readdirSync(resolve(root, 'tests'), { recursive: true }).map(String).filter((f) => f.endsWith('.test.ts')).map((f) => resolve(root, 'tests', f));

/** The test files that look at the files of the site in public/. */
export const siteTests = (root) => testsOf(root).filter((f) => readFileSync(f, 'utf8').includes('public/')).map((f) => relative(root, f).replaceAll('\\', '/')).sort();

/** The fingerprint of every test file under tests/, by its path; null for one that must always run. */
export async function fingerprints(root) {
  root = resolve(root);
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
            if (name.startsWith('.') && resolve(dirname(file), `${name}.ts`) === resolve(root, READY)) continue;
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
  const tests = testsOf(root);
  const name = (f) => relative(root, f).replaceAll('\\', '/');
  return Object.fromEntries(await Promise.all(tests.map(async (test) => {
    const code = await codeOf(root, test);
    if (code !== null) return [name(test), createHash('sha256').update(base).update(code).digest('hex').slice(0, 16)];
    const seen = new Set([test]);
    for (const file of seen) {
      const next = linksOf(file);
      if (!next) return [name(test), null];
      for (const f of next) seen.add(f);
    }
    const hash = createHash('sha256').update(base);
    for (const f of [...seen].sort((a, b) => (name(a) < name(b) ? -1 : 1))) hash.update(`${name(f)}\n`).update(read(f));
    return [name(test), hash.digest('hex').slice(0, 16)];
  })));
}
