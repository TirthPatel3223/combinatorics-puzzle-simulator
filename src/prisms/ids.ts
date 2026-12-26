/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface PrismEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'face' | 'corner';
  readonly subGroup: string;
  readonly badge: string;
}

export const PRISMS = [
  { id: 'shengshou-2-layer-pentahedron', title: 'ShengShou 2-Layer Pentahedron', subtitle: 'Pillowed triangular prism, two layers · ends by 120°, sides by 180°', category: 'face', subGroup: 'Triangular Prisms', badge: '2 layers' },
  { id: 'shengshou-3-layer-pentahedron', title: 'ShengShou 3-Layer Pentahedron', subtitle: 'Pillowed triangular prism, three layers · ends by 120°, sides by 180°', category: 'face', subGroup: 'Triangular Prisms', badge: '3 layers' },
  { id: 'shengshou-4-layer-pentahedron', title: 'ShengShou 4-Layer Pentahedron', subtitle: 'Pillowed triangular prism, four layers · two layers on every side', category: 'face', subGroup: 'Triangular Prisms', badge: '4 layers' },
  { id: 'mf8-pentahedron', title: 'mf8 Pentahedron', subtitle: 'Daqing Bao · domed triangular prism, three layers, curved side cuts', category: 'face', subGroup: 'Triangular Prisms', badge: '3 layers' },
  { id: 'mf8-5-layer-pentahedron', title: 'mf8 5-Layer Pentahedron', subtitle: 'Daqing Bao · domed triangular prism, five layers, curved side cuts', category: 'face', subGroup: 'Triangular Prisms', badge: '5 layers' },
  { id: 'j2-triangular-prism', title: 'ZePuzzles J2 Triangular Prism', subtitle: 'A flat triangular prism two layers deep · halves by 120°, sides by 180°', category: 'face', subGroup: 'Triangular Prisms', badge: '2 layers' },
  { id: 'jumble-prism-1', title: 'mf8 & Oskar Jumble Prism I', subtitle: 'Oskar van Deventer and Bram Cohen · six corners that turn only by jumbling', category: 'corner', subGroup: 'Triangular Prisms', badge: 'Jumbling' },
  { id: 'jumble-prism-2', title: 'mf8 & Oskar Jumble Prism II', subtitle: 'The Jumble Prism in white, green and orange', category: 'corner', subGroup: 'Triangular Prisms', badge: 'Jumbling' },
  { id: 'shengshou-4-layer-pyramid-tower', title: 'ShengShou 4-Layer Pyramid Tower', subtitle: 'Domed tetrahedron whose faces turn, four pieces an edge', category: 'face', subGroup: 'Tetrahedra', badge: '4 layers' },
  { id: 'shengshou-5-layer-pyramid-tower', title: 'ShengShou 5-Layer Pyramid Tower', subtitle: 'Domed tetrahedron whose faces turn, five pieces an edge', category: 'face', subGroup: 'Tetrahedra', badge: '5 layers' },
  { id: 'shengshou-6-layer-pyramid-tower', title: 'ShengShou 6-Layer Pyramid Tower', subtitle: 'Domed tetrahedron whose faces turn, six pieces an edge', category: 'face', subGroup: 'Tetrahedra', badge: '6 layers' },
  { id: 'shengshou-7-layer-pyramid-tower', title: 'ShengShou 7-Layer Pyramid Tower', subtitle: 'Domed tetrahedron whose faces turn, seven pieces an edge', category: 'face', subGroup: 'Tetrahedra', badge: '7 layers' },
  { id: 'rhomdo-plus', title: 'mf8 Rhomdo Plus', subtitle: 'Eric Vergo · trapezo-rhombic dodecahedron, twelve faces that jumble', category: 'face', subGroup: 'Jumbling Dodecahedra', badge: 'Jumbling' },
] as const satisfies readonly PrismEntry[];

export type PrismId = (typeof PRISMS)[number]['id'];

export const isPrismId = (id: string | null): id is PrismId => PRISMS.some((p) => p.id === id);
