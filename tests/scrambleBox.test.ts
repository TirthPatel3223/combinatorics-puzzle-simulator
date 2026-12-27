import { describe, expect, it } from 'vitest';
import { scrambleCard } from '../src/ui/scrambleBox';

const panels = Object.entries(import.meta.glob<string>(['../src/ui/panel.ts', '../src/*/ui/panel.ts'], { query: '?raw', import: 'default', eager: true }));
const apps = Object.entries(import.meta.glob<string>(['../src/apps/tangram.ts', '../src/*/app.ts'], { query: '?raw', import: 'default', eager: true }));

describe('the scramble card', () => {
  it('has the title, the label, the scrolling list and an optional note', () => {
    expect(scrambleCard('random turns')).toContain('>random turns</span>');
    expect(scrambleCard('random turns')).not.toContain('class="hint');
    expect(scrambleCard('', 'From solved.')).toContain('From solved.</p>');
  });

  it('is looked for in every puzzle', () => {
    expect(panels.length).toBeGreaterThan(50);
    expect(apps.length).toBeGreaterThanOrEqual(panels.length);
  });

  // An engine may use the panel of another one.
  it.each(apps)('%s uses one of the panels below', (path, text) => {
    const from = text.match(/from '([^']*ui\/panel)'/)?.[1];
    expect(from).toBeDefined();
    expect(panels.map(([file]) => new URL(file, 'file:///tests/').pathname)).toContain(new URL(`${from}.ts`, new URL(path, 'file:///tests/')).pathname);
  });

  it.each(panels)('%s shows its scramble in the shared card', (_, text) => {
    expect(text).toContain('${scrambleCard(');
    expect(text).toContain('scrambleBox.show(');
    expect(text).not.toContain('data-ref="scrambleText"');
  });

  it.each(apps)('%s lights up the moves as they are played', (_, text) => {
    expect(text).toMatch(/panel\.(scrambleStep|setPlayed|progress)\(/);
  });
});
