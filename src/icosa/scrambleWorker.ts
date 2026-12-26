/// <reference lib="webworker" />
import { provideModel } from '../render/modelStore';
import { type Model, modelOf } from './model';
import { scramblePortable } from './scramble';
import type { ScrambleRequest } from './scrambler';
import { specOf } from './specs';

const scope = self as unknown as DedicatedWorkerGlobalScope;
let model: Model | null = null;

scope.onmessage = (e: MessageEvent<ScrambleRequest>) => {
  const { puzzle, seed, stored } = e.data;
  if (model?.spec.id !== puzzle) {
    provideModel(puzzle, stored);
    model = modelOf(specOf(puzzle));
  }
  scope.postMessage(scramblePortable(model, seed));
};
