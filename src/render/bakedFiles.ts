import { files } from 'virtual:baked-geometry';
import { getReleasedGear3Spec } from '../gear3/catalog';
import { getMixupSpec } from '../mixup/catalog';

/**
 * Where the ready-made geometry lies (baked.ts), kept free of three.js: the page asks for a puzzle's file before
 * the code of that puzzle has arrived.
 */
const asked = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

const url = (key: string): string => `${import.meta.env.BASE_URL}geometry/${key}-${files[key]}.geo`;

async function read(key: string): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch(url(key));
  if (!answer.ok || !answer.body) throw new Error(`${answer.status} for the geometry of ${key}`);
  return new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** The bytes of a puzzle's geometry, or null if none is stored. */
export function geometryFile(key: string): Promise<Uint8Array<ArrayBuffer>> | null {
  if (!Object.hasOwn(files, key)) return null;
  let file = asked.get(key);
  if (!file) {
    file = read(key);
    // Whoever waits for it hears of a failure; asking early must not raise one on its own.
    file.catch(() => asked.delete(key));
    asked.set(key, file);
  }
  return file;
}

/** The file a page address needs: the apps with several models keep one for each. */
export function geometryKey(puzzle: string, params: URLSearchParams): string {
  if (puzzle === 'mixup') return `mixup-${getMixupSpec(params.get('mixup') ?? params.get('model')).id}`;
  if (puzzle === 'gear-3x3') return `gear-${getReleasedGear3Spec(params.get('gear')).id}`;
  return puzzle;
}
