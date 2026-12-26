type Load = (file: string) => Promise<unknown>;
export const MODELS: Readonly<Record<string, { readonly file: string; readonly make: (load: Load) => Promise<[ids: readonly string[], model: (id: string) => unknown]> }>>;
export const GROUPS: Readonly<Record<string, readonly string[]>>;
export function hashOf(root: string, group: string): string;
