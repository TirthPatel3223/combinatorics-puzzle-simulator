/** Writes puzzles.json, the addresses of all puzzles of the library:  node tools/perf/list.mjs */
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { ALL_PUZZLES } = await server.ssrLoadModule('/src/ui/puzzleLibrary.ts');
const { UNRELEASED_PUZZLE_TABS } = await server.ssrLoadModule('/src/ui/puzzleTabs.ts');
const list = [...new Set(ALL_PUZZLES.filter((e) => !UNRELEASED_PUZZLE_TABS.has(e.tabId)).map((e) => e.href))];
writeFileSync(new URL('./puzzles.json', import.meta.url), `[\n${list.map((q) => ` ${JSON.stringify(q)}`).join(',\n')}\n]\n`);
console.log(list.length);
await server.close();
process.exit(0);
