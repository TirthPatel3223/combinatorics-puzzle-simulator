"""Tony Fisher's Golden Dodecahedron: a Skewb's four planes, turned and shifted, inside a regular dodecahedron (its inscribed ball has radius 1)."""
import sys, json, itertools; sys.path.insert(0, 'tools/shapemods')
from fits import *
G = (1 + 5 ** .5) / 2
N = [unit(v) for a in (1, -1) for b in (G, -G) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
VERT = []
for a, b, c in itertools.combinations(range(12), 3):
    p = np.linalg.solve(np.array([N[a], N[b], N[c]]), np.ones(3)) if abs(np.linalg.det([N[a], N[b], N[c]])) > 1e-6 else None
    if p is not None and all(n @ p < 1 + 1e-9 for n in N): VERT.append(p)
BODY = [('plane', tuple(n), 1.) for n in N]
Q = np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)]) / 3 ** .5
def geometry(x):
    R = Rot.from_rotvec(x[:3]).as_matrix(); c = np.asarray(x[3:6]); w = [('plane', tuple(R @ q), float(R @ q @ c)) for q in Q]
    if len(x) < 7: return BODY, w
    # The half beyond the first plane is turned about that plane's axis.
    T = Rot.from_rotvec(R @ Q[0] * x[6]).as_matrix() @ R
    return BODY, [w[0]] + [(p, [(0, 1)]) for p in w[1:]] + [(('plane', tuple(T @ q), float(T @ q @ c)), [(0, -1)]) for q in Q[1:]]
FRONT = [(305, 180), (695, 178), (818, 535), (490, 750), (195, 535)]
SPOKE = [(222, 90), (765, 85), (948, 600), (497, 937), (85, 660)]
RIM = [(483, 40), (912, 340), (765, 850), (230, 850), (65, 345)]
MARK = [(300, 345, 0), (450, 250, 0), (540, 195, 0), (90, 600, 0), (160, 495, 0), (660, 160, 0), (825, 215, 0),
        (300, 440, 1), (450, 517, 1), (590, 595, 1), (760, 648, 1), (870, 662, 1),
        (608, 250, 2), (610, 400, 2), (614, 560, 2), (560, 775, 2), (520, 885, 2),
        (120, 700, 3), (260, 805, 3), (420, 905, 3), (870, 690, 3), (740, 790, 3), (600, 893, 3), (848, 250, 3), (895, 400, 3), (938, 540, 3)]
if __name__ == '__main__':
    k = 1 / 1.8; f0 = max(range(12), key=lambda i: N[i] @ np.array([0, 0, 1.])); f = N[f0]
    pent = [v for v in VERT if abs(v @ f - 1) < 1e-9]; u = unit(pent[0] - f); w = np.cross(f, u); pent.sort(key=lambda p: np.arctan2((p - f) @ w, (p - f) @ u))
    pent = pent[::-1]  # the photo's list runs clockwise
    near = lambda p, k: sorted(VERT, key=lambda q: np.linalg.norm(q - p))[1:1 + k]; isin = lambda q, L: any(np.linalg.norm(q - p) < 1e-6 for p in L)
    spoke = [next(q for q in near(p, 3) if not isin(q, pent)) for p in pent]
    rim = [next(q for q in near(spoke[i], 3) if isin(q, near(spoke[(i + 1) % 5], 3))) for i in range(5)]
    # outer corners of the silhouette, to steady the camera
    P = photo('tony-fisher-golden-dodecahedron-00.jpg', (170, 70, 720, 610), np.array(FRONT + SPOKE + RIM) * k, pent + spoke + rim, blank=[(0, 230, 550, 300)])
    P['size'] = P['dark'].shape[::-1]; P['f0'] = 1500; vw = View(P['cam'], P['size'], 10 ** 6, P['centre'])
    auto = []
    for x, y, w in MARK:
        d = (np.array([(x * k - vw.c[0]) / vw.f, (y * k - vw.c[1]) / vw.f, 1]) @ vw.R)[None]; t = [enter(s, vw.o, d)[0][0] for s in BODY]; auto.append((x * k, y * k, int(np.argmax(t)), w))
    P['marks'] = auto; best = None
    def bad(x):
        out = []
        for u_, v_, fi, w in auto:
            d = (np.array([(u_ - vw.c[0]) / vw.f, (v_ - vw.c[1]) / vw.f, 1]) @ vw.R); n = np.array(BODY[fi][1]); q = vw.o + (1 - vw.o @ n) / (d @ n) * d; pl = geometry(x)[1][w]; out.append(q @ np.array(pl[1]) - pl[2])
        return np.r_[out, .02 * np.asarray(x[3:6])]
    sols = []
    for i in range(80):
        r = least_squares(bad, np.r_[Rot.random(random_state=i).as_rotvec(), 0, 0, 0], loss='soft_l1', f_scale=.05); sols.append((r.cost, r.x))
    sols.sort(key=lambda s: s[0]); print([round(s[0], 5) for s in sols[:8]]); x = sols[0][1]; print(np.round(x, 3))
    for u_, v_, fi, w in auto:
        d = (np.array([(u_ - vw.c[0]) / vw.f, (v_ - vw.c[1]) / vw.f, 1]) @ vw.R); n = np.array(BODY[fi][1]); q = vw.o + (1 - vw.o @ n) / (d @ n) * d; print((round(u_ / k), round(v_ / k)), w, [round(float(q @ np.array(p[1]) - p[2]), 3) for p in geometry(x)[1]])
    if 'marks' in sys.argv:
        R = Rot.from_rotvec(x[:3]).as_matrix(); c = x[3:6]; far = []
        for u_, v_ in ((240, 200), (241, 300), (400, 135), (500, 155), (322, 86)):
            d = (np.array([(u_ * k - vw.c[0]) / vw.f, (v_ * k - vw.c[1]) / vw.f, 1]) @ vw.R); t = max(enter(s, vw.o, d[None])[0][0] for s in BODY); far.append(vw.o + t * d)
        for g in range(0, 120, 4):
            T = Rot.from_rotvec(R @ Q[0] * g * D).as_matrix(); m = np.array([[(T @ R @ Q[j]) @ (p - c) for j in (1, 2, 3)] for p in far]); print(g, round(float(np.sum(np.min(abs(m), 1))), 3), np.round(m, 2).tolist())
        sys.exit()
    F = Fit(lambda x: (*geometry(x[:7]), x[7]), np.r_[x, 60 * D, .045], [P]); F.run(((4, 3), (3, 1.6), (2, .8))); finish('golden', F, 'rx ry rz cx cy cz twist border'.split())
