export function timings(root: string): (path: string) => number;
export function deal<T>(items: readonly T[], count: number, cost: (item: T) => number): T[][];
