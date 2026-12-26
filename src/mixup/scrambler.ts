import { readyScramble } from '../render/readyScrambles';
import { getMixupSpec } from './catalog';
import { type MixupMove } from './notation';
import { scrambleMixup } from './scramble';
import { type MixupScrambleRequest, type MixupScrambleResponse } from './scrambleWorker';
import { MixupState } from './state';

/** Puzzles whose full scramble takes long enough (over ~100 ms) to be built off the main thread. */
export function scrambleNeedsWorker(specId: string): boolean {
  const fam = getMixupSpec(specId).family;
  return fam === 'sonmum4-v2' || fam === 'limcube4v4' || fam === 'limcube-master' || fam === 'sonmum-hybrid' || fam === 'octahedral';
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (m: readonly MixupMove[]) => void; specId: string; seed: number }>();

function syncScramble(specId: string, seed: number): readonly MixupMove[] {
  return scrambleMixup(MixupState.solved(getMixupSpec(specId)), undefined, seed);
}

function dropWorker(): void {
  worker?.terminate();
  worker = null;
  const rest = [...pending.values()];
  pending.clear();
  for (const p of rest) p.resolve(syncScramble(p.specId, p.seed));
}

/** The moves of a full scramble of `specId`, computed in a Web Worker (synchronously where none is available). */
export function requestMixupScramble(specId: string, seed: number): Promise<readonly MixupMove[]> {
  const ready = readyScramble('mixup', () => syncScramble(specId, (Math.random() * 2 ** 32) >>> 0));
  if (ready) return Promise.resolve(ready);
  if (typeof Worker === 'undefined') return Promise.resolve(syncScramble(specId, seed));
  try {
    if (!worker) {
      worker = new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<MixupScrambleResponse>) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        p.resolve(e.data.moves);
      };
      worker.onerror = dropWorker;
    }
    const id = nextId++;
    return new Promise((resolve) => {
      pending.set(id, { resolve, specId, seed });
      const req: MixupScrambleRequest = { id, specId, seed };
      worker!.postMessage(req);
    });
  } catch {
    dropWorker();
    return Promise.resolve(syncScramble(specId, seed));
  }
}
