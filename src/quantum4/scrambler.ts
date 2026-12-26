import { readyScramble } from '../render/readyScrambles';
import { type QuantumVariant } from './config';
import { generateQuantumScramble } from './scramble';
import { type QuantumScrambleRequest, type QuantumScrambleResponse } from './scrambleWorker';
import { type QuantumMove } from './state';

/** The V3 scramble splits every centre by a search and takes over a second, so it is built off the main thread. */
export function scrambleNeedsWorker(variant: QuantumVariant): boolean {
  return variant === 'v3';
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<
  number,
  { resolve: (m: readonly QuantumMove[]) => void; variant: QuantumVariant; seed: number }
>();

function dropWorker(): void {
  worker?.terminate();
  worker = null;
  const rest = [...pending.values()];
  pending.clear();
  for (const p of rest) p.resolve(generateQuantumScramble(p.seed, p.variant));
}

/** The moves of a full scramble, computed in a Web Worker (synchronously where none is available). */
export function requestQuantumScramble(variant: QuantumVariant, seed: number): Promise<readonly QuantumMove[]> {
  const ready = readyScramble('quantum4', () => generateQuantumScramble((Math.random() * 2 ** 32) >>> 0, variant));
  if (ready) return Promise.resolve(ready);
  if (typeof Worker === 'undefined') return Promise.resolve(generateQuantumScramble(seed, variant));
  try {
    if (!worker) {
      worker = new Worker(new URL('./scrambleWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<QuantumScrambleResponse>) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        p.resolve(e.data.moves);
      };
      worker.onerror = dropWorker;
    }
    const id = nextId++;
    return new Promise((resolve) => {
      pending.set(id, { resolve, variant, seed });
      const req: QuantumScrambleRequest = { id, variant, seed };
      worker!.postMessage(req);
    });
  } catch {
    dropWorker();
    return Promise.resolve(generateQuantumScramble(seed, variant));
  }
}
