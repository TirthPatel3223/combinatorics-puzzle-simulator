/** Ghosts and mirrors (ghosts.ts) as the library lists them. */
export const GHOSTS = [
  { id: 'manish-megaminx-mirror', title: 'Manish Megaminx Mirror', subtitle: 'Manqube · Curvy Megaminx with its middle shifted, one colour, solved by shape', badge: 'Mirror' },
  { id: 'manish-kilohexaminx-mirror', title: 'Manish Kilohexaminx Mirror', subtitle: 'Manqube · Kilominx tilted in a cube, its middle shifted · 20 pieces, one colour, solved by shape', badge: 'Mirror' },
  { id: 'manish-hexaminx-ghost', title: 'Manish Hexaminx Ghost', subtitle: 'Manqube · Curvy Megaminx tilted inside a cube · one colour, solved by shape', badge: 'Ghost' },
  { id: 'manish-curvy-copter-mirror', title: 'Manish Curvy Copter Mirror', subtitle: 'Manqube · Curvy Copter with its middle shifted · jumbles, one colour, solved by shape', badge: 'Mirror' },
  { id: 'manish-curvy-copter-ghost', title: 'Manish Curvy Copter Ghost', subtitle: 'Manqube · Curvy Copter cut to a cube with two edges askew · jumbles, one colour, solved by shape', badge: 'Ghost' },
  { id: 'manish-rhomdo-ghost-skewb', title: 'Manish Rhomdo Ghost Skewb', subtitle: 'Manqube · Skewb in a trapezo-rhombic dodecahedron · one colour, solved by shape', badge: 'Ghost' },
  { id: 'ji-ghost-fto', title: 'Ji Ghost FTO Dodecahedron', subtitle: 'Ji · Master Skewb tilted inside a dodecahedron · one colour, solved by shape', badge: 'Ghost' },
] as const;
export type GhostId = (typeof GHOSTS)[number]['id'];
