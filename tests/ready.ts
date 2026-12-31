/**
 * What `npm run bake` has worked out, for the tests: the models and the cut pieces that the page loads. A file counts only while the
 * code it was made with is unchanged (tools/bake/plugin.mjs), as on the page; after a change to an engine the tests work everything out
 * themselves. So they always check what visitors get, without cutting the same pieces over and over.
 *
 * `LIVE=1 npm test` uses none of the files.
 */
// @ts-expect-error The project has no types for Node.
import { execFileSync } from 'node:child_process';
// @ts-expect-error The same.
import { existsSync, readFileSync } from 'node:fs';
// @ts-expect-error The same.
import { gunzipSync } from 'node:zlib';
import type { ManifoldToplevel } from 'manifold-3d';
import { files } from 'virtual:baked-geometry';
import { unpackGeometry } from '../src/render/geometryFile';
import { loadManifoldKernel } from '../src/render/manifold';
import { type Parts, decodeParts } from '../src/render/modelStore';

declare const process: { env: Record<string, string | undefined> };

/** The files that a test has read: a machine of the next deploy gets them beforehand (tools/test/run.mjs). */
const used: Set<string> = ((globalThis as { __readyFiles?: Set<string> }).__readyFiles ??= new Set());

function read(key: string): Uint8Array<ArrayBuffer> | null {
  if (process.env.LIVE || !Object.hasOwn(files, key)) return null;
  const name = `${key}-${files[key]}.geo`;
  const file = `public/geometry/${name}`;
  used.add(name);
  if (existsSync(file)) return new Uint8Array(gunzipSync(readFileSync(file)));
  // The machines of a deploy check out without these files: git fetches this one.
  if (process.env.TEST_PLAN) return new Uint8Array(gunzipSync(execFileSync('git', ['show', `HEAD:${file}`], { maxBuffer: 2 ** 28 })));
  return null;
}

export function readyModel(key: string): Parts | undefined {
  const bytes = read(`${key}.model`);
  return bytes ? decodeParts(new TextDecoder().decode(bytes)) : undefined;
}

/** The geometry stored under `key` (see `baked` in src/render/baked.ts), or what `build` makes. */
export async function ready<T>(key: string, build: () => T | Promise<T>): Promise<T> {
  const bytes = read(key);
  return bytes ? (unpackGeometry(bytes) as T) : build();
}

/** The cut pieces of a model, or `only` those with these numbers; `build` cuts just what is asked for. */
export async function readyPieces<T>(model: { readonly spec: { readonly id: string }; readonly pieces: readonly unknown[] }, build: (wasm: ManifoldToplevel) => Iterable<T>, only?: readonly number[]): Promise<T[]> {
  const stored = await ready<T[] | null>(model.spec.id, () => null);
  if (!stored) return [...build(await loadManifoldKernel())];
  // The part in the middle, if there is one, comes last in the file.
  return only ? only.map((i) => stored[i]) : stored.slice(0, model.pieces.length);
}

/** Scrambles of a puzzle that takes long to find one, as the page plays them (src/render/readyScrambles.ts): `count` at most, or null if none are stored. */
export function readyScrambles<T>(key: string, count: number): T[] | null {
  const bytes = read(`${key}.scrambles`);
  return bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as T[]).slice(0, count) : null;
}
