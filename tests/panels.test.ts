import { describe, expect, it } from 'vitest';

const files = Object.entries(import.meta.glob<string>(['../src/ui/panel.ts', '../src/*/ui/panel.ts'], { query: '?raw', import: 'default', eager: true }));
const apps = Object.entries(import.meta.glob<string>(['../src/apps/tangram.ts', '../src/*/app.ts'], { query: '?raw', import: 'default', eager: true }));

describe('the side panels', () => {
  it('has them all', () => expect(files.length).toBeGreaterThan(85));

  it.each(files)('%s: Scramble and Reset, the scramble, the turns, the moves', (_, text) => {
    const card = text.lastIndexOf('</header>') < 0 ? 0 : text.indexOf('data-action="scramble"');
    const at = [text.indexOf('data-action="scramble"', card), text.indexOf('data-action="reset"', card), text.indexOf('${scrambleCard(', card), text.indexOf('<section class="card"', card), text.indexOf('data-ref="history"', card)];
    expect(at.every((i) => i >= 0), at.join()).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it.each(files)('%s: finds its turn buttons without the rows they were written in', (_, text) => {
    // The tiles (src/ui/turnTiles.ts) take the buttons out of their rows.
    expect(text).not.toMatch(/querySelector(All)?(<\w+>)?\(\s*['"`][^'"`]*(row|grid|group)[^'"`]*\] \[/i);
  });
});

describe('the apps', () => {
  it.each(apps)('%s keeps no scramble in the list of moves', (_, text) => {
    const start = text.search(/onScramble\b/);
    if (start < 0) return;
    const body = text.slice(start, text.indexOf('onReset', start) < 0 ? start + 900 : text.indexOf('onReset', start));
    expect(body).not.toMatch(/history\.push\(/);
  });
});
