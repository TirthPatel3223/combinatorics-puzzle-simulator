import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { ShapeModId } from '../../src/shapemods/ids';
import { Model } from '../../src/shapemods/model';
import { specOf } from '../../src/shapemods/specs';
it('lists the pieces of a puzzle', () => { const m = new Model(specOf(env.ID as ShapeModId)); writeFileSync('fit-out/tmp2.txt', m.pieces.map((p, i) => [i, p.sides.join(), p.center.map((x) => x.toFixed(3)).join(), 'faces', p.faces.join(), 'spots', p.spots.length].join(' ')).join('\n') + '\n'); });
