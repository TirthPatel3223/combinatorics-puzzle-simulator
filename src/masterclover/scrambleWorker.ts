/// <reference lib="webworker" />
import { scramblePortable } from './scramble';
import type { ScrambleRequest, ScrambleResponse } from './scrambler';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<ScrambleRequest>) => {
  const { id, seed } = e.data;
  const reply: ScrambleResponse = { id, result: scramblePortable(seed) };
  scope.postMessage(reply);
};
