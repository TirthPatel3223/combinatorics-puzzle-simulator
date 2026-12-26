"""As fitray.py, for bodies that are the union of convex parts, bounded by planes and round walls: python tools/assorted/fitparts.py <solid> [name=value]
A part = (normals, distances, wall axis or None, wall radius, colours of its faces, the wall's last)."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, itertools
from scipy.spatial.transform import Rotation as Rot
import fitray
from fitray import unit, octa, octa_colors, Y, G, R_, BL, W, OR
AX = [(np.array(v, float), c) for v, c in (((0, 1, 0), 0), ((0, -1, 0), 1), ((0, 0, 1), 2), ((0, 0, -1), 3), ((1, 0, 0), 4), ((-1, 0, 0), 5))]; STD = [W, Y, G, BL, R_, OR]
wheels = lambda p: [(np.array([a]), np.array([p['H']]), a, p['R'], [c, c]) for a, c in AX]

def wisdom(p):
    """A cube with six wheels, cut like a 3x3x3; a wheel also halfway between."""
    c = p['c']; cuts = [('plane', a, c, None) for a, _ in AX]
    for a, _ in AX:
        u, w = [np.roll(abs(a), k) for k in (1, 2)]; cuts += [('plane', unit(s * u + t * w), c, (a, p['R'])) for s in (1, -1) for t in (1, -1)]
    return [(np.array([a for a, _ in AX]), np.full(6, p['cube']), None, 0, [c for _, c in AX])] + wheels(p), None, cuts
def thirty(p):
    N, D, C = octa(p); f = [STD.index(c) for c in octa_colors(*[STD[i] for i in (0, 2, 4, 1, 3, 5)])]; return [(N, D, None, 0, f)] + wheels(p), None, [(*c, None) for c in C]
S2 = {'wisdom': (wisdom, dict(cube=1., c=.435, R=1.03, H=1.39, edge=.05, border=.035), 'dayan-wheels-of-wisdom'),
      'thirty': (thirty, dict(b=.4142, far=.888, pent=.481, pslope=1.06, wheel=.757, wslope=.58, R=.72, H=1.15, edge=.035, border=.024), 'dayan-30-axis-wheels-of-wisdom')}

def flat(parts):
    n = 0
    for N, D, a, r, col in parts: yield n, N, D, a, r; n += len(col)
def lands(cam, xy, w, h, parts, _=None):
    R = Rot.from_rotvec(cam[:3]).as_matrix(); f = np.exp(cam[6]) * w; o = R.T @ [0, 0, np.exp(cam[5])]; v = np.c_[(xy[:, 0] - w / 2) / f - cam[3], -(xy[:, 1] - h / 2) / f - cam[4], -np.ones(len(xy))] @ R
    best = np.full(len(xy), np.inf); face = np.zeros(len(xy), int); thick = np.zeros(len(xy))
    for n0, N, D, a, r in flat(parts):
        k = v @ N.T; b = D - N @ o; t = b / np.where(abs(k) < 1e-9, 1e-9, k); go = np.where(k < 0, t, -np.inf); i = go.argmax(1); t0 = go.max(1); t1 = np.where(k > 0, t, np.inf).min(1)
        if a is not None:
            e = v - (v @ a)[:, None] * a; g = o - (o @ a) * a; A = (e * e).sum(1); Bq = e @ g; disc = Bq * Bq - A * (g @ g - r * r); s = np.sqrt(np.maximum(disc, 0)); lo = np.where(disc > 0, (-Bq - s) / A, np.inf); hi = np.where(disc > 0, (-Bq + s) / A, -np.inf)
            i = np.where(lo > t0, len(N), i); t0 = np.maximum(t0, lo); t1 = np.minimum(t1, hi)
            # a wheel ends at the centre
            k2 = -(v @ a); b2 = o @ a; t2 = b2 / np.where(abs(k2) < 1e-9, 1e-9, k2); t1 = np.where(k2 > 0, np.minimum(t1, t2), t1); t0 = np.where(k2 < 0, np.maximum(t0, t2), t0)
        ok = (t0 < t1) & (t0 < best); best = np.where(ok, t0, best); face = np.where(ok, n0 + i, face); thick = np.where(ok, t1 - t0, thick)
    hit = np.isfinite(best); return hit, o + v * np.where(hit, best, 0)[:, None], face, thick

def clear(q, i, parts, _, C):
    n = np.zeros_like(q); own = np.zeros(len(q), int); F = list(flat(parts))
    for j, (n0, N, D, a, r) in enumerate(F):
        for k in range(len(N)): n[i == n0 + k] = N[k]
        own[(i >= n0)] = j
        if a is not None: g = i == n0 + len(N); e = q[g] - (q[g] @ a)[:, None] * a; n[g] = e / np.linalg.norm(e, axis=1)[:, None]
    slant = lambda g, m: abs(g) / np.sqrt(np.maximum(1e-2, 1 - (m * n).sum(1) ** 2)); edge = np.full(len(q), 9.); cut = np.full(len(q), 9.)
    for j, (n0, N, D, a, r) in enumerate(F):
        g = q @ N.T - D; e = None
        if a is not None:
            e = q - (q @ a)[:, None] * a; rho = np.linalg.norm(e, axis=1); m = e / np.maximum(rho, 1e-9)[:, None]
        mine = own == j
        for k in range(len(N)): edge = np.where(mine & (i != n0 + k), np.minimum(edge, slant(g[:, k], N[k])), edge)
        if a is not None: edge = np.where(mine & (i != n0 + len(N)), np.minimum(edge, slant(rho - r, m)), edge); g = np.c_[g, rho - r, -(q @ a)]
        edge = np.where(mine, edge, np.minimum(edge, np.maximum(g.max(1), 0)))
    r = np.linalg.norm(q, axis=1)
    for kind, a, x, where in C:
        if kind == 'plane': g = q @ a - x; d = slant(g, a[None])
        else: up = q @ a; out = q - up[:, None] * a; rho = np.linalg.norm(out, axis=1); l = np.hypot(1, x[1]); g = (up - 1.1 * np.cos(x[0]) - x[1] * (rho - 1.1 * np.sin(x[0]))) / l; d = slant(g, (a - x[1] * out / np.maximum(rho, 1e-9)[:, None]) / l)
        if where: b, R = where; d = np.where((q @ b > .4) & (np.linalg.norm(q - (q @ b)[:, None] * b, axis=1) < R + 1e-6), d, 9)
        cut = np.minimum(cut, d)
    return edge, cut

def corners(parts, _=None):
    out = []
    for n0, N, D, a, r in flat(parts):
        if a is None: out.append(fitray0(N, D))
        else: u, w = [np.roll(abs(a), k) for k in (1, 2)]; t = np.linspace(0, 2 * np.pi, 40, False)[:, None]; out += [h * a + r * (np.cos(t) * u + np.sin(t) * w) for h in (0, D[0])]
    return np.vstack(out)
fitray0 = fitray.corners if fitray.corners.__module__ == 'fitray' else None
fitray.lands, fitray.clear, fitray.corners = lands, clear, corners
for k, (make, p, name) in S2.items(): fitray.SOLIDS[k] = (make, p, name); fitray.COLORS[k] = [[STD[c] for part in make(p)[0] for c in part[4]]]
if __name__ == '__main__': fitray.main()
