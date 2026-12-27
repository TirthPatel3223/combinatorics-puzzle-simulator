/**
 * Which code the stored geometry of each engine comes from. The hash of a group covers its files and everything they import;
 * when it no longer matches the one in public/geometry/index.json, the group's files are left out until `npm run bake`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const csg = (group, ...more) => [`src/${group}/render/csg.ts`, ...more.map((f) => `src/${group}/${f}`)];

/** An engine with `list` in ids.ts, `specOf` in specs.ts and `modelOf` in model.ts. */
const models = (list) => ({
  file: 'model.ts',
  make: async (load) => {
    const [ids, { specOf }, { modelOf }] = [await load('ids.ts'), await load('specs.ts'), await load('model.ts')];
    return [ids[list].map((p) => p.id), (id) => modelOf(specOf(id))];
  },
});

/**
 * Engines whose models are stored as well (src/render/modelStore.ts): the list of their puzzles, and how to make one. The bake
 * runs `make` in Node; the engine's modules come from vite.
 * @type {Record<string, { file: string; make: (load: (file: string) => Promise<any>) => Promise<[readonly string[], (id: string) => unknown]> }>}
 */
export const MODELS = {
  dodeca: { file: 'model.ts', make: async (load) => [(await load('ids.ts')).DODECA_IDS, (await load('model.ts')).dodecaModel] },
  assorted: models('ASSORTED'),
  cubemods: models('CUBEMODS'),
  icosa: models('ICOSA_PUZZLES'),
  octahedra: { file: 'pieces.ts', make: async (load) => [(await load('spec.ts')).OCTA_IDS, (await load('pieces.ts')).octaModel] },
  prisms: models('PRISMS'),
  remold: models('REMOLDS'),
  shapemods: models('SHAPE_MODS'),
  tetra: { file: 'pieces.ts', make: async (load) => [(await load('ids.ts')).TETRA_IDS, (await load('pieces.ts')).tetraModel] },
};

/** @type {Record<string, readonly string[]>} */
export const GROUPS = {
  ajmorphix: csg('ajmorphix'),
  andromeda: csg('andromeda'),
  assorted: csg('assorted', 'specs.ts'),
  bauhinia2: csg('bauhinia2'),
  biyiniao: ['src/biyiniao/render/meshes.ts'],
  'bram-gear2': ['src/bram-gear2/render/pieces.ts'],
  bubbloid: csg('bubbloid'),
  bubbloid4x4x5: csg('bubbloid4x4x5'),
  butterflower: csg('butterflower'),
  cloveroct: csg('cloveroct'),
  cloveroctahedron: csg('cloveroctahedron'),
  cubemods: csg('cubemods', 'specs.ts'),
  curvy: csg('curvy'),
  curvydino4: csg('curvydino4'),
  david: ['src/david/render/pieces.ts'],
  dodeca: csg('dodeca', 'specs.ts'),
  dreidel: csg('dreidel'),
  elitekilominx: csg('elitekilominx'),
  flowercopter: csg('flowercopter'),
  'gear-shift': ['src/gear-shift/render/pieces.ts'],
  gear3: ['src/gear3/render/pieces.ts', 'src/gear3/catalog.ts'],
  gear5: ['src/gear5/render/pieces.ts'],
  'geared-mixup': ['src/geared-mixup/render/pieces.ts'],
  gearmegaminx: ['src/gearmegaminx/render/pieces.ts'],
  gearocta: ['src/gearocta/render/solids.ts'],
  gridmods: csg('gridmods', 'specs.ts'),
  grilles2: csg('grilles2'),
  icosa: csg('icosa', 'specs.ts'),
  kilominx: csg('kilominx'),
  kilominx8: csg('kilominx8'),
  maltese: ['src/maltese/render/pieces.ts'],
  masterclover: csg('masterclover'),
  rounds: ['src/rounds/render/csg.ts'],
  masterkilominx: csg('masterkilominx'),
  mixup: ['src/mixup/render/pieces.ts', 'src/mixup/catalog.ts', 'src/mixup/state.ts'],
  mosaic: csg('mosaic'),
  multiskewb: csg('multiskewb'),
  polaris: csg('polaris'),
  prisms: csg('prisms', 'specs.ts'),
  puppet: ['src/puppet/render/pieces.ts'],
  quantum4: ['src/quantum4/render/pieces.ts', 'src/quantum4/pieces.ts'],
  remold: csg('remold', 'specs.ts'),
  shapemods: csg('shapemods', 'specs.ts'),
  shuangfeiyan: csg('shuangfeiyan'),
  skewbmixup1: csg('skewbmixup1'),
  skewbycopter: csg('skewbycopter'),
  skewbyextreme: csg('skewbyextreme'),
  sunfamily: ['src/sunminx/render/csg.ts'],
  sunflower: csg('sunflower'),
  sunminx: csg('sunminx'),
  gearworks: ['src/gearworks/render/solids.ts', 'src/gearworks/specs.ts'],
  timurgearskewb: ['src/timurgearskewb/render/solids.ts'],
  tetra: csg('tetra', 'specs.ts', 'render/meshes.ts'),
  twinsskewb: csg('twinsskewb'),
  voidmasterpent: ['src/voidmasterpent/render/solids.ts', 'src/voidmasterpent/render/meshes.ts'],
  voidpent: ['src/voidpent/render/meshes.ts'],
  ...Object.fromEntries(Object.keys(MODELS).map((g) => [`${g}.model`, [`src/${g}/${MODELS[g].file}`]])),
};

const IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[^'"]*?from\s*)?['"](\.[^'"]+)['"]/gm;
const WHOLE_TYPES = /^\s*(?:import|export)\s+type\b[^;]*;/gm;

/** The files and all that they import, sorted. */
export function sourcesOf(root, files) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    // The library's names and texts, and the store that hands models over as they are: no geometry.
    if (file.endsWith('ids.ts') || file.endsWith('modelStore.ts')) {
      seen.delete(file);
      return;
    }
    if (!file.endsWith('.ts')) return;
    for (const [, path] of readFileSync(file, 'utf8').replace(WHOLE_TYPES, '').matchAll(IMPORT)) {
      if (path.includes('?')) continue;
      const at = resolve(dirname(file), path);
      const found = [`${at}.ts`, at, join(at, 'index.ts')].find((f) => /\.\w+$/.test(f) && existsSync(f));
      if (!found) throw new Error(`${file} imports ${path}, which is not there`);
      visit(found);
    }
  };
  for (const f of files) visit(resolve(root, f));
  return [...seen].sort();
}

/** Fingerprint of the code behind a group's geometry. The same with Windows and Unix line ends. */
export function hashOf(root, group) {
  const hash = createHash('sha256');
  const text = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const engine = group.endsWith('.scrambles') ? group.slice(0, -10) : null;
  // Scrambles come from the scramble code, and from the specs that name its algorithms.
  const own = engine ? readdirSync(resolve(root, 'src', engine)).filter((f) => /scramble/i.test(f) && !/scrambler|scrambleWorker/i.test(f) || f === 'specs.ts').map((f) => `src/${engine}/${f}`) : GROUPS[group];
  const all = [...sourcesOf(root, own), ...(engine ? [] : [resolve(root, 'src/render/geometryPack.ts')])];
  for (const f of all.map((f) => [relative(root, f).replaceAll('\\', '/'), f]).sort(([a], [b]) => (a < b ? -1 : 1))) hash.update(`${f[0]}\n${text(f[1])}\n`);
  return hash.digest('hex').slice(0, 12);
}
