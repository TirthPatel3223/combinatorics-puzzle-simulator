"""Cut models of the flat-faced tetrahedra, before any TypeScript. Frame of src/pyraminx: inscribed sphere 1, U up.
Usage: python tools/tetra/flat.py <puzzle> [k=v ...]"""
import math, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cells as C
S2, S6 = math.sqrt(2), math.sqrt(6)
V = {'U': np.array([0, 1, 0.]), 'L': np.array([-S6 / 3, -1 / 3, S2 / 3]), 'R': np.array([S6 / 3, -1 / 3, S2 / 3]), 'B': np.array([0, -1 / 3, -2 * S2 / 3])}
VN = list('ULRB'); TETRA = [(-V[k], 1.) for k in VN]     # faces D R L F
DEF = dict(lee=dict(top=30., low=90., h=0.), trefoil=dict(cap=1 / 3), volcano=dict(i=.5, eb=.08))
STEP = dict(top=3., low=3.)     # first step of the fit, where .04 is wrong
def model(pid, **kw):
    p = {**DEF[pid], **kw}
    if p.pop('plain', 0) and pid != 'volcano': return dict(solid=model(pid, **kw | dict(plain=0))['solid'], turns=[])
    if pid == 'lee':   # a Skewb turned part way: the plane under U stays whole, each side has its own three planes
        c = np.array([0, p['h'], 0.]); U = V['U']; d = float(U @ c)
        side = lambda f, s: [([(s * U, s * d)], C.rot(U, math.radians(f)) @ V[k], float(C.rot(U, math.radians(f)) @ V[k] @ c)) for k in 'LRB']
        return dict(solid=TETRA, turns=[(U, d)], local=side(p['top'], 1) + side(p['low'], -1))
    if pid == 'trefoil':   # the three middle planes of a Pyramorphix, and eight corner caps 1/3 from the centre; kites stay whole
        e = p['cap']; X = [(V['U'] + V[k]) / np.linalg.norm(V['U'] + V[k]) for k in 'LRB']; N = [s * V[k] for k in VN for s in (1, -1)]
        return dict(solid=TETRA, turns=[(x, 0.) for x in X] + [(n, e) for n in N], whole=[[(x * np.sign(x @ V[k]), 0.) for x in X] + [(-V[j], -e) for j in VN if j != k] for k in VN])
    if pid == 'volcano':
        # four Pyraminxes, each pushed out through one face: its own face at 1, the other three at i. Cuts at -i, 1/3 and
        # 2/3 + i, so that the grooves on a plate meet in points; i = 1/3 would be the plain six-layer Royal Pyraminx.
        i = p['i']; return dict(solid=TETRA, turns=[(V[k], c) for k in VN for c in (-i, 1 / 3, 2 / 3 + i)], union=[[(-V[k], 1. if k == j else i) for k in VN] for j in VN])
def parts(m):
    """Cells; the ones inside a region of m['whole'] (n.x >= d for all) are left uncut there."""
    if 'union' in m:   # cells of the big solid that lie in one of the bodies; plates beyond the inner planes are cut to it
        return [c for c in C.cells(m['solid'], m['turns']) if any(all(C.side(c, n, d) == -1 for n, d in u) for u in m['union'])]
    cs = C.cells(m['solid'], m['turns'], m.get('local', ()))
    for w in m.get('whole', ()):
        cs = [c for c in cs if not all(C.side(c, n, d) == 1 for n, d in w)]; q = C.box()
        for i, (n, d) in enumerate(m['solid']): q = C.clip(q, n, d, i)
        for n, d in w: q = C.clip(q, -n, -d, None)
        cs.append(q)
    return cs
def group(n, d):
    """Rotations that carry the solid onto itself."""
    out = []; n = np.asarray(n); base = np.array([n[0], n[1], np.cross(n[0], n[1])]).T
    for i in range(len(n)):
        for j in range(len(n)):
            if i == j or abs(n[i] @ n[j] - n[0] @ n[1]) > 1e-6: continue
            M = np.array([n[i], n[j], np.cross(n[i], n[j])]).T @ np.linalg.inv(base)
            if all(any(np.allclose(M @ a, b, atol=1e-5) and abs(x - y) < 1e-6 for b, y in zip(n, d)) for a, x in zip(n, d)): out.append(M)
    return out
def summary(pid, **kw):
    m = model(pid, **kw); cs = parts(m); ext = [c for c in cs if any(t is not None for t, _ in c)]
    print(pid, kw, len(cs), 'cells', len(ext), 'outside'); per = {}
    for c in ext:
        for t, q in c:
            if t is not None: per.setdefault(t, []).append(round(float(C.area(q)), 3))
    for t in sorted(per): print('  face', 'DRLF'[t] if t < 4 else t, len(per[t]), sorted(per[t]))
if __name__ == '__main__': summary(sys.argv[1], **{a.split('=')[0]: float(a.split('=')[1]) for a in sys.argv[2:]})
