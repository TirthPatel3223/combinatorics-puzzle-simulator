/// <reference lib="webworker" />
import { type QuantumVariant } from './config';
import { generateQuantumScramble } from './scramble';
import { type QuantumMove } from './state';

/** Request: scramble `variant` from solved with `seed`; the reply is the list of legal moves played. */
export interface QuantumScrambleRequest {
  readonly id: number;
  readonly variant: QuantumVariant;
  readonly seed: number;
}
export interface QuantumScrambleResponse {
  readonly id: number;
  readonly moves: readonly QuantumMove[];
}

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<QuantumScrambleRequest>) => {
  const { id, variant, seed } = e.data;
  const reply: QuantumScrambleResponse = { id, moves: generateQuantumScramble(seed, variant) };
  scope.postMessage(reply);
};
