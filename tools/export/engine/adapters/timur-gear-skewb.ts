/**
 * Timur's Gear Skewb (src/timurgearskewb): a Skewb whose four pronged corners hold a gear of six teeth and whose six
 * centres hold a sun of eight. A corner turns the half of the cube around it by a third; the gears at the cut run five
 * teeth. G runs all gears by one tooth while nothing else moves. Never blocked.
 *
 * Tokens: the eight corners both ways, and G both ways.
 *
 * Bodies and their stickers, laid where they are on the solved puzzle and carried by `state.carrier` / `state.gear`:
 *   carrier of a corner (pronged or tall)  three, in the face colours
 *   gear of a pronged corner               three, nearer the corner: it must be home in its carrier to be solved
 *   centre                                 one, no tangent: the solved test looks only at where a centre is
 *   sun                                    none: it looks the same at every tooth
 */
import { CORNERS, FACES, FACE_NORMAL, faceOf } from '../../../../src/timurgearskewb/geometry';
import { type Move, SPIN, formatMove, invertMove } from '../../../../src/timurgearskewb/notation';
import { PIECES, PRONGED_IDS } from '../../../../src/timurgearskewb/pieces';
import { TimurGearSkewbState } from '../../../../src/timurgearskewb/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

const GEAR0 = PIECES.length;
const cornerStickers = (body: number, v: Vec3, along: number, part: string): PlainSticker[] =>
  [0, 1, 2].map((a) => {
    const normal: Vec3 = [a === 0 ? v[0] : 0, a === 1 ? v[1] : 0, a === 2 ? v[2] : 0];
    return { piece: body, colour: FACES.indexOf(faceOf(normal)), centre: v.map((x, b) => (b === a ? x : x * along)) as unknown as Vec3, normal, part };
  });

export const adapter: EngineAdapter<TimurGearSkewbState> = plainAdapter<TimurGearSkewbState, Move>({ id: 'timur-gear-skewb', title: 'Timur Gear Skewb', app: 'timurgearskewb' }, () => {
  const stickers: PlainSticker[] = [
    ...PIECES.flatMap((p): PlainSticker[] =>
      p.kind === 'centre' ? [{ piece: p.id, colour: FACES.indexOf(faceOf(p.home)), centre: p.home, normal: p.home, part: 'centre' }] : cornerStickers(p.id, p.home, 0.45, p.kind),
    ),
    ...PRONGED_IDS.flatMap((id) => cornerStickers(GEAR0 + id, PIECES[id].home, 0.8, 'gear')),
  ];
  return {
    colours: FACES.map((f) => `${f} ${FACE_NORMAL[f].join(' ')}`),
    stickers,
    solved: () => TimurGearSkewbState.solved(),
    clone: (s) => s.clone(),
    play: (s, m) => s.apply(m),
    pose: (s, body) => (body >= GEAR0 ? s.gear(body - GEAR0) : s.carrier(body)),
    moves: [...CORNERS.map((_, corner) => corner), SPIN].flatMap((corner) => ([1, -1] as const).map((dir): Move => ({ corner, dir }))),
    name: formatMove,
    invert: invertMove,
    notes: [
      '14 pieces: 4 pronged corners with a gear, 4 tall corners, 6 centres with a sun',
      'the suns look the same at every tooth and carry no sticker; a centre carries no tangent',
    ],
  };
});
