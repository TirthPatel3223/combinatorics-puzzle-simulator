/// <reference lib="webworker" />
import type { DodecaId } from './ids';
import { scrambleFor } from './scramble';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = (e: MessageEvent<{ readonly id: DodecaId; readonly seed: number }>) => scope.postMessage(scrambleFor(e.data.id, e.data.seed));
