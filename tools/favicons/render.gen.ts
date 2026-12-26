/**
 * Generates crisp solved-corner 64×64 vector SVG favicons for all standalone & top-level puzzle tabs
 * directly from each puzzle's real 3D Three.js meshes and its own `corner` ViewPreset.
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/render.gen.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { BAGUA_PIECES } from '../../src/bagua/pieces';
import { buildBaguaVisuals, setPieceTransform as setBaguaTransform } from '../../src/bagua/render/meshes';
import { BaguaState } from '../../src/bagua/state';
import { BramGear2Animator } from '../../src/bram-gear2/render/animator';
import { buildBramGear2Visuals } from '../../src/bram-gear2/render/meshes';
import { buildBramGear2Geometry } from '../../src/bram-gear2/render/pieces';
import { BramGear2State } from '../../src/bram-gear2/state';
import { CUT_S } from '../../src/config';
import { buildCoreMesh as buildCrazyBadCoreMesh, buildCrazyBadVisuals, setPieceTransform as setCrazyBadTransform } from '../../src/crazybad/render/meshes';
import { buildCrazyBadGeometry } from '../../src/crazybad/render/pieces';
import { CrazyBadState } from '../../src/crazybad/state';
import { buildModel as buildCurvyModel } from '../../src/curvy/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/curvy/render/csg';
import { buildCore as buildCurvyCore, buildCurvyVisuals, setPieceTransform as setCurvyTransform } from '../../src/curvy/render/meshes';
import { CurvyState } from '../../src/curvy/state';
import { buildCoreMesh as buildDavidCoreMesh, buildDavidVisuals, setPieceTransform as setDavidTransform } from '../../src/david/render/meshes';
import { buildDavidGeometry, defaultFillet as defaultDavidFillet } from '../../src/david/render/pieces';
import { DavidState } from '../../src/david/state';
import { GearShiftAnimator } from '../../src/gear-shift/render/animator';
import { buildCoreGroup as buildGearShiftCoreGroup, buildCornerVisuals as buildGearShiftVisuals } from '../../src/gear-shift/render/meshes';
import { buildGearShiftGeometry, defaultFillet as defaultGearShiftFillet } from '../../src/gear-shift/render/pieces';
import { GearShiftState } from '../../src/gear-shift/state';
import { Gear5Animator } from '../../src/gear5/render/animator';
import { buildGear5Visuals } from '../../src/gear5/render/meshes';
import { buildGear5Geometry } from '../../src/gear5/render/pieces';
import { Gear5State } from '../../src/gear5/state';
import { buildCoreMesh as buildGearedMixupCoreMesh, buildMixupVisuals as buildGearedMixupVisuals, setPieceTransform as setGearedMixupTransform } from '../../src/geared-mixup/render/meshes';
import { buildGearedMixupGeometry, defaultFillet as defaultGearedMixupFillet } from '../../src/geared-mixup/render/pieces';
import { GearedMixupState } from '../../src/geared-mixup/state';
import { INSANITY_PIECES } from '../../src/insanity/pieces';
import { buildInsanityVisuals } from '../../src/insanity/render/meshes';
import { buildCoreMesh as buildMalteseCoreMesh, buildMalteseVisuals, setPieceTransform as setMalteseTransform } from '../../src/maltese/render/meshes';
import { buildMalteseGeometry, defaultFillet as defaultMalteseFillet } from '../../src/maltese/render/pieces';
import { MalteseState } from '../../src/maltese/state';
import { PUPPET_VARIANTS } from '../../src/puppet/config';
import { buildPuppetVisuals, setPieceTransform as setPuppetTransform } from '../../src/puppet/render/meshes';
import { buildPuppetGeometry } from '../../src/puppet/render/pieces';
import { PuppetState } from '../../src/puppet/state';
import { SHAPES as BUTTERFLOWER_SHAPES } from '../../src/butterflower/pieces';
import { buildShapeCsg as buildButterflowerShapeCsg } from '../../src/butterflower/render/csg';
import { buildPieceVisuals as buildButterflowerVisuals, pieceQuaternion as butterflowerQuat } from '../../src/butterflower/render/meshes';
import { ButterflowerState } from '../../src/butterflower/state';
import { SHAPES as FLOWERCOPTER_SHAPES } from '../../src/flowercopter/pieces';
import { buildShapeCsg as buildFlowerCopterShapeCsg } from '../../src/flowercopter/render/csg';
import { buildPieceVisuals as buildFlowerCopterVisuals, pieceQuaternion as flowerCopterQuat } from '../../src/flowercopter/render/meshes';
import { FlowerCopterState } from '../../src/flowercopter/state';
import { SHAPES as MASTERCLOVER_SHAPES } from '../../src/masterclover/pieces';
import { buildShapeCsg as buildMasterCloverShapeCsg } from '../../src/masterclover/render/csg';
import { buildPieceVisuals as buildMasterCloverVisuals, pieceQuaternion as masterCloverQuat } from '../../src/masterclover/render/meshes';
import { MasterCloverState } from '../../src/masterclover/state';
import { createModel as createTangramModel } from '../../src/puzzle/model';
import { buildAllPieceMeshSpecs } from '../../src/quantum4/render/pieces';
import { buildPieceVisuals as buildTangramVisuals } from '../../src/render/meshes';
import { TANGRAM_VIEWS, type ViewPreset } from '../../src/render/scene';
import { SUN_PIECES_BY_VARIANT } from '../../src/sun/pieces';
import { buildSunVisuals, setPieceTransform as setSunTransform } from '../../src/sun/render/meshes';
import { SunState } from '../../src/sun/state';
import { buildVisuals as buildSquare1Visuals, placeAll as placeSquare1 } from '../../src/square1/render/meshes';
import { Square1State } from '../../src/square1/state';
import { placeAll as placeCamo } from '../../src/camosq2/render/animator';
import { buildVisuals as buildCamoVisuals } from '../../src/camosq2/render/meshes';
import { CamoState } from '../../src/camosq2/state';
import { QUANTUM_PIECES } from '../../src/quantum4/pieces';
import { buildQuantumVisuals, setPieceTransform as setQuantumTransform } from '../../src/quantum4/render/meshes';
import { QuantumState } from '../../src/quantum4/state';
import { buildModel as buildDecethModel } from '../../src/deceth/pieces';
import { buildCore as buildDecethCore, buildVisuals as buildDecethVisuals, setPieceTransform as setDecethTransform } from '../../src/deceth/render/meshes';
import { DecethState } from '../../src/deceth/state';
import { renderCornerFaviconSvg } from './svgRaster';

const ROOT = join(__dirname, '../..');
const PUBLIC_FAV = join(ROOT, 'public/favicons');

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function writeIcon(id: string, title: string, root: THREE.Object3D, preset: ViewPreset): void {
  mkdirSync(PUBLIC_FAV, { recursive: true });
  const svg = renderCornerFaviconSvg(root, title, preset, `${id} solved corner`);
  writeFileSync(join(PUBLIC_FAV, `${id}.svg`), svg, 'utf-8');
}

it('generates the solved-corner SVG favicon for the Square-1', () => {
  const { root, visuals } = buildSquare1Visuals();
  placeSquare1(visuals, Square1State.solved());
  writeIcon('square-1', 'Square-1', root, { rows: IDENTITY_ROWS, azimuth: 36, elevation: 28 });
});

it('generates the solved-corner SVG favicon for the Ji 2×2×6 SQ2', () => {
  const { root, visuals } = buildCamoVisuals();
  placeCamo(visuals, CamoState.solved());
  writeIcon('ji-2x2x6-sq2', 'Ji Camouflage 2×2×6 SQ2', root, { rows: IDENTITY_ROWS, azimuth: 36, elevation: 28 });
});

it('generates the solved-corner SVG favicon for the MF8 DeCETH Cube', () => {
  const model = buildDecethModel();
  const st = DecethState.solved(model);
  const root = new THREE.Group();
  for (const v of buildDecethVisuals(model)) {
    setDecethTransform(v, st.matrix(v.pieceId));
    root.add(v.group);
  }
  root.add(buildDecethCore());
  writeIcon('mf8-deceth-cube', 'MF8 DeCETH Cube', root, { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 });
});

it('generates solved-corner SVG favicons for Tangram Cube Extreme & Original', () => {
  for (const [id, variant, title] of [
    ['tangram-cube-extreme', 'extreme', 'Tangram Cube Extreme'],
    ['tangram-cube', 'original', 'Tangram Cube'],
  ] as const) {
    const model = createTangramModel(variant, CUT_S);
    const visuals = buildTangramVisuals(model);
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);
    writeIcon(id, title, root, TANGRAM_VIEWS.corner);
  }
});

it('generates solved-corner SVG favicons for Curvy Copter & Plus', async () => {
  const wasm = await loadManifold();
  const preset: ViewPreset = { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 };
  for (const [id, variant, title] of [
    ['curvy-copter', 'cc', 'Curvy Copter'],
    ['curvy-copter-plus', 'plus', 'Curvy Copter Plus'],
  ] as const) {
    const model = buildCurvyModel(variant);
    const geos = model.shapes.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
    const visuals = buildCurvyVisuals(model, geos);
    const st = CurvyState.solved(model);
    const root = new THREE.Group();
    for (const v of visuals) {
      setCurvyTransform(v, st.matrix(v.pieceId));
      root.add(v.group);
    }
    root.add(buildCurvyCore());
    writeIcon(id, title, root, preset);
  }
}, 600_000);

it('generates solved-corner SVG favicons for Maltese, David, Geared Mixup, Gear Shift, Bram 2x2, and Gear 5x5', async () => {
  const wasm = await loadManifold();

  // Maltese Gear Cube
  {
    const geo = buildMalteseGeometry(wasm, defaultMalteseFillet());
    const visuals = buildMalteseVisuals(geo);
    const st = MalteseState.solved();
    const root = new THREE.Group();
    for (const v of visuals) {
      setMalteseTransform(v, st.matrix(v.pieceId));
      root.add(v.group);
    }
    root.add(buildMalteseCoreMesh(geo));
    writeIcon('maltese-gear-cube', 'Maltese Gear Cube', root, { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 });
  }

  // David's Gear Cube
  {
    const geo = buildDavidGeometry(wasm, defaultDavidFillet());
    const visuals = buildDavidVisuals(geo);
    const st = DavidState.solved();
    const root = new THREE.Group();
    for (const v of visuals) {
      setDavidTransform(v, st.matrix(v.pieceId));
      root.add(v.group);
    }
    root.add(buildDavidCoreMesh(geo));
    writeIcon('davids-gear-cube', "David's Gear Cube", root, { rows: IDENTITY_ROWS, azimuth: -45, elevation: 28 });
  }

  // Geared Mixup
  {
    const geo = buildGearedMixupGeometry(wasm, defaultGearedMixupFillet());
    const visuals = buildGearedMixupVisuals(geo);
    const st = GearedMixupState.solved();
    const root = new THREE.Group();
    for (const v of visuals) {
      setGearedMixupTransform(v, st.matrix(v.pieceId));
      root.add(v.group);
    }
    root.add(buildGearedMixupCoreMesh(geo));
    writeIcon('geared-mixup', 'Geared Mixup', root, { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 });
  }

  // Gear Shift
  {
    const geo = buildGearShiftGeometry(wasm, defaultGearShiftFillet());
    const visuals = buildGearShiftVisuals(geo);
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);
    root.add(buildGearShiftCoreGroup(geo));
    const anim = new GearShiftAnimator(visuals, GearShiftState.solved());
    anim.jumpTo(GearShiftState.solved(), null);
    writeIcon('gear-shift', 'Gear Shift', root, { rows: IDENTITY_ROWS, azimuth: 42, elevation: 28 });
  }

  // Bram & Oskar Gear 2x2 & Plus
  for (const [id, variant, title] of [
    ['brams-gear-2x2', 'original', 'Bram & Oskar Gear 2×2'],
    ['brams-gear-2x2-plus', 'plus', 'Bram & Oskar Gear 2×2 Plus'],
  ] as const) {
    const geo = buildBramGear2Geometry(wasm, variant);
    const visuals = buildBramGear2Visuals(geo);
    const root = new THREE.Group();
    for (const c of visuals.corners) root.add(c.group);
    for (const g of visuals.gears) root.add(g.carrierGroup);
    root.add(visuals.core);
    const anim = new BramGear2Animator(visuals, BramGear2State.solved(variant));
    anim.jumpTo(BramGear2State.solved(variant));
    writeIcon(id, title, root, { rows: IDENTITY_ROWS, azimuth: 38, elevation: 24 });
  }

  // Gear 5x5x5
  {
    const geo = buildGear5Geometry(wasm);
    const visuals = buildGear5Visuals(geo);
    const root = new THREE.Group();
    for (const p of visuals.pieces) {
      root.add(p.group);
      if (p.carrierGroup) root.add(p.carrierGroup);
    }
    root.add(visuals.core);
    const anim = new Gear5Animator(visuals, Gear5State.solved());
    anim.jumpTo(Gear5State.solved());
    writeIcon('gear-5x5', 'Gear 5×5×5', root, { rows: IDENTITY_ROWS, azimuth: 40, elevation: 26 });
  }
}, 600_000);

it('generates solved-corner SVG favicons for CrazyBad 4x4x5, Bagua, Sun, Insanity, and Puppet', async () => {
  // CrazyBad 4x4x5
  {
    const geo = buildCrazyBadGeometry(true);
    const visuals = buildCrazyBadVisuals(geo);
    const st = CrazyBadState.solved();
    const root = new THREE.Group();
    for (const v of visuals) {
      setCrazyBadTransform(v, st.pos[v.pieceId], st.ori[v.pieceId]);
      root.add(v.group);
    }
    root.add(buildCrazyBadCoreMesh(geo));
    writeIcon('crazybad-4x4x5', 'CrazyBad 4×4×5', root, { rows: IDENTITY_ROWS, azimuth: 45, elevation: 26 });
  }

  // DaYan Bagua Cube
  {
    const { visuals, core } = buildBaguaVisuals(BAGUA_PIECES);
    const st = BaguaState.solved();
    const root = new THREE.Group();
    for (const v of visuals) {
      setBaguaTransform(v, st.orientation(v.pieceId));
      root.add(v.group);
    }
    root.add(core);
    writeIcon('dayan-bagua-cube', 'DaYan Bagua Cube', root, { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 });
  }

  // MF8 Sun Cube & Bandaged Sun Cube
  for (const [id, variant, title] of [
    ['mf8-sun-cube', 'standard', 'MF8 Sun Cube'],
    ['mf8-sun-cube-bandaged', 'bandaged', 'MF8 Bandaged Sun Cube'],
  ] as const) {
    const { visuals, core } = buildSunVisuals(SUN_PIECES_BY_VARIANT[variant]);
    const st = SunState.solved(variant);
    const root = new THREE.Group();
    for (const v of visuals) {
      setSunTransform(v, st.orientation(v.pieceId));
      root.add(v.group);
    }
    root.add(core);
    writeIcon(id, title, root, { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 });
  }

  // Pitcher Insanity Cube
  {
    const { visuals, core } = buildInsanityVisuals(INSANITY_PIECES);
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);
    root.add(core);
    const pole1Rows: ViewPreset['rows'] = [
      [0, 0, 1],
      [0, 1, 0],
      [-1, 0, 0],
    ];
    writeIcon('pitcher-insanity-cube', 'Pitcher Insanity Cube', root, { rows: pole1Rows, azimuth: 42, elevation: 26 });
  }

  // MoYu Puppet Cube I & II
  const wasm = await loadManifold();
  const v2Rows: ViewPreset['rows'] = [
    [-1, 0, 0],
    [0, 1, 0],
    [0, 0, -1],
  ];
  for (const [id, variant, title, rows] of [
    ['moyu-puppet-cube-1', 'v1', 'MoYu Puppet Cube I', IDENTITY_ROWS],
    ['moyu-puppet-cube-2', 'v2', 'MoYu Puppet Cube II', v2Rows],
  ] as const) {
    const geom = buildPuppetGeometry(wasm, variant, true);
    const { visuals, core } = buildPuppetVisuals(variant, geom);
    const st = PuppetState.solved(variant);
    const C = PUPPET_VARIANTS[variant].coreCenter;
    const root = new THREE.Group();
    for (const v of visuals) {
      setPuppetTransform(v, st.matrix(v.pieceId), C);
      root.add(v.group);
    }
    root.add(core);
    writeIcon(id, title, root, { rows, azimuth: 38, elevation: 25 });
  }
}, 600_000);

it('generates solved-corner SVG favicon for LanLan Butterflower Cube', async () => {
  const wasm = await loadManifold();
  const built = BUTTERFLOWER_SHAPES.map((_, i) => buildButterflowerShapeCsg(wasm, i));
  const assets = buildButterflowerVisuals(built);
  const st = ButterflowerState.solved();
  assets.visuals.forEach((v, i) => butterflowerQuat(st.matrix(i), v.group.quaternion));
  writeIcon('lanlan-butterflower-cube', 'LanLan Butterflower Cube', assets.root, {
    rows: IDENTITY_ROWS,
    azimuth: 38,
    elevation: 28,
  });
  assets.dispose();
}, 600_000);

it('generates solved-corner SVG favicon for LanLan Flower Copter', async () => {
  const wasm = await loadManifold();
  const built = FLOWERCOPTER_SHAPES.map((_, i) => buildFlowerCopterShapeCsg(wasm, i));
  const assets = buildFlowerCopterVisuals(built);
  const st = FlowerCopterState.solved();
  assets.visuals.forEach((v, i) => flowerCopterQuat(st.matrix(i), v.group.quaternion));
  writeIcon('lanlan-flower-copter', 'LanLan Flower Copter', assets.root, {
    rows: IDENTITY_ROWS,
    azimuth: 38,
    elevation: 28,
  });
  assets.dispose();
}, 600_000);

it('generates solved-corner SVG favicon for LanLan Master Clover Cube', async () => {
  const wasm = await loadManifold();
  const built = MASTERCLOVER_SHAPES.map((_, i) => buildMasterCloverShapeCsg(wasm, i));
  const assets = buildMasterCloverVisuals(built);
  const st = MasterCloverState.solved();
  assets.visuals.forEach((v, i) => masterCloverQuat(st.matrix(i), v.group.quaternion));
  writeIcon('lanlan-master-clover-cube', 'LanLan Master Clover Cube', assets.root, {
    rows: IDENTITY_ROWS,
    azimuth: 38,
    elevation: 28,
  });
  assets.dispose();
}, 600_000);

it('generates solved-corner SVG favicon for MF8 Quantum Cube V4', async () => {
  const wasm = await loadManifold();
  const { visuals, core } = buildQuantumVisuals(QUANTUM_PIECES, buildAllPieceMeshSpecs(QUANTUM_PIECES, wasm));
  const st = new QuantumState(QUANTUM_PIECES);
  const root = new THREE.Group();
  for (const v of visuals) {
    setQuantumTransform(v, st.orientation(v.pieceId));
    root.add(v.group);
  }
  root.add(core);
  writeIcon('mf8-quantum-cube-v4', 'MF8 Quantum Cube V4', root, {
    rows: IDENTITY_ROWS,
    azimuth: -35,
    elevation: 26,
  });
}, 600_000);
