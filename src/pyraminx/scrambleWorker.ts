/** Builds scrambles off the page's thread (the search table takes a moment the first time). */
import { scrambleMoves } from './scramble';

const post = () => (self as unknown as { postMessage(msg: unknown): void }).postMessage(scrambleMoves());

self.onmessage = post;
