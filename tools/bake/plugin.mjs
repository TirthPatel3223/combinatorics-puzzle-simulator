/**
 * Tells the page which ready-made geometry it may use (src/render/bakedFiles.ts): the files in public/geometry whose engine still
 * has the code they were made with. A changed engine cuts its pieces in the browser until `npm run bake` has run.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GROUPS, hashOf } from './groups.mjs';

const ID = 'virtual:baked-geometry';
export const INDEX = 'tools/bake/index.json';

/** @returns {{ groups: Record<string, string>, files: Record<string, [group: string, hash: string]>, plain: string[] }} */
export function readIndex(root) {
  const file = resolve(root, INDEX);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { groups: {}, files: {}, plain: [] };
}

/** The engines whose files are out of date. */
export const staleGroups = (root, index = readIndex(root)) => Object.keys(index.groups).filter((g) => (!GROUPS[g] && !g.endsWith('.scrambles')) || hashOf(root, g) !== index.groups[g]);

export function bakedGeometry() {
  let root = process.cwd();
  return {
    name: 'baked-geometry',
    configResolved(config) {
      root = config.root;
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id !== `\0${ID}`) return null;
      const index = readIndex(root);
      const stale = new Set(staleGroups(root, index));
      if (stale.size) this.warn(`Stored geometry out of date, cut in the browser instead: ${[...stale].join(', ')}. Run "npm run bake".`);
      const files = Object.fromEntries(Object.entries(index.files).filter(([, [group]]) => !stale.has(group)).map(([key, [, hash]]) => [key, hash]));
      return `export const files = ${JSON.stringify(files)};`;
    },
    /** An edited engine must not show its old pieces. */
    hotUpdate({ file }) {
      if (!/[\\/]src[\\/].*\.ts$/.test(file) && !file.endsWith(INDEX)) return;
      const module = this.environment.moduleGraph.getModuleById(`\0${ID}`);
      if (module) this.environment.moduleGraph.invalidateModule(module);
    },
  };
}
