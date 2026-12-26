/// <reference lib="webworker" />
import { Model } from './model';
import { scramblePortable } from './scramble';
import type { ScrambleRequest } from './scrambler';
import { specOf } from './specs';

const scope = self as unknown as DedicatedWorkerGlobalScope;
let model: Model | null = null;

scope.onmessage = (e: MessageEvent<ScrambleRequest>) => {
  const { puzzle, seed } = e.data;
  if (model?.spec.id !== puzzle) model = new Model(specOf(puzzle));
  scope.postMessage(scramblePortable(model, seed));
};
