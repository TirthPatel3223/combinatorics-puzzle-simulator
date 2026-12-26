import type { Plugin } from 'vite';
export const INDEX: string;
export interface BakedIndex {
  readonly groups: Readonly<Record<string, string>>;
  readonly files: Readonly<Record<string, readonly [group: string, hash: string]>>;
  readonly plain: readonly string[];
  readonly quick: readonly string[];
}
export function readIndex(root: string): BakedIndex;
export function staleGroups(root: string, index?: BakedIndex): string[];
export function bakedGeometry(): Plugin;
