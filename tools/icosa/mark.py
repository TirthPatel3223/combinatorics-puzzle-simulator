"""Pose from corners marked by hand, then the cuts:  python tools/icosa/mark.py <photo key> [n]
MARKS[key] = [(kind, neighbours..)] : centre axis first, then its neighbours in order, clockwise as seen, as pixels of the (cropped) photo."""
import sys, json, os; sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, torch, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
import models, fit as FT
from geom import V, F, E, unit
def ring(c, L, k, start):
    """The k axes of list L nearest to c, clockwise seen from outside, starting from the one nearest to `start`."""
    n = sorted(L, key=lambda x: -(x @ c) if x @ c < .9999 else 9)[:k]; u = unit(np.cross([.31, .2, .93], c)); w = np.cross(c, u)
    a = sorted(n, key=lambda x: -np.arctan2(x @ w, x @ u)); i = max(range(k), key=lambda i: a[i] @ start); return a[i:] + a[:i]
MARKS = {}
def mark(key, pts, px): MARKS[key] = (pts, models.CROPS[key](px))
_v = V[0]; _f = ring(_v, F, 5, F[0]); _w = ring(_v, V, 5, unit(_f[0] + _f[1]))
mark('hexe2', [_v * .974, *_f, *[w * .974 for w in _w]], [(430, 370), (240, 165), (590, 140), (725, 440), (455, 690), (145, 505), (410, 47), (795, 270), (703, 742), (215, 768), (48, 330)])
_e = ring(_v, E, 5, E[0]); _f2 = ring(_v, F, 5, unit(_e[0] + _e[1])); _tv, _tf, _te, _ = np.array(models.TID) / models.TID[1]
_ten = [*[e * _te for e in _e], *_f2]
_out = [min((e for e in E if e @ f > .9), key=lambda e: e @ _v) * _te for f in _f2]   # the squares beyond the hexagons
mark('tid1', _ten + _out, [(495, 122), (765, 310), (655, 615), (320, 620), (228, 312), (690, 155), (805, 500), (490, 705), (190, 480), (310, 155), (760, 95), (915, 550), (490, 872), (68, 565), (235, 105)])
mark('voidtid1', [*_ten[:5], *_out], [(335, 190), (660, 210), (755, 535), (470, 715), (205, 490), (525, 25), (920, 350), (730, 835), (193, 795), (85, 295)])
_a, _b, _c = ring(F[0], V, 3, V[0]); _d = next(v for v in V if v @ _a > .4 and v @ _c > .4 and v @ _b < .4); _t = lambda a, b: (2 * a + b) / 3 * models.R_V
mark('voidtutt1', [_t(*p) for p in ((_a, _b), (_b, _a), (_b, _c), (_c, _b), (_c, _a), (_a, _c), (_c, _d), (_d, _c), (_d, _a), (_a, _d))], [(530, 225), (765, 215), (903, 400), (835, 625), (600, 655), (447, 455), (520, 865), (285, 865), (145, 680), (205, 475)])
def pose(P, px, seeds=60):
    """Least squares camera for 3D points P at pixels px: q (w x y z), [cx, cy, s, D, sa, sb]."""
    c = px.mean(0); s = np.linalg.norm(px - c, axis=1).max() / np.linalg.norm(P - P.mean(0), axis=1).max(); best = None; rng = np.random.default_rng(0)
    def proj(x):
        X = P @ Rot.from_rotvec(x[:3]).as_matrix().T; cx, cy, sc, iD, sa, sb = x[3], x[4], np.exp(x[5]), x[6], x[7], x[8]; k = 1 - X[:, 2] * iD
        return np.stack([cx + sc * ((X[:, 0] + sa / max(iD, 1e-6)) / k - sa / max(iD, 1e-6)), cy - sc * ((X[:, 1] + sb / max(iD, 1e-6)) / k - sb / max(iD, 1e-6))], 1)
    f = lambda x: np.concatenate([(proj(x) - px).ravel() / s * 100, [x[7] * 3, x[8] * 3, (x[6] - .1) * 5]])
    for r in Rot.random(seeds, random_state=0).as_rotvec():
        z = least_squares(f, np.r_[r, c, np.log(s), .1, 0, 0], x_scale=np.r_[1, 1, 1, s, s, 1, .1, .1, .1], bounds=(np.r_[[-9] * 3, [-1e4] * 2, 0, .005, -.6, -.6], np.r_[[9] * 3, [1e4] * 2, 12, .45, .6, .6]), max_nfev=60)
        if best is None or z.cost < best.cost: best = z
    x = best.x; q = Rot.from_rotvec(x[:3]).as_quat(); return np.r_[q[3], q[:3]], np.r_[x[3], x[4], np.exp(x[5]), 1 / x[6], x[7], x[8]], np.abs(proj(x) - px).max(1)
START = {}
def sweep(key, n=3000):
    p, img = FT.load(key); P, px = MARKS[key]; q, cam, err = pose(np.array(P, float), np.array(px, float)); print(key, 'marks off by', np.round(err, 1), 'cam', np.round(cam, 3), flush=True)
    m = models.MODELS[p['model']]; sc = FT.Scene(m); mask, _ = FT.silhouette(img, p); names = sc.names; T = models.T; DEV = models.DEV
    im, I, xy, s = FT.small(img, 130); st = T(cv2.resize(mask.astype(np.float32), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_AREA).ravel()); bg = T([1., 1., 1.])
    lo, hi = [T([m.params[a][i] for a in names]) for i in (0, 1)]; u = torch.quasirandom.SobolEngine(len(names), seed=2).draw(n).to(DEV); th = lo + u * (hi - lo); L = []
    if key in START: th = T([START[key][a] for a in names]) + (u - .5) * (hi - lo) * .25
    b = max(4, int(3e7 / (len(xy) * m.width)))
    w = T([m.w]); q0, c0 = T(q)[None], T(cam)[None]
    with torch.no_grad():
        for i in range(0, n, b): t = th[i:i + b]; k = len(t); L.append(sc.loss(q0.expand(k, -1), c0.expand(k, -1), xy, t, w.expand(k, -1), I, 1.2 / s, bg, sil_t=st))
    L = torch.cat(L); best = [dict(q=q.tolist(), cam=cam.tolist(), th=dict(zip(names, th[i].tolist())), w=list(m.w)) for i in L.argsort()[:3]]; return best, L.min().item()
START['voidtid1'] = dict(af=.319, wf=.474, av=.501, wv=.606, ae=.262, we=.283); START['voidtutt1'] = dict(p=1.0267, wf=.4107, tf=-.4281, wv=.7953, tv=.4224)
def again(key, frm):
    r = FT.fit(key, start=json.load(open(f'fit-out/icosa/{frm}.json'))); print(f"{key} loss {r['loss']:.5f} dice {r['dice']} all {r['all']} cam", np.round(r['cam'], 2), 'w', np.round(r['w'], 4), {k: round(v, 4) for k, v in r['th'].items()}, flush=True)
if __name__ == '__main__' and '--from' in sys.argv: again(sys.argv[1], sys.argv[3]); sys.exit()
if __name__ == '__main__':
    best, l = sweep(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 3000); print('sweep', round(l, 4), {k: round(v, 3) for k, v in best[0]['th'].items()}, flush=True)
    r = FT.fit(sys.argv[1], start=best[0]); print(f"{sys.argv[1]} loss {r['loss']:.5f} dice {r['dice']} all {r['all']} cam", np.round(r['cam'], 2), 'w', np.round(r['w'], 4), {k: round(v, 4) for k, v in r['th'].items()})
