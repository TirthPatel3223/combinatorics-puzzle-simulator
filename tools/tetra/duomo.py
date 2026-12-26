"""Fit the QiYi DuoMo to its two product photos: camera, floor and wall of the cup a corner turns, borders.
Each face is drawn as a flat map (which cups a spot lies in, distance to the nearest cut), then projected.
  python tools/tetra/duomo.py [out]"""
import sys, json, itertools, numpy as np, cv2
import fit
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares, minimize
S6, S2 = np.sqrt(6), np.sqrt(2)
V = np.array([[0, 1, 0], [-S6 / 3, -1 / 3, S2 / 3], [S6 / 3, -1 / 3, S2 / 3], [0, -1 / 3, -2 * S2 / 3]])
N = 200
MAPS = {}
def cup(x, k, h, r1, b, s):
    """> 0 inside the cup of corner k: above the floor h and within a wall of radius r1 at height 1, slope b, bend s."""
    z = x @ V[k]; r = np.sqrt(np.maximum((x * x).sum(-1) - z * z, 0)); return np.minimum(z - h, r1 + b * (z - 1) + s * (z - 1) ** 2 - r)
def frame(f):
    c = -V[f]; o = [k for k in range(4) if k != f]; P = 3 * V[o]; u = P[1] - P[0]; u /= np.linalg.norm(u); w = np.cross(c, u); return c, o, P, u, w
def fixed(f):
    """What does not depend on the cut: heights and radii of every spot of a face, and its distance from the edges."""
    if f not in MAPS:
        c, o, P, u, w = frame(f); g = (np.arange(N) + .5) / N * 6 - 3; X = c + g[None, :, None] * u + g[:, None, None] * w; ins = np.min([1 - X @ -V[k] for k in o], axis=0) / np.sqrt(8 / 9)
        z = np.stack([X @ V[k] for k in range(4)]); MAPS[f] = z.astype(np.float32), np.sqrt(np.maximum((X * X).sum(-1) - z * z, 0)).astype(np.float32), ins.astype(np.float32), (c, u, w)
    return MAPS[f]
def facemap(f, geo, border, rim, corner):
    """0 off the face, 1 plastic, 2 sticker, on a grid of N x N over [-3, 3]^2 in the plane of the face."""
    z, r, ins, fr = fixed(f); h, r1, b, s = geo; z1 = z - 1
    e = np.zeros((N, N), np.uint8)
    for k in range(4):
        i = np.minimum(z[k] - h, r1 + b * z1[k] + s * z1[k] ** 2 - r[k]) > 0; e[:, 1:] |= i[:, 1:] != i[:, :-1]; e[1:] |= i[1:] != i[:-1]
    d = cv2.distanceTransform(1 - e, cv2.DIST_L2, 5) * 6 / N; core = ((d > border + corner) & (ins > rim + corner)).astype(np.uint8); big = cv2.distanceTransform(1 - core, cv2.DIST_L2, 5) * 6 / N
    return np.where(ins <= 0, 0, np.where(big < corner, 2, 1)).astype(np.uint8), fr
def render(c, geo, look, shape):
    out = np.zeros(shape, np.uint8); d = np.ones(4); fr = fit.facing(-V, d, c)
    for f in range(4):
        if fr[f] <= 0.01: continue
        m, (o, u, w) = facemap(f, geo, *look); q = np.array([[-2, -2], [2, -2], [2, 2], [-2, 2]], float); p = fit.project(o + q[:, :1] * u + q[:, 1:] * w, c)
        H = cv2.getPerspectiveTransform(((q + 3) * N / 6 - .5).astype(np.float32), p.astype(np.float32)); t = cv2.warpPerspective(m, H, shape[::-1], flags=cv2.INTER_NEAREST); out = np.maximum(out, t)
    return out
def loss(x, mk, t, s, sig):
    c = np.array([*x[:3], *x[3:6] * s, abs(x[6]), *x[7:9]]); r = render(c, x[9:13], np.abs(x[13:16]), mk.shape); a, b = fit.soft(r, sig)
    return float(((a - t[0]) ** 2).mean() + .5 * ((b - t[1]) ** 2).mean()) + .02 * (max(0, abs(x[7]) - .5) + max(0, abs(x[8]) - .5))
NAMES = ['h', 'r1', 'b', 's']; ST = np.array([.04, .04, .04, 4, 4, 3, .01, .05, .05, .06, .05, .08, .04, .02, .02, .01])
def refine(a):
    x, k, plan, seed = a; p, img, mask = fit.load(k); v = 9
    for sig, W, it, z in plan:
        s, mk = fit.small(mask, W); t = fit.soft(mk, sig); n = len(x)
        r = minimize(lambda d: loss(x + d * ST * z, mk, t, s, sig), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.01, fatol=1e-9, adaptive=True)); x = x + r.x * ST * z; v = r.fun
    return v, x, k
if __name__ == '__main__':
    import time; t0 = time.time(); [facemap(3, (0, 1.4, 0, 0), .08, .08, .03) for _ in range(20)]; print('one map', (time.time() - t0) / 20)
    p, img, mask = fit.load('duo')
    # Read off the photo: a corner of the outline at the top, bottom left, bottom front, right.
    ys, xs = np.nonzero(mask); hull = cv2.convexHull(np.stack([xs, ys], 1).astype(np.float32))[:, 0]; q = cv2.approxPolyDP(hull, 30, True)[:, 0]; print('outline corners', q.tolist())
    U = q[q[:, 1].argmin()]; L = q[q[:, 0].argmin()]; B = q[q[:, 0].argmax()]; R = q[q[:, 1].argmax()]
    t3 = np.array([U, L, R, B]); best = None
    for i in range(60):
        rng = np.random.default_rng(i); x0 = np.r_[rng.normal(size=3), 450, 450, 150, .06, 0, 0]
        r = least_squares(lambda x: np.r_[(fit.project(3 * V, np.r_[x[:6], abs(x[6]), x[7:]]) - t3).ravel(), 30 * x[7:]], x0, x_scale=[.3, .3, .3, 50, 50, 30, .02, .1, .1])
        if best is None or r.cost < best.cost: best = r
    print('pose from the corners', best.cost); c = best.x; print('faces towards us', fit.facing(-V, np.ones(4), np.r_[c[:6], abs(c[6]), c[7:]]).round(2))
    jobs = [(np.r_[c[:6], abs(c[6]), c[7:], h, r1, b, 0, .08, .08, .03], 'duo', ((3, 130, 300, 1.), (1.4, 220, 300, .4)), 0) for h in (-.2, .1) for b in (0, .5, -.5) for r1 in (1.4,)]
    with ProcessPoolExecutor(6) as ex: res = sorted(ex.map(refine, jobs), key=lambda r: r[0])
    for v, x, _ in res[:5]: print(round(v, 5), dict(zip(NAMES, x[9:13].round(3))), 'look', np.abs(x[13:]).round(3))
    v, x, _ = refine((res[0][1], 'duo', ((1., 350, 400, .3),), 0)); s = 1; r = render(np.r_[x[:6], abs(x[6]), x[7:9]], x[9:13], np.abs(x[13:]), mask.shape)
    print('Dice', round(fit.dice(mask == 2, r == 2), 4), 'outline', round(fit.dice(mask > 0, r > 0), 4), dict(zip(NAMES, x[9:13].round(4))), 'look', np.abs(x[13:]).round(4))
    diff = np.zeros_like(img); A, Bm = mask == 2, r == 2; diff[A & Bm] = 200; diff[A & ~Bm] = (0, 0, 255); diff[Bm & ~A] = (255, 120, 0); cs, _ = cv2.findContours(Bm.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); ov = img.copy(); cv2.drawContours(ov, cs, -1, (255, 0, 255), 2)
    cv2.imwrite('fit-out/tetra/fit/duo.png', np.hstack([ov, diff])); json.dump(dict(cam=x[:9].tolist(), geo=x[9:13].tolist(), look=np.abs(x[13:]).tolist()), open('fit-out/tetra/duo.json', 'w'))
