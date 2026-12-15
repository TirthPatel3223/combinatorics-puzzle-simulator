/// <reference lib="webworker" />
import { getMixupSpec } from './catalog';
import { type MixupMove } from './notation';
import { scrambleMixup } from './scramble';
import { MixupState } from './state';

/** Request: scramble the solved puzzle `specId` with `seed`; the reply is the list of legal moves played. */
export interface MixupScrambleRequest {
  readonly id: number;
  readonly specId: string;
  readonly seed: number;
}
export interface MixupScrambleResponse {
  readonly id: number;
  readonly moves: readonly MixupMove[];
}

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<MixupScrambleRequest>) => {
  const { id, specId, seed } = e.data;
  const moves = scrambleMixup(MixupState.solved(getMixupSpec(specId)), undefined, seed);
  const reply: MixupScrambleResponse = { id, moves };
  scope.postMessage(reply);
};
