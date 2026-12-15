import { type MixupState } from './state';

/** Share of same-block son-piece pairs (36 per home block) that still move rigidly together (equal pose). */
export function fusedPairFraction(st: MixupState): number {
  const byBlock = new Map<string, number[]>();
  st.pieces.forEach((p, i) => {
    if (p.kind !== 'son') return;
    const f = p.label.split('-')[1];
    byBlock.set(f, [...(byBlock.get(f) ?? []), i]);
  });
  let fused = 0;
  let total = 0;
  for (const idx of byBlock.values()) {
    for (let a = 0; a < idx.length; a++) {
      for (let b = a + 1; b < idx.length; b++) {
        total++;
        if (st.getOrientationIndex(idx[a]) === st.getOrientationIndex(idx[b])) fused++;
      }
    }
  }
  return fused / total;
}

/** Number of pieces (of 74) not at the identity pose. */
export function movedCount(st: MixupState): number {
  let n = 0;
  for (let i = 0; i < st.pieces.length; i++) if (st.getOrientationIndex(i) !== 0) n++;
  return n;
}

/** True when every piece sits in a cubic orientation (matrix entries in {0, +-1}). */
export function isCubic(st: MixupState): boolean {
  for (let i = 0; i < st.pieces.length; i++) {
    const m = st.getPieceMatrix(i);
    for (const x of m) if (Math.abs(x) > 1e-6 && Math.abs(Math.abs(x) - 1) > 1e-6) return false;
  }
  return true;
}

/** Home face (by centroid) of every son piece: how many distinct home faces sit in each current face. */
export function faceMixing(st: MixupState): number {
  const faces: Record<string, Set<string>> = {};
  for (let i = 0; i < st.pieces.length; i++) {
    if (st.pieces[i].kind !== 'son') continue;
    const c = st.worldCentroid(i);
    const ax = [0, 1, 2].reduce((a, b) => (Math.abs(c[b]) > Math.abs(c[a]) ? b : a), 0);
    const face = (c[ax] >= 0 ? ['R', 'U', 'F'] : ['L', 'D', 'B'])[ax];
    (faces[face] ??= new Set()).add(st.pieces[i].label.split('-')[1]);
  }
  const sizes = Object.values(faces).map((s) => s.size);
  return sizes.reduce((a, b) => a + b, 0) / Math.max(1, sizes.length);
}
