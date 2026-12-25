/// <reference lib="webworker" />
import { type ScrambleStep, scramble } from './scramble';
import type { ModelId } from './spec';
import { loadSpec } from './specs';
import { type Model, createModel } from './state';

export interface ScrambleReply {
  readonly steps: ScrambleStep[];
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let model: Promise<Model> | null = null;

scope.onmessage = async (e: MessageEvent<{ model: ModelId; seed: number }>) => {
  try {
    model ??= loadSpec(e.data.model).then(createModel);
    const reply: ScrambleReply = { steps: scramble(await model, e.data.seed) };
    scope.postMessage(reply);
  } catch (err) {
    // A rejected promise never reaches the page's onerror, which would then wait for ever.
    setTimeout(() => {
      throw err;
    });
  }
};
