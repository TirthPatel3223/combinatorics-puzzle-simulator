/// <reference lib="webworker" />
import { generateScramble } from './scramble';

/** Worker entry: each message asks for one scramble. */
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = () => scope.postMessage(generateScramble());
