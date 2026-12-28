import { describe, expect, it } from 'vitest';
import { ASSORTED, type AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { cycleOf } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { groupHtml, hasModes, keysHint, turnKeys, turnLayout } from '../../src/assorted/ui/turns';

describe('turn buttons', () => {
  it.each(ASSORTED.map((p) => p.id))('%s: every turn has its button, both ways unless it is a half turn, in styled rows', (id) => {
    const model = new Model(specOf(id));
    const layout = turnLayout(model);
    const html = layout.groups.map((g) => groupHtml(model, g)).join('');
    model.spec.grips.forEach((g, i) => {
      const own = html.match(new RegExp(`data-grip="${i}"( data-anticlockwise)?`, 'g')) ?? [];
      expect(own.length, g.name).toBe(cycleOf(g) === 2 ? 1 : 2);
    });
    for (const [, name] of html.matchAll(/<div class="([^"]+)"/g)) expect(['btn-row', 'face-grid', 'face-grid face-grid--4', 'edge-grid', 'edge-row']).toContain(name);
    layout.groups.forEach((_, shown) => expect(turnKeys(model, layout, shown).size).toBeGreaterThan(0));
  });

  it('offer whole turns or the next stop only where some layer has both', () => {
    const modes = (id: AssortedId) => hasModes(new Model(specOf(id)));
    expect(modes('oskar-sloppy-3x3x3')).toBe(false);
    expect(modes('dayan-12-axis-hexadecagon')).toBe(false);
    expect(modes('mf8-curvy-copter-iii')).toBe(true);
    expect(modes('sengso-war-drum-4')).toBe(false);
    const sloppy = new Model(specOf('oskar-sloppy-3x3x3'));
    expect(keysHint(sloppy, turnLayout(sloppy))).not.toContain('Jumble');
  });
});
