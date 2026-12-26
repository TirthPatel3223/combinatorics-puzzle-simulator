/**
 * Writes public/favicons/mf8-vergo-pentagram.svg from the app's own meshes (solved, corner view).
 *
 *   npx vitest run -c tools/pentagram/vitest.config.ts favicon
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PUZZLE_INFO } from '../../src/pentagram/config';
import { ALL_PIECES } from '../../src/pentagram/pieces';
import { buildPieceVisuals, pieceQuaternion } from '../../src/pentagram/render/meshes';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it('writes the favicon', () => {
  const { root, visuals } = buildPieceVisuals();
  visuals.forEach((v, i) => pieceQuaternion(ALL_PIECES[i].orientation, v.group.quaternion));
  const svg = renderCornerFaviconSvg(
    root,
    PUZZLE_INFO.name,
    { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: (Math.asin(1.8944 / 2.384) * 180) / Math.PI },
    'mf8-vergo-pentagram solved corner view',
  );
  writeFileSync('public/favicons/mf8-vergo-pentagram.svg', svg, 'utf-8');
}, 600_000);
