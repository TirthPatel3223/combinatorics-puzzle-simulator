"""Flat bodies with flat cuts right through them, as in src/tetra/pyra.ts, for curved.py: Tetraminx, Face Obstructed Tetrahedron,
Gemini, 3-Axis Mutabilis, More Madness. Each has the directions of its faces (all 1 from the middle, unless given) and its cuts."""
import math, numpy as np, cv2
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def turned(v, axis, deg): return cv2.Rodrigues(unit(axis) * math.radians(deg))[0] @ v
def body(normals, dists, names, start, step, planes, cuts=None, top=99):
    N, D = np.asarray(normals, float), np.asarray(dists, float)
    class Body:
        @staticmethod
        def hit(o, d, geo):
            lo = np.full(len(d), -1e9); hi = np.full(len(d), 1e9); face = np.zeros(len(d), int)
            for k in range(len(N)): a = d @ N[k]; b = D[k] - o @ N[k]; t = b / np.where(np.abs(a) < 1e-9, 1e-9, a); face = np.where((a < 0) & (t > lo), k, face); lo = np.where(a < 0, np.maximum(lo, t), lo); hi = np.where(a > 0, np.minimum(hi, t), hi)
            return lo, lo < hi, face
        @staticmethod
        def cuts(P, face, geo):
            # A groove also runs along the body's own edges when they are as dark as the cuts.
            out = np.full(len(P), 9.)
            for n, h in planes(geo): s = np.sqrt(np.maximum(1 - (N[np.minimum(face, len(N) - 1)] @ n) ** 2, .03)); out = np.minimum(out, np.abs(P @ n - h) / s)
            return np.minimum(out, cuts(P, face, geo)) if cuts else out
    Body.names, Body.start, Body.step = names, start, step
    if top != 99: Body.top = top
    return Body
R_, h_ = 130 / math.sqrt(3), math.sqrt((130 * 2 / 3) ** 2 - (130 / math.sqrt(3)) ** 2); lean = math.atan2(h_, R_ / 2)
MAD = [unit([math.sin(lean) * math.sin(i * 2 * math.pi / 3 + math.pi / 3), up * math.cos(lean), math.sin(lean) * math.cos(i * 2 * math.pi / 3 + math.pi / 3)]) for up in (1, -1) for i in range(3)]
edge = lambda a, b: unit(V[a] + V[b])
def gem(g): R = cv2.Rodrigues(np.array(g[:3], float))[0]; return [(s * R[:, i], g[3]) for i in (0, 1) for s in (1, -1)]
def circles(P, face, geo):
    r = 2 * (1 / 3 - geo[0]) / (2 * s2 / 3) * geo[1]; F = -V[np.minimum(face, 3)]; z = (P * F).sum(1); q = P - z[:, None] * F; d = np.abs(np.linalg.norm(q, axis=1) - r)
    # On the front face the arcs beside the edges UR and LR are not there.
    e = np.array([edge(0, 1), edge(0, 2), edge(1, 2)]); near = (q @ e.T).argmax(1); return np.where((face == 3) & (near > 0), 9., d)
def star(P, face, geo):
    F = -V[np.minimum(face, 3)]; q = (P * P).sum(1); out = np.full(len(P), 9.)
    for a in range(4):
        for b in range(4):
            if a == b: continue
            e = edge(a, b); side = unit(e - V[a] * (e @ V[a])); n = V[a] * math.cos(geo[0]) + side * math.sin(geo[0]); z = P @ n; w = P - z[:, None] * n; r = np.linalg.norm(w, axis=1); u = w / np.maximum(r, 1e-6)[:, None]
            g = u * math.cos(geo[1]) - n * math.sin(geo[1]); sl = np.sqrt(np.maximum(1 - (g * F).sum(1) ** 2, .03)); out = np.minimum(out, np.abs(r * math.cos(geo[1]) - (z - geo[2]) * math.sin(geo[1])) / sl)
    return out
MODELS = {
 'star': body(-V, [1] * 4, ['axis', 'angle', 'tip'], [.5, 1.21, .66], [.03, .03, .05], lambda g: [], star),
 'tetraminx': body([*-V, *V], [1] * 4 + [5 / 3] * 4, ['mid'], [1 / 3], [.05], lambda g: [(v, g[0]) for v in V]),
 'fot3': body(-V, [1] * 4, ['h', 'radius'], [-.1, 1.], [.1, .06], lambda g: [(v, g[0]) for v in V], circles),
 'gemini': body(-V, [1] * 4, ['x', 'y', 'z', 'cut'], [.5, .4, .2, .45], [.15, .15, .15, .06], gem, top=0),
 'mutabilis': body(-V, [1] * 4, ['deg'], [30.], [5.], lambda g: [(turned(edge(0, 2), edge(0, 3), g[0] + 60 * i), 0.) for i in range(3)]),
 'mutabilis2': body(-V, [1] * 4, ['deg'], [0.], [5.], lambda g: [(turned(edge(0, 2), edge(0, 3), g[0] + 60 * i), 0.) for i in range(3)]),
 'madness': body(MAD, [1] * 6, ['cut'], [1 / 7], [.03], lambda g: [(n, g[0]) for n in MAD]),
}
