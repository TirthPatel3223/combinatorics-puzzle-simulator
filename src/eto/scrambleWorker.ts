/// <reference lib="webworker" />
import { etoModel } from './pieces';
import { generateScramble } from './scramble';
import type { ScrambleRequest, ScrambleResponse } from './scrambler';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<ScrambleRequest>) => {
  const { id, seed } = e.data;
  const reply: ScrambleResponse = { id, turns: generateScramble(etoModel(), seed).turns };
  scope.postMessage(reply);
};
