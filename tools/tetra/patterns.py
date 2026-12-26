"""Groove patterns on the flat faces of the Pyraminx family, as in src/tetra/pyra.ts, for curved.py: the camera and the
proportions of a pattern are fitted together. Spots on a face: x to the right, v up from its middle; corners at 2.83."""
import math, numpy as np
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
H, I = 2 * s2, s2
def third(p, t): a = -2 * math.pi * t / 3; c, s = math.cos(a), math.sin(a); p = np.asarray(p, float); return np.stack([p[..., 0] * c - p[..., 1] * s, p[..., 0] * s + p[..., 1] * c], -1)
def right(t): return np.array([s6 * t, H - (H + I) * t])
def arc(a, b, bulge, n=24):
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n + 1)
    if abs(bulge) < 1e-5: return a + (b - a) * t[:, None]
    d = b - a; c = np.hypot(*d); q = math.atan(2 * bulge); r = c / (2 * math.sin(2 * q)); h = r * math.cos(2 * q); m = (a + b) / 2 + np.array([d[1], -d[0]]) / c * h; f = math.atan2(*(a - m)[::-1]); w = f - 4 * q * t
    return m + abs(r) * np.stack([np.cos(w), np.sin(w)], 1)
O, HALF = np.zeros(2), right(.5)
circle = lambda r: np.stack([r * np.cos(np.linspace(0, 2 * np.pi, 61)), r * np.sin(np.linspace(0, 2 * np.pi, 61))], 1)
def level(d, n): """Where the plane n.x = d crosses the front face."""; f = -V[3]; e = np.array([1., 0, 0]); u = V[0] - f * (V[0] @ f); u /= np.linalg.norm(u); g = np.array([n @ e, n @ u]); k = d - n @ f; l = np.hypot(*g); p = g * k / l ** 2; t = np.array([-g[1], g[0]]) / l; return np.stack([p - 6 * t, p + 6 * t]) if l > 1e-6 else np.zeros((2, 2)) + 9
def cone(n, ang, m=240):
    """Where a cone from the centre round n crosses the front face."""
    n = n / np.linalg.norm(n); u = np.cross(n, [.3, .5, .8]); u /= np.linalg.norm(u); w = np.cross(n, u); t = np.linspace(0, 2 * np.pi, m + 1); d = n * math.cos(ang) + math.sin(ang) * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w)
    f = -V[3]; k = d @ f; ok = k > .22; e = np.array([1., 0, 0]); up = V[0] - f * (V[0] @ f); up /= np.linalg.norm(up); p = d / np.where(ok, k, 1)[:, None] - f; p = np.stack([p @ e, p @ up], 1); return [p[i:i + 2] for i in range(m) if ok[i] and ok[i + 1]]
def star(g):
    out = []
    for a in range(4):
        for b in range(4):
            if a != b: e = V[a] + V[b]; e = e / np.linalg.norm(e); th = g[0]; perp = e - V[a] * (e @ V[a]); perp /= np.linalg.norm(perp); out += cone(V[a] * math.cos(th) + perp * math.sin(th), g[1])
    return out
bottom = lambda s: np.array([0, -I * s])
corner = lambda s: third([0, H * s], 1)
PATTERNS = {   # names, start, step, curves; every curve is repeated by the symmetry of the face unless `whole`
 'twist': (['bulge'], [0.], [.04], lambda g: [arc(O, HALF, g[0])]),
 'boom': (['bulge'], [0.], [.03], lambda g: [arc(O, corner(1), g[0])]),
 'wind': (['triangle'], [.32], [.05], lambda g: [[bottom(g[0]), corner(g[0])], [corner(g[0]), corner(1)]]),
 'tri': (['triangle', 'foot'], [.3, .34], [.05, .05], lambda g: [[bottom(g[0]), corner(g[0])], [corner(g[0]), right(1 - g[1])]]),
 'bead': (['radius'], [.6], [.08], lambda g: [circle(g[0]), [third(bottom(g[0] / I), -1), HALF]]),
 'duo': (['triangle'], [.4], [.05], lambda g: [[bottom(g[0]), corner(g[0])], [third(bottom(g[0]), -1), HALF]]),
 'maple': (['foot', 'bulge'], [.18, .2], [.05, .05], lambda g: [arc(O, right(1 - g[0]), g[1])]),
 'wheel': (['circle', 'foot', 'bulge'], [1., .26, .12], [.08, .04, .04], lambda g: [circle(g[0]), arc(O, right(1 - g[1]), g[2])]),
 'coin': (['circle', 'dip'], [1.39, .3], [.04, .07], lambda g: [circle(g[0]), arc([-HALF[0], HALF[1]], HALF, -(HALF[1] - g[1]) / (2 * HALF[0]), 40)]),
 'clover': (['dip', 'radius'], [.26, 2.37], [.04, .1], lambda g: [np.array([[g[1] * math.sin(a), g[0] - g[1] * (1 - math.cos(a))] for a in np.linspace(0, math.asin(min(2.1 / g[1], .99)), 22)] + [corner(1).tolist()])]),
 'planes': (['h'], [-.05], [.1], lambda g: [level(g[0], V[0])]),
 'fot': (['h', 'radius'], [-.1, 1.], [.1, .08], lambda g: [level(g[0], V[0])]),
 'pyra': (['mid', 'tip'], [1 / 3, 5 / 3], [.08, .08], lambda g: [level(g[0], V[0]), level(g[1], V[0])]),
 'star': (['axis', 'angle'], [.478, .88], [.03, .03], star),
}
def segments(name, geo):
    curves = PATTERNS[name][3](geo); segs = []
    for c in curves:
        c = np.asarray(c, float)
        for t in range(3) if name != 'star' else (0,):
            for m in (1, -1) if name != 'star' else (1,): q = third(c * [m, 1], t); segs.append(np.stack([q[:-1], q[1:]], 1))
    s = np.concatenate(segs); return s[np.linalg.norm(s[:, 1] - s[:, 0], axis=1) > 1e-6]
def flat(name):
    names, start, step, _ = PATTERNS[name]
    F = -V; UP = np.stack([(lambda u: u / np.linalg.norm(u))(V[(k + 1) % 4] - F[k] * (V[(k + 1) % 4] @ F[k])) for k in range(4)]); RIGHT = np.cross(UP, F)
    class Flat:
        rim = 0
        @staticmethod
        def hit(o, d, geo):
            lo = np.full(len(d), -1e9); hi = np.full(len(d), 1e9); face = np.zeros(len(d), int)
            for k in range(4): a = d @ F[k]; b = 1 - o @ F[k]; t = b / np.where(np.abs(a) < 1e-9, 1e-9, a); face = np.where((a < 0) & (t > lo), k, face); lo = np.where(a < 0, np.maximum(lo, t), lo); hi = np.where(a > 0, np.minimum(hi, t), hi)
            return lo, lo < hi, face
        @staticmethod
        def cuts(P, face, geo):
            x = (P * RIGHT[face]).sum(1); v = (P * UP[face]).sum(1); s = segments(name, geo); q = np.stack([x, v], 1).astype(np.float32); best = np.full(len(q), 81., np.float32)
            for a, b in s.astype(np.float32): e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e), 0, 1); best = np.minimum(best, ((w - t[:, None] * e) ** 2).sum(1))
            return np.sqrt(best)
    Flat.names, Flat.start, Flat.step = names, start, step; return Flat
