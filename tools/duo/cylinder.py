"""python tools/duo/cylinder.py: cameras, height, cuts, splits and colours of the Duo Hexagonal Cylinder. Radius 1, upright along y;
the grid's three axes lean 54.7 degrees from the upright, at azimuths 0, 120 and 240. Marks are read off by eye: the crossings of the
three cuts on the cap (clockwise from above) and points on its rim."""
from splits import *
H = 6.0 / 5.7
MARKS = {'hexcyl_00': ([(465,92),(545,312),(225,222)], [(98,180),(200,60),(365,17),(540,45),(640,100),(700,180),(713,250),(685,350),(560,415),(440,440),(300,425),(200,385),(125,300)], [(350,778)]),
         'hexcyl_02': ([(483,95),(530,320),(222,218)], [(95,250),(170,100),(300,35),(450,20),(570,45),(680,140),(715,240),(685,370),(540,435),(400,455),(250,425),(120,320)], [(380,778)])}
AX = np.array([[math.cos(a) * math.sqrt(2 / 3), 1 / math.sqrt(3), -math.sin(a) * math.sqrt(2 / 3)] for a in np.radians([0, 120, 240])])
def pts(n=90):
    r, t = [], []; g = (np.arange(n) + .5) / n * 2 - 1; u, v = np.meshgrid(g, g); m = u ** 2 + v ** 2 < .97
    cap = np.stack([u[m], np.full(m.sum(), H), v[m]], 1); a = np.arange(3 * n) / (3 * n) * 2 * np.pi; a, y = np.meshgrid(a, g * .985 * H); side = np.stack([np.cos(a), y, np.sin(a)], -1).reshape(-1, 3)
    P = np.concatenate([cap, cap * [1, -1, 1], side]); N = np.concatenate([np.tile([0., 1, 0], (len(cap), 1)), np.tile([0., -1, 0], (len(cap), 1)), side * [1, 0, 1]]); return P, N
def seen(cam, P, N):
    R = Rn.from_rotvec(cam[:3]); p = R.apply(P); eye = np.array([-cam[3], -cam[4], cam[5]]); v = eye - p; return (R.apply(N) * v).sum(1) / np.linalg.norm(v, axis=1)
def start(k):
    tri, rim, low = MARKS[k]; c0 = (400, 400); best = None; tri = np.array(tri, float); rim = np.array(rim, float)
    def cap(cam, q):  # where a pixel meets the plane of the cap
        R = Rn.from_rotvec(cam[:3]).as_matrix(); f = math.exp(cam[6]) * 1000; d = np.stack([(q[:, 0] - c0[0]) / f, -(q[:, 1] - c0[1]) / f, -np.ones(len(q))], 1) @ R; o = R.T @ np.array([-cam[3], -cam[4], cam[5]]); s = (H - o[1]) / d[:, 1]; return o + d * s[:, None]
    for az in range(0, 360, 60):
        for el in (35, 50):
            r = (Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec()
            def res(v):
                t = v[7]; T = np.array([[2 * t * math.cos(a), H, -2 * t * math.sin(a)] for a in np.radians([0, -120, -240])]); y = np.linalg.norm(cap(v, rim)[:, [0, 2]], axis=1); return np.r_[(project(v[:7], T, c0) - tri).ravel() / 6, (y - 1) * 60, (v[5] - 7) * .2, 50 * max(0, .05 - t)]
            s = least_squares(res, np.r_[r, 0, 0, 7, math.log(7 * 300 / 1000), .3], loss='soft_l1', max_nfev=300)
            if best is None or s.cost < best.cost: best = s
    print(k, 'start cost', round(best.cost, 2), 't', best.x[7].round(3)); return best.x[:7], best.x[7]
def maps(k):
    im = load(k); s = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)[..., 1]; return im, 1 - np.clip(s / .4, 0, 1)
def grab(a, q):
    n = len(q); q = np.pad(q, ((0, -n % 1000), (0, 0))).astype(np.float32); return cv2.remap(a, q[:, 0].reshape(-1, 1000), q[:, 1].reshape(-1, 1000), cv2.INTER_LINEAR).ravel()[:n]
P, N = pts()
def groove(c):
    q = P @ AX.T; n = N @ AX.T; return np.min(np.minimum(abs(q - c), abs(q + c)) / np.sqrt(np.maximum(1 - n ** 2, .02)), 1)
def refine(k, cam, c):
    from scipy.optimize import minimize
    im, m = maps(k); m1 = cv2.GaussianBlur(m, (0, 0), 1.5); best = None
    for w, sm in ((.05, m1), (.035, m)):
        def f(v):
            C = cam + v[:7] * st; g = groove(c + v[7] * .01); s = seen(C, P, N) > .3; q = project(C, P[s], (400, 400)); V = grab(sm, q); p = 1 / (1 + np.exp(np.clip((g[s] - w) / .01, -40, 40))); return 1 - np.corrcoef(p, V)[0, 1]
        st = np.array([.02, .02, .02, .02, .02, .1, .02]); r = minimize(f, np.zeros(8), method='Nelder-Mead', options={'maxfev': 500, 'initial_simplex': np.r_[np.zeros((1, 8)), np.eye(8)]}); cam = cam + r.x[:7] * st; c += r.x[7] * .01
    print(k, 'loss', round(r.fun, 4), 'cut', round(c, 4)); return cam, c
def unroll(im, cam, c, d=None, W=1320, h=450):
    """Cap, bottom and side laid flat, with the cuts drawn."""
    a = np.arange(W) / W * 2 * np.pi; y = H - (np.arange(h) + .5) / h * 2 * H; A, Y = np.meshgrid(a, y); S = np.stack([np.cos(A), Y, -np.sin(A)], -1).reshape(-1, 3); NS = S * [1, 0, 1]
    g = (np.arange(h) + .5) / h * 2 - 1; u, v = np.meshgrid(g, g); out = []
    for Q, M, shp in ((np.stack([u, np.full_like(u, H), v], -1).reshape(-1, 3), (0, 1., 0), (h, h)), (np.stack([u, np.full_like(u, -H), -v], -1).reshape(-1, 3), (0, -1., 0), (h, h)), (S, None, (h, W))):
        M = NS if M is None else np.tile(M, (len(Q), 1)); q = project(cam, Q, (400, 400)).astype(np.float32); b = cv2.remap(im, q[:, 0].reshape(shp), q[:, 1].reshape(shp), cv2.INTER_LINEAR).copy(); b[(seen(cam, Q, M) < .08).reshape(shp)] = 0
        w = Q @ AX.T; nn = np.sqrt(np.maximum(1 - (M @ AX.T) ** 2, .02)); l = (np.minimum(abs(w - c), abs(w + c)) / nn).min(1).reshape(shp) < .006; b[l] = (0, 0, 0)
        for j, col in enumerate(((1, 0, 1), (0, 1, 0), (1, 1, 0))):
            if d: e = ((abs(abs(w[:, j]) - d) / nn[:, j]) < .005).reshape(shp); b[e] = col
        if shp[0] == shp[1]: b[((u ** 2 + v ** 2) > 1)] = 0
        out.append(b)
    return out
if __name__ == '__main__':
    got = {}
    for k in MARKS: cam, t = start(k); c = H / math.sqrt(3) - t * math.sqrt(2 / 3); got[k] = refine(k, cam, c)
    c = np.mean([g[1] for g in got.values()]); rows = []
    for k, (cam, cc) in got.items(): json.dump({'cam': cam.tolist(), 'c': cc}, open(f'{OUT}/cam_{k}.json', 'w')); a, b, s = unroll(load(k), cam, cc, 2 * cc); rows += [np.concatenate([a, b, np.zeros((450, 420, 3))], 1), s]
    save(f'{OUT}/unrolled.png', np.concatenate(rows))
