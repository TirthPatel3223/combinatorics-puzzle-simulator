import type { Timing } from './deal.mjs';
export interface Report {
  part: number;
  of: number;
  print: string | null;
  state: string;
  seconds: number;
  all: number;
  cases: Record<string, number>;
}
export interface Ledger {
  passed: Record<string, string>;
  times: Record<string, Timing>;
}
export function mergeLedgers(before: Ledger, reports: readonly Record<string, Report>[], long: number): Ledger;
