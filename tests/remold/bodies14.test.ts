import { checkBodies } from './bodies';

checkBodies(['manqube-icosahedron-skewb', 'manqube-curvy-octahedron-megaminx', 'manqube-rhombic-kilominx', 'lee-pyramid-pentahedron-tower-fisher']);
import { checkBodies } from './bodies';

checkBodies(['manish-kilohexaminx-mirror', 'manish-rhomdo-ghost-skewb', 'ji-ghost-fto']);
// Two hundred thousand triangles and more in their bodies: every fifth piece.
checkBodies(['manish-megaminx-mirror'], 5);
