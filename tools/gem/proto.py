"""Cut models of the ten DaYan Gems: cells, stickers and orbits, before any TypeScript.
Usage: python tools/gem/proto.py"""
import itertools, math, sys
import numpy as np
R2, R3 = math.sqrt(2), math.sqrt(3)
EPS = 1e-9

def signs(v):
    """All distinct signed permutations of v (the cube group orbit)."""
    out = {}
    for p in itertools.permutations(v):
        for s in itertools.product((1, -1), repeat=3):
            w = tuple(a * b + 0.0 for a, b in zip(p, s)); out[tuple(round(x, 9) + 0.0 for x in w)] = w
    return [np.array(w) for w in out.values()]
FACE, EDGE, CORNER = signs((1, 0, 0)), signs((1, 1, 0)), signs((1, 1, 1))
TETRA = [n for n in CORNER if n[0] * n[1] * n[2] > 0]

def planes(ns, d): return [(n, d) for n in ns]

# --- convex polyhedra as lists of (tag, polygon) ---
def box(R=20):
    P = []
    for ax in range(3):
        for s in (1, -1):
            u, v = np.eye(3)[(ax + 1) % 3], np.eye(3)[(ax + 2) % 3]; n = np.eye(3)[ax] * s
            q = [n * R + u * a * R + v * b * R for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            P.append((None, q if s > 0 else q[::-1]))
    return P

def clip(poly, n, d, tag):
    """Part of poly with n.x <= d; new face gets tag."""
    out, seg = [], []
    for t, q in poly:
        s = [float(n @ v) - d for v in q]; r = []
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]; sa, sb = s[i], s[(i + 1) % len(q)]
            if sa <= EPS: r.append(a)
            if (sa < -EPS and sb > EPS) or (sa > EPS and sb < -EPS): r.append(a + (b - a) * sa / (sa - sb))
        r = [v for i, v in enumerate(r) if np.linalg.norm(v - r[i - 1]) > 1e-8] if len(r) > 1 else r
        if len(r) >= 3 and max(abs(float(n @ v) - d) for v in r) > 1e-8: out.append((t, r))
    pts = {}
    for _, q in out:
        for v in q:
            if abs(float(n @ v) - d) < 1e-7: pts[tuple(np.round(v, 6) + 0.0)] = v
    pts = list(pts.values())
    if len(pts) >= 3:
        c = sum(pts) / len(pts); u = pts[0] - c; u /= np.linalg.norm(u); w = np.cross(n / np.linalg.norm(n), u)
        pts.sort(key=lambda v: math.atan2((v - c) @ w, (v - c) @ u)); out.append((tag, pts))
    return out

def volume(poly):
    return sum(np.dot(q[0], np.cross(q[i], q[i + 1])) for _, q in poly for i in range(1, len(q) - 1)) / 6
def area(q): return np.linalg.norm(sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1))) / 2
def side(poly, n, d):
    s = [float(n @ v) - d for _, q in poly for v in q]
    return 1 if min(s) > -1e-7 else -1 if max(s) < 1e-7 else 0

def cells(solid, cuts, local=()):
    p = box()
    for i, (n, d) in enumerate(solid): p = clip(p, n, d, i)
    out = [p]
    def split(p, n, d):
        s = side(p, n, d)
        return [p] if s else [clip(p, n, d, None), clip(p, -n, -d, None)]
    for n, d in cuts: out = [q for p in out for q in split(p, n, d)]
    for conds, n, d in local:   # a cut that exists only inside other half-spaces
        out = [q for p in out for q in (split(p, n, d) if all(side(p, m, e) == 1 for m, e in conds) else [p])]
    return out

def rot(axis, a):
    k = axis / np.linalg.norm(axis); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K

def octa(h, t): return planes(CORNER, h) + planes(FACE, t)

def model(gem, **kw):
    """-> dict(solid, turns=[(n, d)], local)"""
    t = kw.get('t'); 
    if gem == 1: return dict(solid=octa(3, 2), turns=planes(EDGE, 2))
    if gem == 2: t = t or R3; return dict(solid=octa(3, t), turns=planes(EDGE, kw.get('e', 2)) + planes(FACE, kw.get('f', 1)))
    if gem == 3: return dict(solid=octa(3, 2), turns=planes(CORNER, 2) + planes(FACE, 1.5))
    if gem == 4: return dict(solid=octa(3, 2), turns=planes(CORNER, 2) + planes(CORNER, 0))
    if gem == 5: t = t or R3; return dict(solid=octa(3, t), turns=planes(TETRA, t) + planes(TETRA, kw.get('c', 3 - 2 * t)))
    if gem == 6:
        # 3x3x3-like layers at r (90 deg) and shallow wheels at p (45 deg), both through the pentagon centres
        # P0 = (p, p, r); r = p tan 22.5 puts P0 on a mirror of the wheel's 8-fold symmetry.
        # T: z part of the pentagon normal (1, 1, T); q: angle (deg) of the wheel's copy of its neighbour's cut.
        p, r = 1.0, R2 - 1; h = kw.get('h', 1.3233); T = kw.get('T', R2 - 1); q = math.radians(kw.get('q', 45))
        solid = planes(FACE, h) + planes(signs((1, 1, T)), 2 * p + T * r); local = []
        for f in FACE:
            side_axes = [m for m in FACE if abs(m @ f) < .5]
            for m in side_axes: local.append(([(f, p)], rot(f, math.pi / 4) @ m, r))
            for m in side_axes:
                for o in side_axes:
                    if abs(m @ o) > .5: continue
                    # only the half of the wheel nearer m: past P0 = p f + p m + r o
                    n = m * math.cos(q) + o * math.sin(q); local.append(([(f, p)] + ([(o, r), (m - o, 0)] if q != math.pi / 4 else []), n, p * math.cos(q) + r * math.sin(q)))
        return dict(solid=solid, turns=planes(FACE, r) + planes(FACE, p), local=local)
    if gem == 7: t = t or (4 + R3) / (2 + R3); return dict(solid=planes(EDGE, 2) + planes(FACE, t), turns=planes(EDGE, kw.get('e', t)) + planes(FACE, kw.get('d', 2 - t / 2)))
    if gem == 8: return dict(solid=planes(TETRA, 3) + planes([-n for n in TETRA], 5), turns=planes(TETRA, 1) + planes(TETRA, -3))
    if gem == 9: return dict(solid=octa(3, t or 2), turns=planes(EDGE, kw.get('g', 1 / 3)))
    if gem == 10: return dict(solid=octa(3, 2), turns=planes(EDGE, 2) + planes(FACE, 1))

GROUP = [m for m in (np.array([[s[i] if p[i] == j else 0 for j in range(3)] for i in range(3)], float)
         for p in itertools.permutations(range(3)) for s in itertools.product((1, -1), repeat=3)) if np.linalg.det(m) > 0]
TGROUP = [m for m in GROUP if all(any(np.allclose(m @ a, b) for b in TETRA) for a in TETRA)]

def summary(g, **kw):
    m = model(g, **kw); cs = cells(m['solid'], m['turns'], m.get('local', ()))
    vol = sum(volume(c) for c in cs); ext = [c for c in cs if any(t is not None for t, _ in c)]
    G = TGROUP if g in (5, 8) else GROUP
    def centre(c): vs = np.array([v for _, q in c for v in q]); return vs.mean(0)
    key = lambda x: tuple(np.round(x, 4) + 0.0)
    orb = {}
    for c in ext: orb.setdefault(min(key(M @ centre(c)) for M in G), []).append(c)
    per = {}
    for c in ext:
        for t, q in c:
            if t is not None: per[t] = per.get(t, 0) + 1
    small = min(area(q) for c in ext for t, q in c if t is not None)
    print(f"Gem {g} {kw}: {len(cs)} cells, {len(ext)} outside pieces, {sum(per.values())} stickers, per face {sorted(set(per.values()))}, smallest sticker {small:.4f}, volume {vol:.3f}")
    for k, v in sorted(orb.items(), key=lambda x: (len(x[1]), -sum(1 for t, _ in x[1][0] if t is not None))):
        print('   ', len(v), 'pieces with', sum(1 for t, _ in v[0] if t is not None), 'stickers, areas', [round(area(q), 3) for t, q in v[0] if t is not None])
if __name__ == '__main__':
    for g in range(1, 11): summary(g)
