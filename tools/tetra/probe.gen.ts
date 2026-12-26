import { it } from 'vitest';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { measure, pieceKinds } from '../../src/tetra/mixing';
import { tetraModel } from '../../src/tetra/pieces';
import { generateScramble } from '../../src/tetra/scramble';
import { TETRA_IDS } from '../../src/tetra/specs';
import { TetraState } from '../../src/tetra/state';
const deg = (a: number) => +((a * 180) / Math.PI).toFixed(2);
it('probe', () => {
  for (const id of TETRA_IDS.filter((x) => !process.env.ONLY || x.includes(process.env.ONLY))) {
    const m = tetraModel(id), s = TetraState.solved(m);
    const kinds = new Map<string, number>(); pieceKinds(m).forEach((k) => kinds.set(k, (kinds.get(k) ?? 0) + 1));
    console.log(id, 'pieces', m.surface, 'hidden', m.pieces.length - m.surface, 'tiles', m.tileCount, 'parts', m.pieces.flatMap((p) => p.stickers).reduce((a, x) => a + x.parts.length, 0), 'mm', m.mm.toFixed(4), 'k', m.k.toFixed(3), 'vol', (!m.faces.length ? 0 : m.pieces.reduce((a, p) => a + (p.atom?.volume ?? 0), 0) / polyhedronFromPlanes(m.faces)!.volume).toFixed(6), [...kinds].join(' '), 'solved', s.isSolved());
    console.log('  grips', m.grips.map((g) => { const c = s.check(g.index); const t = TetraState.solved(m); if (c.ok) t.apply(t.stepTurn(g.index, 1)); return `${g.id}:${c.ok ? c.moving.filter((i) => i < m.surface).length : 'x' + c.blockers.length}${c.ok ? (t.isShape() ? 's' : 'j') : ''}`; }).join(' '));
    if (id.startsWith('lee')) for (const d of [1, -1] as const) { console.log('  stops', d, s.stops(0, d).map((x) => `${x.turn.label}=${deg(x.angle)}`).join(' ')); const t = TetraState.solved(m); t.apply(s.stops(0, d)[0].turn); console.log('   then free', t.freeGrips().length, 'stops', t.stops(1, 1).map((x) => `${x.turn.label}=${deg(x.angle)}`).join(' ')); }
    const r = Array.from({ length: 10 }, (_, i) => measure(generateScramble(m, i + 1).state));
    const avg = (f: (x: (typeof r)[number]) => number) => (r.reduce((a, x) => a + f(x), 0) / r.length).toFixed(2);
    console.log('  mix chunk', avg((x) => x.chunk), 'together', avg((x) => x.together), 'worst', avg((x) => x.worstPair.share), r[0].worstPair.kind, 'calm', avg((x) => x.calmestFace), 'moves', generateScramble(m, 1).turns.length, [...r[0].byKind].map(([k, v]) => k + ' ' + v.join('/')).join(' '));
  }
});
