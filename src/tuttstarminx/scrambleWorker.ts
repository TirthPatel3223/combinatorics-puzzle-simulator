/// <reference lib="webworker" />
import { generateScramble } from './scramble';

/** Builds scrambles off the main thread: the jumbling walk takes 0.05 to 0.7 s. */
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<{ seed: number }>) => scope.postMessage(generateScramble(e.data.seed));
