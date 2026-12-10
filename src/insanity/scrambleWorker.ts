/// <reference lib="webworker" />
import { generateScramble } from './scramble';
import type { ScrambleRequest, ScrambleResponse } from './scrambler';

/**
 * Worker entry: builds scrambles off the main thread. Generating one means asking the engine for the
 * stop tables of every free axis at every step, which is far too slow to do inside a click handler.
 */
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<ScrambleRequest>) => {
  const { id, length, seed } = e.data;
  const { turns, mixed, text } = generateScramble(length, seed);
  const reply: ScrambleResponse = { id, turns, mixed, text };
  scope.postMessage(reply);
};
