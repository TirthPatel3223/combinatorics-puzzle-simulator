import { type Plane, halfSpace } from '../puzzle/planes';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type MixupId, type MixupSpec } from './catalog';
import { type FaceId, SQRT3, STICKER_INSET_MM, T_LIM4 } from './config';
import { FACES } from './geometry';
import { buildSolidPoly, type PieceDef, type PieceKind } from './pieces';

/**
 * LimCube Master Mixup 0, I, II, III and VII, in [-1, 1]^3 cube units (docs/limcube-master-mixup.md).
 *
 * One 30° mixup with the cuts of the 4x4 Mixups, glued together in five ways. Along an arm of a face, from
 * the centre [-T, T] out to the edge of the cube:
 *   - wing        [T, C1]
 *   - inner edge  [C1, C3], one bar, or two halves meeting at C2 = 1/sqrt(3)
 *   - outer edge  [C3, 1], one piece with the outer edge of the next face
 * A 30° turn of a middle layer puts an inner edge exactly where a centre was and an outer edge exactly
 * where a wing was. The outer edge must be one piece with two colours: turned 30° it lies wholly on one
 * side of every cut, so nothing could ever pull its halves apart.
 */
export interface MasterMixupLayout {
  /** The middle layers are halved at 0: four layers, not three. */
  readonly halved: boolean;
  /** The centres are halved both ways too. */
  readonly centreSplit: boolean;
  /** The inner edges are cut at C2. */
  readonly innerSplit: boolean;
}

export const MASTER_MIXUP_LAYOUTS: Readonly<Partial<Record<MixupId, MasterMixupLayout>>> = {
  'limcube-master-mixup-0': { halved: false, centreSplit: false, innerSplit: false },
  'limcube-master-mixup-i': { halved: true, centreSplit: true, innerSplit: true },
  'limcube-master-mixup-ii': { halved: true, centreSplit: false, innerSplit: true },
  'limcube-master-mixup-iii': { halved: true, centreSplit: true, innerSplit: false },
  'limcube-master-mixup-vii': { halved: true, centreSplit: false, innerSplit: false },
};

type Axis = 0 | 1 | 2;
type Sign = 1 | -1;

const SIGNS: readonly Sign[] = [-1, 1];

function faceFor(axis: Axis, sign: Sign): FaceId {
  return (['LR', 'DU', 'BF'][axis][sign === 1 ? 1 : 0]) as FaceId;
}

export function buildLimCubeMasterPieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const layout = MASTER_MIXUP_LAYOUTS[spec.id];
  const T = spec.tCut;
  if (!layout) throw new Error(`${spec.id} is not a Master Mixup`);
  if (Math.abs(T - T_LIM4) > 1e-9) throw new Error(`${spec.id} must use tCut = T_LIM4`);

  const pieces: PieceDef[] = [];
  const add = (kind: PieceKind, label: string, planes: readonly Plane[], faces: readonly FaceId[]): void => {
    const poly = polyhedronFromPlanes(planes, 1e-11);
    if (!poly) throw new Error(`${spec.id}: ${label} is empty`);
    pieces.push({
      id: pieces.length,
      kind,
      label,
      poly,
      solidPoly: buildSolidPoly(planes, gapUnit),
      stickerInsetMm: STICKER_INSET_MM,
      stickers: faces.map((face) => ({ face, normal: FACES[face].normal, planeOffset: 1 })),
    });
  };

  /** The half-space ca * a + cb * b + cc * c <= d, with a, b, c measured along three signed axes. */
  const frame =
    (a: Axis, sa: Sign, b: Axis, sb: Sign, c: Axis) =>
    (ca: number, cb: number, cc: number, d: number): Plane => {
      const n: [number, number, number] = [0, 0, 0];
      n[a] = ca * sa;
      n[b] = cb * sb;
      n[c] = cc;
      return halfSpace(n, d);
    };

  const whole = [{ lo: -T, hi: T, tag: '' }];
  const halves = [
    { lo: -T, hi: 0, tag: '-' },
    { lo: 0, hi: T, tag: '+' },
  ];

  // Corners: [T, 1]^3.
  for (const sx of SIGNS) {
    for (const sy of SIGNS) {
      for (const sz of SIGNS) {
        const signs = [sx, sy, sz] as const;
        const planes: Plane[] = [];
        for (const a of [0, 1, 2] as const) {
          const p = frame(a, signs[a], ((a + 1) % 3) as Axis, 1, ((a + 2) % 3) as Axis);
          planes.push(p(1, 0, 0, 1), p(-1, 0, 0, -T));
        }
        const faces = ([0, 1, 2] as const).map((a) => faceFor(a, signs[a]));
        add('corner', `Corner-${faces[1]}${faces[2]}${faces[0]}`, planes, faces);
      }
    }
  }

  // Centres: [-T, T]^2 on every face, tapering inwards at 30°.
  const centreParts = layout.centreSplit ? halves : whole;
  for (const a of [0, 1, 2] as const) {
    for (const sa of SIGNS) {
      const face = faceFor(a, sa);
      const p = frame(a, sa, ((a + 1) % 3) as Axis, 1, ((a + 2) % 3) as Axis);
      for (const u of centreParts) {
        for (const v of centreParts) {
          add(
            'center',
            `Center-${face}${u.tag || v.tag ? `-${u.tag}${v.tag}` : ''}`,
            [
              p(1, 0, 0, 1),
              p(0, 1, 0, u.hi),
              p(0, -1, 0, -u.lo),
              p(0, 0, 1, v.hi),
              p(0, 0, -1, -v.lo),
              p(-1, SQRT3, 0, -2 * T),
              p(-1, -SQRT3, 0, -2 * T),
              p(-1, 0, SQRT3, -2 * T),
              p(-1, 0, -SQRT3, -2 * T),
            ],
            [face],
          );
        }
      }
    }
  }

  // The twelve edges of the cube and the two arms next to each: c runs along the edge.
  for (const c of [0, 1, 2] as const) {
    const a = ((c + 1) % 3) as Axis;
    const b = ((c + 2) % 3) as Axis;
    for (const sa of SIGNS) {
      for (const sb of SIGNS) {
        const fa = faceFor(a, sa);
        const fb = faceFor(b, sb);
        for (const part of layout.halved ? halves : whole) {
          const tag = part.tag && `-${part.tag}`;
          const across = (p: ReturnType<typeof frame>): Plane[] => [p(0, 0, 1, part.hi), p(0, 0, -1, -part.lo)];

          const e = frame(a, sa, b, sb, c);
          add(
            'edge',
            `Edge-${fa}${fb}${tag}`,
            [e(1, 0, 0, 1), e(0, 1, 0, 1), e(1, -SQRT3, 0, -2 * T), e(-SQRT3, 1, 0, -2 * T), ...across(e)],
            [fa, fb],
          );

          for (const [face, other, p] of [
            [fa, fb, frame(a, sa, b, sb, c)],
            [fb, fa, frame(b, sb, a, sa, c)],
          ] as const) {
            const name = `${face}-${other}${tag}`;
            add(
              'strip30-inner',
              `Wing-${name}`,
              [p(1, 0, 0, 1), p(0, -1, 0, -T), p(-1, SQRT3, 0, -2 * T), ...across(p)],
              [face],
            );
            // The shape of a centre, turned 30°: (1, -sqrt3) and (-1, sqrt3) <= 2T are its sides at -T and T,
            // the last four walls its taper.
            const inner = (near: number, far: number): Plane[] => [
              p(1, 0, 0, 1),
              p(1, -SQRT3, 0, near),
              p(-1, SQRT3, 0, far),
              p(0, -1, 0, -T),
              p(-SQRT3, 1, 0, -2 * T),
              p(-SQRT3 / 2, -0.5, SQRT3, -2 * T),
              p(-SQRT3 / 2, -0.5, -SQRT3, -2 * T),
              ...across(p),
            ];
            if (layout.innerSplit) {
              add('strip30-med', `InnerEdgeA-${name}`, inner(2 * T, 0), [face]);
              add('strip30-med', `InnerEdgeB-${name}`, inner(0, 2 * T), [face]);
            } else {
              add('strip30-med', `InnerEdge-${name}`, inner(2 * T, 2 * T), [face]);
            }
          }
        }
      }
    }
  }

  return pieces;
}
