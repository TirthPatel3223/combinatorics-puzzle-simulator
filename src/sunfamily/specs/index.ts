import type { ModelId, SunSpec } from '../spec';

/** Each spec file exports one SunSpec. */
const FILES = import.meta.glob<Record<string, SunSpec>>(['./heavens-eyes.ts', './big-dipper.ts', './cullinan.ts']);

export const loadSpec = (model: ModelId): Promise<SunSpec> => FILES[`./${model}.ts`]().then((m) => Object.values(m)[0]);
