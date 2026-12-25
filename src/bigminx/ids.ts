/** Names of the puzzles of this engine, apart so that the start page does not load their models. */
export const BIGMINX_IDS = ['1x1-megaminx', 'shengshou-examinx', 'shengshou-zettaminx', 'shengshou-yottaminx', 'shengshou-ronnaminx'] as const;
export type BigminxId = (typeof BIGMINX_IDS)[number];
