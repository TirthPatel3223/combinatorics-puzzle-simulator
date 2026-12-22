import type { Stage } from './scene';

/**
 * Lets the rung viewer (src/rungs) work on whatever puzzle is open: it is told about the stage the puzzle's app creates, and
 * taps no longer turn anything. Kept apart from scene.ts so that src/main.ts can set it without loading three.js.
 */
export const stageHook: { onStage: ((stage: Stage) => void) | null; viewOnly: boolean } = { onStage: null, viewOnly: false };
