"""The domed tetrahedron of the mastermorphixes: camera, dome and cuts from the crossings of the grooves and the outline.
python tools/gridmods/dome.py [name ...]
The solid is F(p) = (sum of max(0, n_i.p / h)^m + |p / T|^m)^(1/m) <= 1 over the faces' normals n_i: h is how high the faces stand, and
the smaller m and T the rounder edges and tips are. Cuts are at +-1, +-2 ... layers; the outer one is free."""
import sys, os, numpy as np, cv2
from scipy.optimize import differential_evolution, minimize
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); PH = HERE + '/../../dev-assets/nxn46/photos/'
N = np.array([(1, 1, 1), (-1, -1, 1), (1, -1, -1), (-1, 1, -1)]) / 3 ** .5
def walk(a, b, pts): return [(p, a if i is None else i, b if j is None else j) for (p, i, j) in pts]
def ring(n, top, right, bottom, left, seam):
    """Crossings of the outer cuts, clockwise from the top; each list leaves its last corner to the next."""
    m = []
    for i, p in enumerate(top): m.append((p, i - n, n))
    for i, p in enumerate(right): m.append((p, n, n - i))
    for i, p in enumerate(bottom): m.append((p, n - i, -n))
    for i, p in enumerate(left): m.append((p, -n, i - n))
    for i, p in enumerate(seam): m.append((p, i + 1 - n, n - i - 1))
    return [q for q in m if q[0]]
# photo, crop as in crop.py (x0, y0, x1), marks in a picture 1000 wide, and where the puzzle is
JOBS = {
 8: ('shengshou-8x8-mastermorphix-1.jpg', (.5, .18, .97), 1, ring(3, [(527, 294), (572, 338), (619, 381), (667, 425), (715, 470), (759, 516)], [(799, 567), (764, 606), (722, 646), (680, 688), (637, 730), (594, 775)], [(549, 822), (504, 774), (455, 733), (403, 695), (358, 657), (316, 617)], [(278, 578), (316, 527), (356, 480), (398, 433), (441, 386), (486, 340)], [(529, 382), (532, 466), (538, 550), (543, 637), (548, 727)])),
 10: ('shengshou-10x10-mastermorphix-1.jpg', (.5, .18, .97), 1, ring(4, [(608, 110)], [(861, 468), (829, 487), (797, 508), (756, 521), (711, 553), (669, 581), (627, 607), (585, 640)], [(539, 671), (505, 632), (469, 591), (436, 554), (403, 517), (371, 485), (340, 454), (311, 425)], [(278, 402), (320, 357), (361, 315), (403, 276), (444, 241), (487, 206), (531, 175), (570, 140)], [(605, 170), (598, 240), (590, 303), (575, 372), (566, 443), (557, 514), (548, 597)])),
 4: ('lefun-megamorphix-1.jpg', (.5, .22, .97), 1, ring(1, [(558, 228), (682, 348)], [(801, 483), (697, 578)], [(579, 693), (444, 580)], [(320, 485), (439, 350)], [(569, 452)])),
}
def F(p, h, k): m, T = k; return ((np.maximum(p @ N.T / h, 0) ** m).sum(-1) + ((p * p).sum(-1) / T ** 2) ** (m / 2)) ** (1 / m)
def solve(n):
    photo, (x0, y0, x1), side, marks = JOBS[n]; im = cv2.imread(PH + photo); H, W = im.shape[:2]; S = max(W, H); K = 1000 / ((x1 - x0) * W); top = (n + 1) // 2 - 1 + (n % 2) * .5; u = n / 4
    m = np.array([q[0] for q in marks], float) / K + [x0 * W, y0 * H]; m = np.stack([m[:, 0] * 2 / S - W / S, H / S - m[:, 1] * 2 / S], 1); I = np.array([q[1:] for q in marks], float)
    xl = {4: 480, 8: 512, 10: 512}[n]; b_ = im.astype(int).max(2) - im.astype(int).min(2); body = (b_ > 60).astype(np.uint8); body[:, :xl] = 0; body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((5, 5)))
    cs = max(cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len); body[:] = 0; cv2.drawContours(body, [cs], -1, 1, -1); st = 9
    yy, xx = np.mgrid[0:H:st, xl + 6:W:st]; want = (body[yy, xx] > 0).ravel(); ray = np.stack([(xx.ravel() + .5) * 2 / S - W / S, H / S - (yy.ravel() + .5) * 2 / S], 1); front = Rn.from_matrix(np.array([(1, 1, 0), (-1, 1, 0), (0, 0, 2 ** .5)]) / 2 ** .5)
    def view(v):
        f = np.exp(v[6]) * v[5]; Q = Rn.from_euler('zxy', [v[2], v[0], v[1]]) * front; return Q, np.array([v[3] / np.exp(v[6]), v[4] / np.exp(v[6]), -v[5]]), f
    def least(eye, d, h, k):
        """Along each ray, the least of F."""
        mid = -(eye * d).sum(-1); a, b = mid - 4 * u, mid + 4 * u
        for _ in range(16):
            p, q = a + (b - a) * .4, a + (b - a) * .6; w = F(eye + d * p[:, None], h, k) < F(eye + d * q[:, None], h, k); b = np.where(w, q, b); a = np.where(w, a, p)
        return F(eye + d * ((a + b) / 2)[:, None], h, k)
    def parts(v):
        Q, t, f = view(v); h, k, out = v[7], (v[8], v[10]), v[9]; g = np.sign(I) * np.where(np.abs(I) > top - .1, out, np.abs(I)); lo, hi = np.zeros(len(g)), np.full(len(g), 6 * u)
        for _ in range(22): z = (lo + hi) / 2; w = F(np.c_[g, z], h, k) < 1; lo = np.where(w, z, lo); hi = np.where(w, hi, z)
        p = Q.apply(np.c_[g, lo]) + t; a = np.linalg.norm(p[:, :2] / -p[:, 2:] * f - m, axis=1).mean() * S / 2 * K
        d = np.c_[ray / f, -np.ones(len(ray))]; d = Q.inv().apply(d / np.linalg.norm(d, axis=1, keepdims=True)); x = least(Q.inv().apply(-t), d, h, k); return a, np.abs(1 / (1 + np.exp(np.clip((x - 1) / .02, -40, 40))) - want).sum() / want.sum()
    cost = lambda v: (lambda a, b: a / 4 * .02 + b)(*parts(v)); mid = m.mean(0); sz = np.log(np.ptp(ray[want][:, 0]) / 2 / (2.6 * u))
    box = [(-.8, .8), (-.6, .6), (-.4, .4), (mid[0] - .3, mid[0] + .3), (mid[1] - .3, mid[1] + .3), (8 * u, 60 * u), (sz - .6, sz + .6), (1.1 * u, 2.6 * u), (1.8, 14), (top * .93, top * 1.07) if n > 4 else (.999, 1.001), (2 * u, 9 * u)]
    r = differential_evolution(cost, box, popsize=12, maxiter=400, tol=1e-6, seed=2, polish=False); r = minimize(cost, r.x, method='Nelder-Mead', options=dict(maxiter=3000, adaptive=True)); v = r.x; a, b = parts(v)
    print(f'{n}x{n}: marks off by {a:.1f} of 1000, area {b:.3f}; in layers: face height {v[7]:.3f} power {v[8]:.2f} ball {v[10]:.3f} outer cut {v[9]:.3f} (even {top}); height/half {v[7] / u / 2:.3f}; tilt, turn, roll', np.degrees(v[:3]).round(1), 'distance', round(v[5] / u, 1)); draw(n, v, view(v), f'{HERE}/../../fit-out/gridmods/dome-{n}.png')
def draw(n, v, cam, path):
    photo, *_ = JOBS[n]; im = cv2.imread(PH + photo); H, W = im.shape[:2]; S = max(W, H); u = n / 4; h, k, out = v[7], (v[8], v[10]), v[9]; Q, t, f = cam; eye = Q.inv().apply(-t); yy, xx = np.mgrid[0:H, 0:W]; d = np.stack([((xx + .5) * 2 / S - W / S) / f, (H / S - (yy + .5) * 2 / S) / f, -np.ones(xx.shape)], -1).reshape(-1, 3); d = Q.inv().apply(d); d /= np.linalg.norm(d, axis=1, keepdims=True)
    mid = -(d @ eye); a, b = mid - 4 * u, mid + 4 * u
    for _ in range(24): p, q = a + (b - a) * .4, a + (b - a) * .6; w = F(eye + d * p[:, None], h, k) < F(eye + d * q[:, None], h, k); b = np.where(w, q, b); a = np.where(w, a, p)
    s = (a + b) / 2; hit = F(eye + d * s[:, None], h, k) < 1; lo, hi = s - 6 * u, s
    for _ in range(26): z = (lo + hi) / 2; w = F(eye + d * z[:, None], h, k) < 1; hi = np.where(w, z, hi); lo = np.where(w, lo, z)
    P = eye + d * hi[:, None]; top = (n + 1) // 2 - 1 + (n % 2) * .5; g = np.arange(-top, top + .1); g[0], g[-1] = -out, out; cell = sum((P[:, a, None] > g).sum(1) * 40 ** a for a in range(3)) * 5 + (P @ N.T).argmax(1); cell = np.where(hit, cell, -1).reshape(xx.shape)
    e = np.zeros(xx.shape, bool); e[:, 1:] |= cell[:, 1:] != cell[:, :-1]; e[1:] |= cell[1:] != cell[:-1]; im[e] = (255, 0, 255); cv2.imwrite(path, im[60:, W // 2:])
if __name__ == '__main__':
    for a in sys.argv[1:] or JOBS: solve(int(a))
