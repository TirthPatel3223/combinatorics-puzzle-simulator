/// <reference lib="webworker" />
import { type Parts, provideModel } from '../render/modelStore';
import type { DodecaId } from './ids';
import { scrambleFor } from './scramble';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = (e: MessageEvent<{ readonly id: DodecaId; readonly seed: number; readonly model?: Parts }>) => {
  provideModel(e.data.id, e.data.model);
  scope.postMessage(scrambleFor(e.data.id, e.data.seed));
};
