/**
 * Catalog of the Unified 3×3×3 Gear Family (Tier 1A — 17 Puzzles).
 * Each puzzle is researched, implemented, and verified one by one before adding the next!
 */

export type Gear3FamilyId = 'core-cubic' | 'curved-mods' | 'polyhedral-mods';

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
  | 'icosahedron';

export interface Gear3Spec {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly family: Gear3FamilyId;
  readonly designer: string;
  readonly producer: string;
  readonly year: number;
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
  /** True when the external gears are hidden inside a flush exterior shell (Geary Cube, Valentine Gear Cube). */
  readonly hiddenGears: boolean;
  /** Number of visual color zones / faces (e.g. 6 for Cube, 4 for Mastermorphix, 8 for Octahedron, 12 for Rhombic Dodecahedron). */
  readonly faceCount: number;
  /** Concise specification line shown under the title. */
  readonly dimsLabel: string;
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
  { id: 'core-cubic', label: 'Core 3×3 Gear Cubes', shortLabel: 'Core 3×3' },
  { id: 'curved-mods', label: 'Curved 3×3 Gear Mods', shortLabel: 'Curved Mods' },
  { id: 'polyhedral-mods', label: 'Polyhedral 3×3 Gear Mods', shortLabel: 'Polyhedral' },
];

export const GEAR3_CATALOG: readonly Gear3Spec[] = [
  {
    id: 'gear-cube',
    name: 'Gear Cube',
    shortName: 'Gear Cube',
    family: 'core-cubic',
    designer: 'Oskar van Deventer (idea: Bram Cohen)',
    producer: "Meffert's",
    year: 2009,
    badge: '180°',
    shape: 'cube',
    allGeared: true,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 6,
    dimsLabel: '60 mm · 12 geared edges · 20:6 bevel gears',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'Originally 3D-printed as the Caution Cube (2009) and mass-produced by Meffert’s (2010). All 12 edges are exposed 6-tooth bevel gears meshing with 20-tooth corner rings over stickered C-bracket saddles: every 180° turn orbits the middle slice 90° and spins its 4 edge cogs 300° (−60° mod 360°).',
  },
  {
    id: 'gear-cube-extreme',
    name: 'Gear Cube Extreme',
    unreleased: true,
    shortName: 'Gear Extreme',
    family: 'core-cubic',
    designer: 'Oskar van Deventer (idea: Bram Cohen)',
    producer: "Meffert's",
    year: 2010,
    badge: '90°/180°',
    shape: 'cube',
    allGeared: false,
    stickeredEdgeBases: false,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 6,
    dimsLabel: '60 mm · 8 geared + 4 smooth edges · U/D 90°',
    exampleAlg: "R2 U D' R2' D R2 U' R2' U R2 U' R2'",
    summary:
      'Also known as the Anisotropic Gear Cube. Replacing the 4 equatorial E-slice geared edges with standard smooth 3×3 edges unlocks free 90° turns on U and D while R, L, F, and B remain 180°-only geared turns — exploding the state space from 41,472 to ~127 trillion states.',
  },
  {
    id: 'gear-cube-ultimate',
    name: 'Gear Cube Ultimate',
    unreleased: true,
    shortName: 'Gear Ultimate',
    family: 'core-cubic',
    designer: 'Oskar van Deventer (stickers: Tony Fisher)',
    producer: "Meffert's",
    year: 2011,
    badge: 'Base Parity',
    shape: 'cube',
    allGeared: false,
    stickeredEdgeBases: true,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 6,
    dimsLabel: '60 mm · 8 geared + 4 smooth · stickered edge bases',
    exampleAlg: "(R2 U R2' U')5",
    summary:
      'Mechanically identical to the Gear Cube Extreme (8 geared U/D edges, 4 smooth equatorial edges, 90° U/D turns, 180° side turns) with 16 additional inner stickers on the non-rotating bases of the geared edges — exposing edge-base flips and raising the puzzle to ~16.3 quadrillion states.',
  },
  {
    id: 'geary-cube',
    name: 'Geary Cube',
    shortName: 'Geary Cube',
    family: 'core-cubic',
    designer: 'Bram Cohen (3D print: George Miller)',
    producer: 'LanLan',
    year: 2011,
    badge: 'Hidden Gear',
    shape: 'geary-cube',
    unreleased: true,
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: false,
    hiddenGears: true,
    faceCount: 6,
    dimsLabel: '60 mm · hidden internal 20:6 gears · flush shell',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'Also known as the Hidden Gear Cube. Conceals the full 3×3×3 20:6 bevel-gear train underneath a sleek, flush non-cogged cubic exterior: smooth circular edge caps sit flush when solved, tilt out 60°/120° during 180° turns to reveal the hidden gears inside, and share the exact 41,472-state group of the classic Gear Cube.',
  },
  {
    id: 'valentine-gear-cube',
    name: 'Valentine Gear Cube',
    shortName: 'Valentine Gear',
    family: 'core-cubic',
    designer: 'David Pitcher (core: Oskar van Deventer)',
    producer: 'LanLan',
    year: 2015,
    badge: 'Heart Petals',
    shape: 'valentine-cube',
    unreleased: true,
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: false,
    hiddenGears: true,
    faceCount: 6,
    dimsLabel: '60 mm · hidden gears · 4 interlocking hearts/face',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'Collaboration between David Pitcher and LanLan combining the hidden-gear 3×3 core with four interlocking heart petals per face. Every 180° turn splits the hearts across the spinning edge caps and corners, revealing the concealed gear teeth mid-turn before re-forming all 24 hearts when solved.',
  },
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
    year: 2014,
    badge: '4-Color',
    shape: 'mastermorphix',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 4,
    dimsLabel: 'Pillowed tetrahedron · 4 colours · 2-colour supercube centres',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'Pillowed 4-color tetrahedral shape-mod of the 3×3 Gear Cube. Four cube corners become sharp 3-color tips while the opposite four form flat 1-color face centers, and all six cube centers sit on the tetrahedral edges with two colors each — creating a dramatic spiky shape-shifting supercube.',
  },
  {
    id: 'gear-octahedron',
    name: 'Gear Octahedron',
    shortName: 'Gear Octahedron',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2014,
    badge: '8 Faces',
    shape: 'octahedron',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 8,
    dimsLabel: 'Regular octahedron · 8 triangular faces · 6 vertex axes',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      '3×3-based regular octahedron shape-mod by LanLan. The 6 turning axes pass through the 6 four-color vertices (cube centers), the 8 triangular faces center on the cube corners, and the 12 geared edges form the octahedron’s edges — producing bold spiky distortions when scrambled.',
  },
  {
    id: 'gear-rhombic-dodecahedron',
    name: 'Gear Rhombic Dodecahedron',
    shortName: 'Gear Rhombic 12',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2015,
    badge: '12 Faces',
    shape: 'rhombic-dodecahedron',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 12,
    dimsLabel: 'Rhombic dodecahedron · 12 rhombic faces on the 12 gears',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      '12-faced rhombic dodecahedron mapped onto the 3×3 Gear Cube core so each rhombic face centers directly on one of the 12 rotating edge gears, while the 6 four-valent vertices correspond to cube centers and the 8 three-valent vertices correspond to cube corners.',
  },
  {
    id: 'gear-cuboctahedron',
    name: 'Gear Cuboctahedron',
    shortName: 'Gear Cubocta',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2015,
    badge: '14 Faces',
    shape: 'cuboctahedron',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: false,
    hiddenGears: false,
    faceCount: 14,
    dimsLabel: 'Truncated Cube / Tetrakaidecahedron · 6 octagons + 8 triangles',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'LanLan’s 14-faced Gear Tetrakaidecahedron (Truncated Cube / Cuboctahedron): all 8 cube corners are deeply truncated to expose 8 equilateral triangular facets alongside 6 octagonal face zones, transforming the cubic gear puzzle into a rich 14-color Archimedean silhouette.',
  },
  {
    id: 'gear-truncated-4-corners',
    name: 'Gear Truncated 4 Corners',
    shortName: 'Gear 4-Trunc',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2015,
    badge: '10 Faces',
    shape: 'truncated-4-corners',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 10,
    dimsLabel: 'Asymmetric tetrahedral truncation · 6 cube + 4 triangle faces',
    exampleAlg: "R2 U2 F2' R2'",
    summary:
      'Asymmetric 10-faced shape-mod of the 3×3 Gear Cube where four alternating tetrahedral corners are deeply truncated into triangular faces while the opposite four stay sharp cube corners — swapping sharp and truncated corners creates unmistakable asymmetric shape-shifting.',
  },
  {
    id: 'gear-hexagonal-prism',
    name: 'Gear Hexagonal Prism',
    shortName: 'Gear Hex Prism',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2015,
    badge: '8 Faces',
    shape: 'hexagonal-prism',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 8,
    dimsLabel: 'Hexagonal pillar · 2 hexagonal caps + 6 side faces',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'LanLan’s 8-faced Gear Hexagonal Pillar wrapping the 3×3 Gear Cube core into a regular 6-sided column. Two flat hexagonal caps sit on U and D while R and L sit on two-color vertical prism ridges, making center orientation essential.',
  },
  {
    id: 'gear-hexagonal-dipyramid',
    name: 'Gear Hexagonal Dipyramid',
    shortName: 'Gear Hex Dipyr',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2015,
    badge: '12 Faces',
    shape: 'hexagonal-dipyramid',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 12,
    dimsLabel: '12 isosceles triangular faces · double-pyramid spindle',
    exampleAlg: "R2 F2 U2' R2'",
    summary:
      'Tapered 12-faced double-pyramid shape-mod of the 3×3 Gear Cube by LanLan. Two 6-sided pyramids meet base-to-base along the equator with 6-color polar apexes on U/D, scrambling into jagged asymmetrical spiky forms.',
  },
  {
    id: 'gear-hexadecahedron',
    name: 'Gear Hexadecahedron',
    shortName: 'Gear 16-Hedron',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2016,
    badge: '16 Faces',
    shape: 'hexadecahedron',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 16,
    dimsLabel: '16 triangular faces · gyroelongated square dipyramid',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      '16-faced polyhedral gear shape-mod (gyroelongated square dipyramid / deltahedron J17) mapped onto the 3×3 Gear Cube axes, pairing 4-fold polar pyramids with an 8-triangle antiprism belt for rich multi-faceted gear intersections.',
  },
  {
    id: 'gear-icosahedron',
    name: 'Gear Icosahedron',
    shortName: 'Gear Icosahedron',
    family: 'polyhedral-mods',
    designer: 'Oskar van Deventer',
    producer: 'LanLan',
    year: 2016,
    badge: '20 Faces',
    shape: 'icosahedron',
    allGeared: true,
    stickeredEdgeBases: false,
    supercubeCentres: true,
    hiddenGears: false,
    faceCount: 20,
    dimsLabel: 'Regular icosahedron · 20 equilateral faces · 6-axis core',
    exampleAlg: "R4 U2 R4' U2'",
    summary:
      'LanLan’s 20-faced Gear Icosahedron aligned with pyritohedral symmetry onto the 3×3 Gear Cube’s 6 orthogonal turning axes (every axis passes through an icosahedral edge midpoint while all 8 cube corners center on equilateral faces).',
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
