/// <reference lib="webworker" />
import { generateScramble } from './scramble';

/** Builds scrambles off the main thread: the jumbling walk takes about half a second. */
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<{ seed: number }>) => scope.postMessage(generateScramble(e.data.seed));
