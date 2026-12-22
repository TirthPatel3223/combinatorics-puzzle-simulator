/// <reference lib="webworker" />
import { type ScrambleStep, scramble } from './scramble';

export interface ScrambleReply {
  readonly id: number;
  readonly steps: ScrambleStep[];
}

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<{ id: number; seed: number }>) => {
  const reply: ScrambleReply = { id: e.data.id, steps: scramble(e.data.seed) };
  scope.postMessage(reply);
};
