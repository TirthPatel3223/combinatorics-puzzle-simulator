/** Prints facts about the engine: piece counts, blocked cuts, jumble stops and what unlocks. */

import { it } from 'vitest';
import { AXIS_NAMES, CUT_COUNT } from '../../src/ajmorphix/geometry';
import { cutName } from '../../src/ajmorphix/notation';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { SHAPE_SAMPLES } from '../../src/ajmorphix/samples';
import { AjMorphixModel, AjMorphixState } from '../../src/ajmorphix/state';

it('explores the engine', () => {
  SHAPES.forEach((s, i) => {
    const n = PIECES.filter((p) => p.shape === i).length;
    console.log(`${s.name}: ${n} pieces, faces ${s.faces.join('')}, ${SHAPE_SAMPLES[i].count} samples`);
  });
  console.log('pieces', PIECES.length, 'stickers', PIECES.reduce((a, p) => a + p.colors.length, 0));
  const model = new AjMorphixModel();
  const st = AjMorphixState.solved(model);
  console.log('solved: free cuts', st.freeCuts().length, 'of', CUT_COUNT, 'solved', st.isSolved());
  for (const cut of [0, 12, 1, 13]) {
    const members = st.members(cut);
    const count = SHAPES.map((s, i) => `${s.name}=${members.filter((p) => PIECES[p].shape === i).length}`);
    console.log(cutName(cut), 'moves', members.length, count.join(' '));
    for (const dir of [1, -1] as const) {
      for (const stop of st.stops(cut, dir)) {
        const t = st.clone();
        t.apply(stop.turn);
        const free = t.freeCuts();
        console.log(
          `  dir ${dir} ${((stop.angle * 180) / Math.PI).toFixed(2)}°: free ${free.length} tetra ${t.isTetraShape()} out ${t.outOfShapeCount()}`,
        );
      }
    }
  }
  console.log('axes', AXIS_NAMES.join(' '));
}, 300000);
