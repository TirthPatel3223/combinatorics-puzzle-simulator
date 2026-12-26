/// <reference lib="webworker" />
import { scramble, seededRng } from './scramble';
import { CloverOctModel } from './state';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const model = new CloverOctModel();

/** A seed in, the text of its scramble out. */
scope.onmessage = (e: MessageEvent<number>) => scope.postMessage(scramble(model, seededRng(e.data)).text);
