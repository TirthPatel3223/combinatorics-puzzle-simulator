"""VeryPuzzle Megaminx Ball C1 (#60): camera and cut angles from photos, by ray casting a ball.
  python tools/dodeca/c1fit.py <photo> ... [--joint]      -> fit-out/dodeca/c1/<photo>.json and .png
The ball is a Megaminx ball: twelve axes, circles of one size `p` round the pentagons and of size `h` round the two hexagons.
Inside a hexagon's circle the neighbours' circles stand every 60 degrees (from `phase`) instead of every 72. The rest are the
lines between colours, from centre to centre. Compared: the photo's dark lines with the model's, both blurred."""
import sys, os, json, numpy as np, cv2
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation
DIR = 'dev-assets/megaminx-balls/photos/'; OUT = 'fit-out/dodeca/c1/'; D = np.pi / 180
# photo: file, circle (x y r in parts of the width), pentagon turned by k steps on some neighbour of the hexagon
PHOTOS = {'br1': ('br1.jpg', .5, .465, .455, 0), 'br2': ('br2.jpg', .507, .47, .44, 0), 'br3': ('br3.jpg', .505, .46, .435, 1), 'br4': ('br4.jpg', .505, .47, .44, 1), 'br5': ('br5.jpg', .505, .46, .44, 0),
          'mk1': ('mk60-1.png', .5, .5, .5, 0), 'mk2': ('mk60-2.png', .5, .5, .5, 1)}
T = np.arctan(2.)
sph = lambda t, a: np.stack([np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t) + 0 * a], -1)
H = np.array([[0, 0, 1.], [0, 0, -1.]]); PENT = np.concatenate([sph(T, 72 * D * np.arange(5)), sph(np.pi - T, (36 + 72 * np.arange(5)) * D)]); AX = np.concatenate([H, PENT])
EDGES = [(AX[i], AX[j]) for i in range(12) for j in range(i) if .4 < AX[i] @ AX[j] < .5]
def rays(q, S):
    """Points of the ball seen by each pixel: rotation vector, x y r in parts of the width, 1 / distance."""
    y, x = np.mgrid[0:S, 0:S]; X = ((x + .5) / S - q[3]) / q[5]; Y = -((y + .5) / S - q[4]) / q[5]; p = np.clip(abs(q[6]), .01, .45); d = 1 / p; k = np.sqrt(1 - p * p)   # the outline is the circle of radius 1 in units of r
    u = np.stack([X * p / k, Y * p / k, -np.ones_like(X)], -1); e = np.array([0, 0, d]); a = (u * u).sum(-1); b = u @ e; c = d * d - 1; disc = b * b - a * c
    t = (-b - np.sqrt(np.maximum(disc, 0))) / a; P = e + u * t[..., None]; return P @ Rotation.from_rotvec(q[:3]).as_matrix(), disc > 0
ang = lambda P, n: np.arccos(np.clip(P @ n, -1, 1))
def dist(P, pa, ha, phase, turn, phase2=0.):
    """Distance in radians to the nearest cut and to the nearest line between colours, and the cell labels."""
    if turn is not None and turn[1]:
        n = PENT[turn[0]]; m = ang(P, n) < pa; back = P @ Rotation.from_rotvec(n * turn[1] * 72 * D).as_matrix(); A = dist(P, pa, ha, phase, None, phase2); B = dist(back, pa, ha, phase, None, phase2); return tuple(np.where(m, b, a) for a, b in zip(A, B))
    th, th2 = ang(P, H[0]), ang(P, H[1]); inn = [th < ha, th2 < ha]; out = ~inn[0] & ~inn[1]; cut = np.minimum(abs(th - ha), abs(th2 - ha)); rim = np.full(th.shape, 9.); star = np.zeros(th.shape, bool)
    a = [ang(P, n) for n in PENT]; cut = np.where(out, np.minimum(cut, np.min([abs(x - pa) for x in a], 0)), cut)
    for s, ph in ((0, phase), (1, phase2)):
        g = [ang(P, n) for n in sph(T if s == 0 else np.pi - T, ph + 60 * D * np.arange(6))]; cut = np.where(inn[s], np.minimum(cut, np.min([abs(x - pa) for x in g], 0)), cut)
        star |= inn[s] & (np.min(g, 0) > pa)
    for i, (u, v) in enumerate(EDGES):
        n = np.cross(u, v); n /= np.linalg.norm(n); m = (u + v) / np.linalg.norm(u + v); rim = np.minimum(rim, np.where(P @ m > np.cos(T / 2) - .0, abs(np.arcsin(np.clip(P @ n, -1, 1))), 9))
    return cut, np.where(out, rim, 9), star * 1.
def dark(P, on, g, phase, turn):
    c, r, star = dist(P, g[0], g[1], phase, turn); s = .004; f = lambda d, w: 1 / (1 + np.exp(np.clip((d - w) / s, -40, 40)))
    return np.where(on, np.maximum(f(c, g[2]), f(r, g[3])), 0), star
def photo(key, S):
    im = cv2.imdecode(np.fromfile(DIR + PHOTOS[key][0], np.uint8), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    im = cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA); v = im.max(-1).astype(float); return im, 1 / (1 + np.exp((v - 105) / 14))
B = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
def score(key, q, g, phase, turn, S, sig, tgt):
    P, on = rays(q, S); m, star = dark(P, on, g, phase, turn); w = on & (P @ (Rotation.from_rotvec(q[:3]).inv().apply([0, 0, 1])) > .3) & (star < .5)
    if w.sum() < 50: return 1.
    a, b = B(m, sig)[w], B(tgt, sig)[w]; return 1 - np.corrcoef(a, b)[0, 1]
G0 = np.array([.755, .74, .05, .025])
# Read off by eye in 640 x 640: the middle of the hexagon first, then middles of pentagons; the first of those is the turned one, if any.
SEEN = {'br1': [(285, 530), (393, 262), (90, 290)], 'br2': [(280, 330), (350, 72), (548, 293), (400, 555), (70, 200), (110, 485)], 'br5': [(310, 25), (295, 258), (160, 485), (460, 485), (553, 200)],
        'br3': [(310, 30), (345, 300), (85, 235), (195, 512), (500, 480), (565, 195)], 'br4': [(290, 40), (317, 258), (70, 235), (195, 505), (495, 467), (555, 180)],
        'mk1': [(265, 245), (600, 255), (395, 560), (60, 480)], 'mk2': [(75, 175), (385, 285), (135, 515), (490, 565)]}
def pixel(q, n):
    p = np.clip(abs(q[6]), .01, .45); k = np.sqrt(1 - p * p); v = Rotation.from_rotvec(q[:3]).apply(n); f = k / (1 - p * v[..., 2]); return np.stack([q[3] + q[5] * v[..., 0] * f, q[4] - q[5] * v[..., 1] * f], -1), v[..., 2]
def nm(fn, z, st, it): n = len(z); r = minimize(lambda d: fn(z + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, adaptive=True, xatol=.003, fatol=1e-7)); return r.fun, z + r.x * st
def seed(key):
    """Camera that puts the middles where they are seen, and which pentagon each of them is."""
    f, x, y, r, k = PHOTOS[key]; at = np.array(SEEN[key]) / 640; rng = np.random.default_rng(1); best = (9, None, None)
    def err(q, ids=None):
        P, z = pixel(q, PENT); h, hz = pixel(q, H[:1]); d = np.linalg.norm(P[None] - at[1:, None], axis=-1) + 9 * (z < 0); i = d.argmin(1); return (np.linalg.norm(h[0] - at[0]) + 9 * (hz[0] < 0)) ** 2 + (d.min(1) ** 2).sum() + (len(set(i)) < len(i)), i
    cand = sorted(((err(q)[0], tuple(q)) for q in (np.r_[Rotation.random(random_state=rng).as_rotvec(), x, y, r, .12] for _ in range(4000))))[:12]
    for _, q in cand:
        e, q = nm(lambda q: err(q)[0] + ((q[5] - r) / .3) ** 2 + ((q[6] - .12) / 2) ** 2, np.array(q), np.r_[.1, .1, .1, .01, .01, .01, .03], 900)
        if e < best[0]: best = (e, q, err(q)[1])
    return best
def fit(key):
    k = PHOTOS[key][4]; e0, q, ids = seed(key); print(key, 'seed', round(e0, 5), 'axes', ids, flush=True); found = []; st = np.r_[.03, .03, .03, .004, .004, .004, .03, .03]
    _, t = photo(key, 160)
    for ph in range(5):
        for tn in ([None] if not k else [(int(ids[0]), 1), (int(ids[0]), -1)]): found.append(nm(lambda z: score(key, z[:7], G0, z[7], tn, 160, 2.5, t), np.r_[q, ph * 12 * D], st, 160) + (tn,))
    found.sort(key=lambda z: z[0]); print(key, 'phases', [(round(b[0], 3), round(b[1][7] / D % 60, 1), b[2]) for b in found[:4]], flush=True); e, z, tn = found[0]; z = np.r_[z, G0]; sg = np.r_[st * .5, .02, .02, .01, .01]
    for S2, sig in ((200, 1.8), (400, 1.6)): _, t2 = photo(key, S2); e, z = nm(lambda z: score(key, z[:7], z[8:], z[7], tn, S2, sig, t2), z, sg, 500); sg = sg * .4
    return e, z, tn
def show(key, z, tn, S=640):
    im, t = photo(key, S); P, on = rays(z[:7], S); m, _ = dark(P, on, z[8:], z[7], tn); o = im.copy(); c = cv2.Canny((m > .5).astype(np.uint8) * 255, 50, 150) > 0; o[c] = (255, 0, 255); cv2.imwrite(OUT + key + '.png', np.hstack([im, o, cv2.cvtColor((255 * (1 - m)).astype(np.uint8), cv2.COLOR_GRAY2BGR)]))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for key in [k for k in sys.argv[1:] if k in PHOTOS]:
        e, z, tn = fit(key); show(key, z, tn); json.dump(dict(loss=e, z=z.tolist(), turn=tn), open(OUT + key + '.json', 'w')); print(key, round(e, 4), 'cuts', np.round(z[8:10] / D, 2), 'half widths', np.round(z[10:] / D, 2), 'persp', round(z[6], 3), 'phase', round(z[7] / D % 72, 2), 'turn', tn, flush=True)
