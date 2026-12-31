export type Timing = number | { base: number; cases: Record<string, number> };
export interface Unit {
  path: string;
  /** From 1 to `of`. */
  part: number;
  of: number;
  cost: number;
}
export function readTimings(root: string): Record<string, Timing>;
export function secondsOf(t: Timing): number;
export function costs(known: Record<string, Timing>): (path: string) => number;
export function deal<T>(items: readonly T[], count: number, cost: (item: T) => number): T[][];
export const LONG: number;
export function plan(paths: readonly string[], machines: number, known: Record<string, Timing>): Unit[][];
