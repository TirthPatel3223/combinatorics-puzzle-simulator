/** Ridged balls: turned bodies, drawn ring by ring, each on a foot that is a block of a smaller cube. */

import { type Vec3, add, dot, normalize, scale, sub } from '../../puzzle/vec';
import { type Piece, solidOf } from '../model';
import type { Spec } from '../spec';
import { type Surf, frameOf, ridge } from '../surface';
import { type BuiltPiece, Mesh, buildFlat } from './rounded';

/** Steps along a ring's rounding, and round a whole ring. */
const ACROSS = 6;
const ROUND = 60;

export function buildRidged(spec: Spec, piece: Piece): BuiltPiece {
  const body = spec.bodies[piece.block.body];
  const s = body.faces[0].s as Extract<Surf, { kind: 'ridged' }>;
  const mesh = new Mesh();

  // The foot, in the colours of the sides above it.
  const small: Spec = { ...spec, bodies: [{ faces: body.foot! }], look: { ...spec.look, round: 0.02 } };
  const block = { ...piece.block, body: 0 };
  const faces = [...new Set(solidOf(small, block).flatMap((f) => ('face' in f.tag ? [f.tag.face] : [])))].sort((a, b) => a - b);
  const foot = buildFlat(small, { ...piece, block, faces });
  mesh.positions.push(...foot.positions);
  mesh.normals.push(...foot.normals);
  mesh.paint.push(...foot.paint);
  mesh.indices.push(...foot.indices);

  const [u, w] = frameOf(s.a);
  const angles = [...Array.from({ length: 9 }, (_, i) => (i * s.cap) / 9), ...Array.from({ length: Math.ceil(((Math.PI - s.cap) / s.ring) * ACROSS) }, (_, i) => s.cap + (i * s.ring) / ACROSS), Math.PI];
  const steps = angles.length - 1;
  const n = body.faces.length;
  body.faces.forEach(({ color, to }) => {
    // Every colour has an equal share of the way round, its own side in the middle of it.
    const flat = to && n > 1 ? sub(to, scale(s.a, dot(to, s.a))) : u;
    const middle = Math.atan2(dot(flat, w), dot(flat, u));
    const count = ROUND / n;
    const rows = angles.map((angle) => {
      const [r, slope] = ridge(s, angle);
      const [c, d] = [Math.cos(angle), Math.sin(angle)];
      return Array.from({ length: count + 1 }, (_, j) => {
        const turn = middle + ((j / count - 0.5) * 2 * Math.PI) / n;
        const out = add(scale(u, Math.cos(turn)), scale(w, Math.sin(turn)));
        const ray = add(scale(s.a, c), scale(out, d));
        const down: Vec3 = sub(scale(out, c), scale(s.a, d));
        return mesh.vertex(add(s.c, scale(ray, r)), normalize(sub(ray, scale(down, slope / r))), color);
      });
    });
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < count; j++) {
        const [a, b, c, d] = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]];
        if (i) mesh.indices.push(a, b, d);
        if (i < steps - 1) mesh.indices.push(b, c, d);
        else if (!i) mesh.indices.push(a, b, c);
      }
    }
  });
  return mesh.done(mesh.indices.length, 0);
}
