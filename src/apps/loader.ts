import { type AssortedId, isAssortedId } from '../assorted/ids';
import { type BandagedId, isBandagedId } from '../bandaged/ids';
import { BIGMINX_IDS, type BigminxId } from '../bigminx/ids';
import { type ClockId, isClockId } from '../clocks/ids';
import { type GearworkId, isGearworkId } from '../gearworks/ids';
import { type CubeModId, isCubeModId } from '../cubemods/ids';
import { DODECA_IDS, type DodecaId } from '../dodeca/ids';
import type { GemId } from '../gem/specs';
import { type GridModId, isGridModId } from '../gridmods/ids';
import { type IcosaId, isIcosaId } from '../icosa/ids';
import { isPrismId, type PrismId } from '../prisms/ids';
import { isRemoldId, type RemoldId } from '../remold/ids';
import { isShapeModId, type ShapeModId } from '../shapemods/ids';
import { type RoundId, isRoundId } from '../rounds/ids';
import { TETRA_IDS, type TetraId } from '../tetra/ids';
import type { PuzzleTabId } from '../ui/puzzleTabs';
import type { AppContext } from './context';

type Load = (ctx: AppContext) => Promise<void>;
/** Puzzles whose app runs a whole family of them. */
type FamilyId = GemId | IcosaId | TetraId | BigminxId | DodecaId | PrismId | ClockId | GearworkId | BandagedId | GridModId | ShapeModId | RemoldId | CubeModId | AssortedId | RoundId;

/**
 * Each app is its own lazily loaded file, so a page only downloads what it needs. Every import stands in a function of
 * its own: the build then lists the files of that app alone for preloading. (In one long `a ? import() : b ? import()`
 * chain it would preload the files of the last app for every puzzle.)
 */
const APPS: Record<Exclude<PuzzleTabId, FamilyId>, Load> = {
  'square-1': (ctx) => import('../square1/app').then((m) => m.start(ctx)),
  masterball: (ctx) => import('../masterball/app').then((m) => m.start(ctx)),
  'ji-2x2x6-sq2': (ctx) => import('../camosq2/app').then((m) => m.start(ctx)),
  kilominx: (ctx) => import('../kilominx/app').then((m) => m.start(ctx)),
  'master-kilominx': (ctx) => import('../masterkilominx/app').then((m) => m.start(ctx)),
  'elite-kilominx': (ctx) => import('../elitekilominx/app').then((m) => m.start(ctx)),
  'kilominx-8x8': (ctx) => import('../kilominx8/app').then((m) => m.start(ctx)),
  megaminx: (ctx) => import('../megaminx/app').then((m) => m.start(ctx)),
  gigaminx: (ctx) => import('../gigaminx/app').then((m) => m.start(ctx)),
  teraminx: (ctx) => import('../teraminx/app').then((m) => m.start(ctx)),
  petaminx: (ctx) => import('../petaminx/app').then((m) => m.start(ctx)),
  fto: (ctx) => import('../fto/app').then((m) => m.start(ctx)),
  'master-fto': (ctx) => import('../masterfto/app').then((m) => m.start(ctx)),
  cto: (ctx) => import('../cto/app').then((m) => m.start(ctx)),
  'master-cto': (ctx) => import('../mastercto/app').then((m) => m.start(ctx)),
  'mefferts-4d8': (ctx) => import('../mefferts4d8/app').then((m) => m.start(ctx)),
  pyraminx: (ctx) => import('../pyraminx/app').then((m) => m.start(ctx)),
  'master-pyraminx': (ctx) => import('../masterpyraminx/app').then((m) => m.start(ctx)),
  'os-cube': (ctx) => import('../oscube/app').then((m) => m.start(ctx)),
  'time-machine': (ctx) => import('../timemachine/app').then((m) => m.start(ctx)),
  'tangram-cube-extreme': (ctx) => import('./tangram').then((m) => m.start(ctx, 'extreme')),
  'tangram-cube': (ctx) => import('./tangram').then((m) => m.start(ctx, 'original')),
  'maltese-gear-cube': (ctx) => import('../maltese/app').then((m) => m.start(ctx)),
  'davids-gear-cube': (ctx) => import('../david/app').then((m) => m.start(ctx)),
  'geared-mixup': (ctx) => import('../geared-mixup/app').then((m) => m.start(ctx)),
  'gear-shift': (ctx) => import('../gear-shift/app').then((m) => m.start(ctx)),
  'brams-gear-2x2': (ctx) => import('../bram-gear2/app').then((m) => m.start(ctx, 'original')),
  'brams-gear-2x2-plus': (ctx) => import('../bram-gear2/app').then((m) => m.start(ctx, 'plus')),
  'mf8-deceth-cube': (ctx) => import('../deceth/app').then((m) => m.start(ctx)),
  'gear-5x5': (ctx) => import('../gear5/app').then((m) => m.start(ctx)),
  'gear-3x3': (ctx) => import('../gear3/app').then((m) => m.start(ctx)),
  'carls-bubbloid-5x5x4': (ctx) => import('../bubbloid/app').then((m) => m.start(ctx)),
  'carls-bubbloid-4x4x5': (ctx) => import('../bubbloid4x4x5/app').then((m) => m.start(ctx)),
  'lanlan-mosaic-cube': (ctx) => import('../mosaic/app').then((m) => m.start(ctx)),
  'mf8-twins-skewb': (ctx) => import('../twinsskewb/app').then((m) => m.start(ctx)),
  'mf8-skewby-copter-plus': (ctx) => import('../skewbycopter/app').then((m) => m.start(ctx)),
  'limcube-skewby-copter-extreme': (ctx) => import('../skewbyextreme/app').then((m) => m.start(ctx)),
  'limcube-discrete-pyraminx': (ctx) => import('../discretepyraminx/app').then((m) => m.start(ctx)),
  'limcube-3x3-dreidel': (ctx) => import('../dreidel/app').then((m) => m.start(ctx)),
  'mf8-elite-skewb-cube': (ctx) => import('../eliteskewb/app').then((m) => m.start(ctx)),
  'dayan-7x7-skewb': (ctx) => import('../dayan7skewb/app').then((m) => m.start(ctx)),
  'yuxin-multi-skewb-cube': (ctx) => import('../multiskewb/app').then((m) => m.start(ctx)),
  'mfjs-meilong-polaris': (ctx) => import('../polaris/app').then((m) => m.start(ctx)),
  'mfjs-meilong-skewb-mixup-1': (ctx) => import('../skewbmixup1/app').then((m) => m.start(ctx, 1)),
  'mfjs-meilong-skewb-mixup-2': (ctx) => import('../skewbmixup1/app').then((m) => m.start(ctx, 2)),
  'mfjs-meilong-skewb-mixup-3': (ctx) => import('../skewbmixup1/app').then((m) => m.start(ctx, 3)),
  'mf8-sunminx': (ctx) => import('../sunminx/app').then((m) => m.start(ctx)),
  'aj-bauhinia-dodecahedron-ii': (ctx) => import('../bauhinia2/app').then((m) => m.start(ctx)),
  'clover-octahedron-fragmentation': (ctx) => import('../cloveroct/app').then((m) => m.start(ctx)),
  'diansheng-dual-octahedron': (ctx) => import('../octahedra/app').then((m) => m.start(ctx, 'diansheng-dual-octahedron')),
  'lanlan-4x4-octahedron': (ctx) => import('../octahedra/app').then((m) => m.start(ctx, 'lanlan-4x4-octahedron')),
  'limcube-hexagram-octahedron': (ctx) => import('../octahedra/app').then((m) => m.start(ctx, 'limcube-hexagram-octahedron')),
  'verypuzzle-clover-octahedron': (ctx) => import('../cloveroctahedron/app').then((m) => m.start(ctx)),
  'lanlan-edge-turning-octahedron': (ctx) => import('../eto/app').then((m) => m.start(ctx)),
  'timur-gear-skewb': (ctx) => import('../timurgearskewb/app').then((m) => m.start(ctx)),
  'timur-gear-octahedron': (ctx) => import('../gearocta/app').then((m) => m.start(ctx)),
  'mf8-heavens-eyes': (ctx) => import('../sunfamily/app').then((m) => m.start(ctx, 'heavens-eyes')),
  'mf8-big-dipper': (ctx) => import('../sunfamily/app').then((m) => m.start(ctx, 'big-dipper')),
  'mf8-cullinan-cube': (ctx) => import('../sunfamily/app').then((m) => m.start(ctx, 'cullinan')),
  'xj-tutt-starminx': (ctx) => import('../tuttstarminx/app').then((m) => m.start(ctx)),
  'mf8-void-megaminx-pentultimate': (ctx) => import('../voidpent/app').then((m) => m.start(ctx)),
  'mf8-void-master-pentultimate': (ctx) => import('../voidmasterpent/app').then((m) => m.start(ctx)),
  'mf8-vergo-pentagram': (ctx) => import('../pentagram/app').then((m) => m.start(ctx)),
  'aj-4x4-curvy-dinominx': (ctx) => import('../curvydino4/app').then((m) => m.start(ctx)),
  'lanlan-gear-megaminx': (ctx) => import('../gearmegaminx/app').then((m) => m.start(ctx)),
  'mf8-grilles-2': (ctx) => import('../grilles2/app').then((m) => m.start(ctx)),
  'crazybad-4x4x5': (ctx) => import('../crazybad/app').then((m) => m.start(ctx)),
  'dayan-bagua-cube': (ctx) => import('../bagua/app').then((m) => m.start(ctx)),
  'mf8-sun-cube': (ctx) => import('../sun/app').then((m) => m.start(ctx, 'standard')),
  'mf8-sun-cube-bandaged': (ctx) => import('../sun/app').then((m) => m.start(ctx, 'bandaged')),
  'mf8-quantum-cube-v1': (ctx) => import('../quantum4/app').then((m) => m.start(ctx, 'v1')),
  'mf8-quantum-cube-v2': (ctx) => import('../quantum4/app').then((m) => m.start(ctx, 'v2')),
  'mf8-quantum-cube-v3': (ctx) => import('../quantum4/app').then((m) => m.start(ctx, 'v3')),
  'mf8-quantum-cube-v4': (ctx) => import('../quantum4/app').then((m) => m.start(ctx, 'v4')),
  'mf8-duo-axis-cube': (ctx) => import('../duoaxis/app').then((m) => m.start(ctx)),
  'galaxy-hexastar-prism': (ctx) => import('../hexastar/app').then((m) => m.start(ctx)),
  'pitcher-insanity-cube': (ctx) => import('../insanity/app').then((m) => m.start(ctx)),
  'lanlan-andromeda-cube': (ctx) => import('../andromeda/app').then((m) => m.start(ctx)),
  'lanlan-master-clover-cube': (ctx) => import('../masterclover/app').then((m) => m.start(ctx)),
  'aj-clover-mastermorphix-plus': (ctx) => import('../ajmorphix/app').then((m) => m.start(ctx)),
  'lanlan-butterflower-cube': (ctx) => import('../butterflower/app').then((m) => m.start(ctx)),
  'lanlan-sunflower-cube': (ctx) => import('../sunflower/app').then((m) => m.start(ctx)),
  'lanlan-flower-copter': (ctx) => import('../flowercopter/app').then((m) => m.start(ctx)),
  'dayan-shuangfeiyan': (ctx) => import('../shuangfeiyan/app').then((m) => m.start(ctx)),
  'dayan-biyiniao': (ctx) => import('../biyiniao/app').then((m) => m.start(ctx)),
  'moyu-puppet-cube-1': (ctx) => import('../puppet/app').then((m) => m.start(ctx, 'v1')),
  'moyu-puppet-cube-2': (ctx) => import('../puppet/app').then((m) => m.start(ctx, 'v2')),
  cuboids: (ctx) => import('../cuboids/app').then((m) => m.start(ctx)),
  mixup: (ctx) => import('../mixup/app').then((m) => m.start(ctx)),
  'curvy-copter': (ctx) => import('../curvy/app').then((m) => m.start(ctx, 'cc')),
  'curvy-copter-plus': (ctx) => import('../curvy/app').then((m) => m.start(ctx, 'plus')),
};

const isGem = (id: string): id is GemId => id.startsWith('dayan-gem-');
const isTetra = (id: string): id is TetraId => (TETRA_IDS as readonly string[]).includes(id);
const isDodeca = (id: string): id is DodecaId => (DODECA_IDS as readonly string[]).includes(id);
const isBigminx = (id: string): id is BigminxId => (BIGMINX_IDS as readonly string[]).includes(id);

/** Loads a puzzle's app and starts it on the page. */
export async function startPuzzle(ctx: AppContext, puzzle: PuzzleTabId): Promise<void> {
  if (isGem(puzzle)) return (await import('../gem/app')).start(ctx, puzzle);
  if (isIcosaId(puzzle)) return (await import('../icosa/app')).start(ctx, puzzle);
  if (isTetra(puzzle)) return (await import('../tetra/app')).start(ctx, puzzle);
  if (isBigminx(puzzle)) return (await import('../bigminx/app')).start(ctx, puzzle);
  if (isDodeca(puzzle)) return (await import('../dodeca/app')).start(ctx, puzzle);
  if (isPrismId(puzzle)) return (await import('../prisms/app')).start(ctx, puzzle);
  if (isGearworkId(puzzle)) return (await import('../gearworks/app')).start(ctx, puzzle);
  if (isClockId(puzzle)) return (await import('../clocks/app')).start(ctx, puzzle);
  if (isBandagedId(puzzle)) return (await import('../bandaged/app')).start(ctx, puzzle);
  if (isGridModId(puzzle)) return (await import('../gridmods/app')).start(ctx, puzzle);
  if (isShapeModId(puzzle)) return (await import('../shapemods/app')).start(ctx, puzzle);
  if (isRemoldId(puzzle)) return (await import('../remold/app')).start(ctx, puzzle);
  if (isCubeModId(puzzle)) return (await import('../cubemods/app')).start(ctx, puzzle);
  if (isRoundId(puzzle)) return (await import('../rounds/app')).start(ctx, puzzle);
  if (isAssortedId(puzzle)) return (await import('../assorted/app')).start(ctx, puzzle);
  return APPS[puzzle](ctx);
}
