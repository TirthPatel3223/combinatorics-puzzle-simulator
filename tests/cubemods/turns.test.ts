import { describe, expect, it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { specOf } from '../../src/cubemods/specs';
import { groupHtml, turnKeys, turnLayout } from '../../src/cubemods/ui/turns';

describe('turn buttons', () => {
  it.each(CUBEMODS.map((p) => p.id))('%s: every turn has its button, both ways unless it is a half turn, in styled rows', (id) => {
    const model = new Model(specOf(id));
    const layout = turnLayout(model);
    const html = layout.groups.map((g) => groupHtml(model, g)).join('');
    model.spec.grips.forEach((g, i) => {
      const own = html.match(new RegExp(`data-grip="${i}"( data-anticlockwise)?`, 'g')) ?? [];
      expect(own.length, g.name).toBe(g.degrees === 180 ? 1 : 2);
    });
    for (const [, name] of html.matchAll(/<div class="([^"]+)"/g)) expect(['btn-row', 'face-grid', 'face-grid face-grid--4', 'edge-grid', 'edge-row']).toContain(name);
    layout.groups.forEach((_, shown) => expect(turnKeys(model, layout, shown).size).toBeGreaterThan(0));
  });

  it('only the prism shows one kind of layer at a time', () => {
    expect(CUBEMODS.filter((p) => turnLayout(new Model(specOf(p.id))).switched).map((p) => p.id)).toEqual(['limcube-mixup-skewb-prism']);
  });
});
