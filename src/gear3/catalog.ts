/**
 * Catalog of the Unified 3×3×3 Gear Family (Tier 1A — 17 Puzzles).
 * Each puzzle is researched, implemented, and verified one by one before adding the next!
 */

export type Gear3FamilyId = 'curved-mods' | 'lanlan';

export type Gear3ShapeId =
  | 'cube'
  | 'geary-cube'
  | 'valentine-cube'
  | 'ball'
  | 'barrel'
  | 'egg'
  | 'mastermorphix'
  | 'octahedron'
  | 'rhombic-dodecahedron'
  | 'cuboctahedron'
  | 'truncated-4-corners'
  | 'hexagonal-prism'
  | 'hexagonal-dipyramid'
  | 'hexadecahedron'
  | 'tetra-pyramid'
  | 'icosahedron';

export interface Gear3Spec {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly family: Gear3FamilyId;
  readonly designer: string;
  readonly producer: string;
  /** Year of release; left out where no source gives one. */
  readonly year?: number;
  readonly badge: string;
  /** Physical outer shape-mod envelope & styling. */
  readonly shape: Gear3ShapeId;
  /**
   * True when all 12 edges are geared (180° turns only on all 6 faces).
   * False for Gear Cube Extreme / Ultimate: 8 geared U/D edges + 4 smooth E-slice edges (U/D turn 90°, sides 180°).
   */
  readonly allGeared: boolean;
  /** True when the non-rotating inner bases of geared edges carry colored stickers (Gear Cube Ultimate). */
  readonly stickeredEdgeBases: boolean;
  /** True when face-centre orientations are visually distinguishable (supercube: Valentine, Mastermorphix, Egg, etc.). */
  readonly supercubeCentres: boolean;
  /**
   * Pieces that all look the same and may stand anywhere in a solved puzzle: the golden corners of the Tetrakaidecahedron,
   * or the tan centres of the Hexadecahedron (whose edge bases are tan as well).
   */
  readonly lookAlike?: 'corners' | 'centres';
  /** True when a centre looks the same after a half turn, so that only quarter turns of it show (with `supercubeCentres`). */
  readonly halfTurnCentres?: true;
  /** True when every gear lies whole on one flat face: neither its spin nor a flip of its edge base can be seen. */
  readonly flatGears?: true;
  /** True when the external gears are hidden inside a flush exterior shell (Geary Cube, Valentine Gear Cube). */
  readonly hiddenGears: boolean;
  /** Number of visual color zones / faces (e.g. 6 for Cube, 4 for Mastermorphix, 8 for Octahedron, 12 for Rhombic Dodecahedron). */
  readonly faceCount: number;
  /** Concise specification line shown under the title. */
  readonly dimsLabel: string;
  /** Distance of the floating face letters from the centre (1.24 if left out). */
  readonly labelRadius?: number;
  /** Example algorithm shown as placeholder in the algorithm box. */
  readonly exampleAlg: string;
  /** Concise mechanism & design notes for the panel footer. */
  readonly summary: string;
  /**
   * True while the puzzle is still being polished: its code ships, but it is left out of the
   * production site (`npm run build`). `npm run dev` and the tests still see it.
   */
  readonly unreleased?: true;
}

export interface Gear3FamilyMeta {
  readonly id: Gear3FamilyId;
  readonly label: string;
  readonly shortLabel: string;
}

export const GEAR3_FAMILIES: readonly Gear3FamilyMeta[] = [
  { id: 'curved-mods', label: 'Curved 3×3 Gear Mods', shortLabel: 'Curved Mods' },
  { id: 'lanlan', label: 'LanLan Gear Shapes', shortLabel: 'LanLan' },
];

export const GEAR3_CATALOG: readonly Gear3Spec[] = [
  {
    id: 'gear-ball',
    name: 'Gear Ball',
    shortName: 'Gear Ball',
    family: 'curved-mods',
    designer: 'Oskar van Deventer',
    producer: "Meffert's",
    year: 2012,
    badge: 'Sphere',
    shape: 'ball',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 6,
    dimsLabel: '80 mm sphere · 78 tiles (13 per face) · 12 geared edges',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "Oskar van Deventer's 2012 Meffert's Gear Ball: the Gear Cube mechanism inside an 80 mm sphere. Each face shows a domed centre, four Π-shaped edge-base tiles, four three-tooth cog crowns and four corner crosses, so the edge bases are stickered and the group has 165,888 states (4× the Gear Cube).",
  },
  {
    id: 'gear-barrel',
    name: 'Gear Barrel',
    shortName: 'Gear Barrel',
    family: 'curved-mods',
    designer: 'Oskar van Deventer',
    producer: "Meffert's / QiYi / LanLan",
    year: 2014,
    badge: 'Cylinder',
    shape: 'barrel',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 6,
    dimsLabel: '60 mm cylinder · flat U/D caps · curved side gears',
    exampleAlg: "R2 U2 F2' R2'",
    summary:
      'Also known as the QiYi Gear Cylinder. Wraps the 3×3 Gear Cube core in a vertical cylindrical column with flat top/bottom caps and four curved lateral color bands; turning side faces carries flat U/D centres onto the curved walls for unmistakable cylindrical shape-shifting.',
  },
  {
    id: 'gear-egg',
    name: 'Gear Egg',
    shortName: 'Gear Egg',
    family: 'curved-mods',
    designer: 'Oskar van Deventer',
    producer: "Meffert's / LanLan",
    year: 2014,
    badge: 'Shape-Shift',
    shape: 'egg',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 1,
    dimsLabel: 'Asymmetric ovoid · monochrome glossy red · shape-only solve',
    exampleAlg: "R2 F2 U2' R2'",
    summary:
      'Asymmetric egg-shaped shape-mod of the 3×3 Gear Cube. Built in classic stickerless crimson-red tiles over a black gear core, it distorts dramatically into lopsided forms when scrambled — every piece’s unique ovoid curvature determines its exact layer and orientation.',
  },
  {
    id: 'gear-mastermorphix',
    name: 'Gear Mastermorphix',
    shortName: 'Gear Morphix',
    family: 'curved-mods',
    designer: 'Oskar van Deventer',
    producer: "Meffert's / LanLan",
    year: 2012,
    badge: '4-Color',
    shape: 'mastermorphix',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 4,
    dimsLabel: 'Pillowed tetrahedron · 82.5 mm high · 64 stickers in 4 colours',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "Oskar van Deventer's Gear Cube mechanism inside a pillowed tetrahedron, made by Meffert's in 2012. Four cube corners are the big rounded tips, the other four are the nine-tooth plates in the middle of the faces; the six cube centres sit across the edges with two colours each, and every gear lies whole on one face. The centres and the edge bases show how they stand, so there are 1,327,104 states.",
  },
  {
    id: 'lanlan-gear-octahedron',
    name: 'LanLan Gear Octahedron',
    shortName: 'Gear Octahedron',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '8-Color',
    shape: 'octahedron',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 8,
    dimsLabel: 'Octahedron · eight colours · 104 stickers',
    labelRadius: 2.03,
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a regular octahedron. The six tips are cube centres with four colours each, the cube corners are the toothed triangles in the middle of the faces, and every gear is folded over an edge, so a gear that is not upright sticks out.",
  },
  {
    id: 'lanlan-gear-rhombic-dodecahedron',
    name: 'LanLan Gear Rhombic Dodecahedron',
    shortName: 'Gear Rhombic',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '12-Color',
    shape: 'rhombic-dodecahedron',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: true,
    flatGears: true,
    hiddenGears: false,
    faceCount: 12,
    dimsLabel: 'Rhombic dodecahedron · 42 mm edges · twelve colours',
    labelRadius: 1.69,
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a rhombic dodecahedron. Each of the twelve faces has one whole gear and its edge base in the middle; the cube centres are the six four-coloured tips and the cube corners the eight three-coloured ones.",
  },
  {
    id: 'lanlan-gear-hexadecahedron',
    name: 'LanLan Gear Hexadecahedron',
    shortName: 'Gear Hexadeca',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '8 + tan',
    shape: 'hexadecahedron',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    lookAlike: 'centres',
    hiddenGears: false,
    faceCount: 14,
    dimsLabel: 'Truncated octahedron · eight coloured hexagons and six tan squares',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "Sold as a hexadecahedron, but the body is a truncated octahedron with fourteen faces: eight coloured hexagons on the cube corners and six tan squares on the cube centres. The tan squares all look alike, so a centre never shows how it stands.",
  },
  {
    id: 'lanlan-gear-tetrakaidecahedron',
    name: 'LanLan Gear Tetrakaidecahedron',
    shortName: 'Gear Tetrakai',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '6 + gold',
    shape: 'cuboctahedron',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    lookAlike: 'corners',
    hiddenGears: false,
    faceCount: 14,
    dimsLabel: 'Cuboctahedron · 40 mm edges · six coloured squares and eight gold triangles',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a cuboctahedron: six coloured squares on the cube centres and eight golden triangles on the cube corners. The eight corners look alike, and so do the four ways a centre can stand.",
  },
  {
    id: 'lanlan-gear-hexagonal-prism',
    name: 'LanLan Gear Hexagonal Prism',
    shortName: 'Gear Hex Prism',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '8-Color',
    shape: 'hexagonal-prism',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 8,
    dimsLabel: 'Hexagonal prism · 37 mm edges, 74 mm high · eight colours',
    labelRadius: 1.69,
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a hexagonal prism that stands on a corner of the cube. Two cube corners are the plates in the middle of the white and yellow ends; the six sides follow the cube edges around them.",
  },
  {
    id: 'lanlan-gear-hexagonal-dipyramid',
    name: 'LanLan Gear 3x3 Hexagonal Dipyramid',
    shortName: 'Gear Dipyramid',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '12-Color',
    shape: 'hexagonal-dipyramid',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 12,
    dimsLabel: 'Hexagonal dipyramid · twelve faces in twelve colours',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a hexagonal dipyramid. The two points are opposite corners of the cube, and its twelve faces lie alternately over a cube corner and over a cube centre.",
  },
  {
    id: 'lanlan-gear-tetra-pyramid',
    name: 'LanLan Gear Tetra Pyramid',
    shortName: 'Gear Tetra',
    family: 'lanlan',
    designer: 'LanLan',
    producer: 'LanLan',
    badge: '10-Color',
    shape: 'tetra-pyramid',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: true,
    halfTurnCentres: true,
    hiddenGears: false,
    faceCount: 10,
    dimsLabel: 'Domed tetrahedron with six curved edge faces · 65 mm · ten colours',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      "The Gear Cube mechanism in a tetrahedron whose six edges are cut to wide curved strips. Four cube corners are the tips with three strip colours, the other four are the plates in the middle of the big faces, and every cube centre lies on its own strip.",
  },
];

export function getGear3Spec(id: string | null | undefined): Gear3Spec {
  if (id) {
    const found = GEAR3_CATALOG.find((s) => s.id === id);
    if (found) return found;
  }
  return GEAR3_CATALOG[0];
}

/** The puzzles offered on a site: everything, except `unreleased` ones when `production` is true. */
export function gear3CatalogFor(production: boolean): readonly Gear3Spec[] {
  return GEAR3_CATALOG.filter((s) => !(production && s.unreleased));
}

/** The catalog the public site uses (production build hides unreleased puzzles). */
export const GEAR3_RELEASED_CATALOG: readonly Gear3Spec[] = gear3CatalogFor(import.meta.env.PROD);

/** Like `getGear3Spec`, but an id outside `catalog` (e.g. a hidden puzzle's URL) falls back to the first entry. */
export function getReleasedGear3Spec(
  id: string | null | undefined,
  catalog: readonly Gear3Spec[] = GEAR3_RELEASED_CATALOG,
): Gear3Spec {
  if (id) {
    const found = catalog.find((s) => s.id === id);
    if (found) return found;
  }
  return catalog[0];
}
