import { geometryFile } from './bakedFiles';
import { decodeParts, provideModel, storedModel } from './modelStore';

/** Fetches what is stored of a puzzle's model (modelStore.ts); never fails. */
export async function loadModel(key: string): Promise<void> {
  if (storedModel(key)) return;
  const file = geometryFile(`${key}.model`);
  if (!file) return;
  try {
    provideModel(key, decodeParts(new TextDecoder().decode(await file)));
  } catch (e) {
    console.warn('Working the pieces out here, their stored model did not load:', e);
  }
}
