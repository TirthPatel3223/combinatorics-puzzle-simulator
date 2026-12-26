"""Where are the cuts? Fits camera and cut distance to the middles of the grooves on photos.
  python tools/eto/fitgrooves.py [photo ...]     -> fit-out/edgeturn/grooves.json, grooves/<photo>.png
The middle of a groove is where the two nearest stickers are equally far away. Lines on the model: the octahedron's
edges and the traces of the planes. Three fits: the cut at 1/2, the cut free, and two separate distances for the two
kinds of trace one plane leaves (between two edge middles; from an edge middle to a quarter point), which agree
only if the cut really is one flat plane."""
import sys, json, os
import numpy as np, cv2
from scipy.optimize import least_squares
import common
from common import fit, layover as L
OUT = fit.WORK
CORNER = [np.array(s, float) for s in [(1, 1, 1), (-1, 1, 1), (1, 1, -1), (-1, 1, -1), (1, -1, 1), (-1, -1, 1), (1, -1, -1), (-1, -1, -1)]]
def lines(a, b):
    """Segments per face: a = distance of the cuts seen between edge middles, b = of the ones that end at quarter points."""
    out = []
    for f, s in enumerate(CORNER):
        V = np.diag(s)
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3; out.append((f, V[i], V[j], 'edge'))
            # x_i + x_j = a: cuts the edges i-k and j-k
            p = V[i] * a + V[k] * (1 - a); q = V[j] * a + V[k] * (1 - a); out.append((f, p, q, 'middle'))
            for u, w in ((i, j), (j, i)):   # x_u - x_w = b on this face, from the edge u-v (v the third) to the edge u-w
                v = 3 - u - w; out.append((f, V[u] * b + V[v] * (1 - b), V[u] * (1 + b) / 2 + V[w] * (1 - b) / 2, 'corner'))
    return out
def ridge(mask):
    """Pixels half way between two stickers, with the two stickers' numbers."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((mask == 2).astype(np.uint8), connectivity=4); src = np.ones(mask.shape, np.uint8)
    for i in range(1, n):
        if st[i, 4] >= 60: src[lab == i] = 0
    d, near = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); t = np.zeros(near.max() + 1, int); t[near[src == 0]] = lab[src == 0]; own = t[near]; pts = {}
    ys, xs = np.nonzero((mask == 1) & (d < .03 * max(mask.shape)) & ((own != np.roll(own, 1, 1)) | (own != np.roll(own, 1, 0))))
    for y, x in zip(ys, xs):
        for q in (own[y, x - 1], own[y - 1, x]):
            if q != own[y, x]: pts.setdefault(tuple(sorted((int(q), int(own[y, x])))), []).append((x - .5, y - .5) if q == own[y, x - 1] else (x, y - .5)); break
    return {k: np.array(v)[::max(1, len(v) // 30)] for k, v in pts.items() if len(v) >= 12}
def facing(c):
    ns = np.array(CORNER) / np.sqrt(3); M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = ns @ M.T; eye = np.array([-c[7] / c[6], -c[8] / c[6], 1 / c[6]]); v = eye - N / np.sqrt(3); return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1)
def segs(x, minf=.2):
    f = facing(x); S = [s for s in lines(x[9], x[10]) if f[s[0]] > minf]; P = L.project(np.array([p for s in S for p in s[1:3]]), x).reshape(-1, 2, 2); return S, P
def perp(p, P):
    a, d = P[:, 0], P[:, 1] - P[:, 0]; l = (d ** 2).sum(1); t = np.clip(((p[:, None] - a) * d).sum(2) / l, 0, 1); return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2)
def solve(R, x, free, scale):
    st = np.array([.02, .02, .02, 3, 3, 3, .02, .03, .03, .01, .01]); ix = np.nonzero(free)[0]; same = not free[10]
    def full(d): y = x.copy(); y[ix] += d * st[ix]; y[10] = y[9] if same else y[10]; return y
    S, P = segs(x); own = {k: int(np.median(perp(p, P), axis=0).argmin()) for k, p in R.items()}; keep = [k for k, p in R.items() if np.median(perp(p, P)[:, own[k]]) < 3 * scale]
    names = [S[own[k]][:1] + tuple(np.round(S[own[k]][1] + S[own[k]][2], 1)) for k in keep]; idx = [own[k] for k in keep]; all_ = lines(x[9], x[10]); f = facing(x); vis = [i for i, s in enumerate(all_) if f[s[0]] > .2]; glob = [vis[i] for i in idx]
    def res(d, raw=False):
        y = full(d); A = lines(y[9], y[10]); out = []
        for k, g in zip(keep, glob):
            P = L.project(np.array(A[g][1:3]), y); e = P[1] - P[0]; e = e / np.linalg.norm(e); q = R[k] - P[0]; s = e[0] * q[:, 1] - e[1] * q[:, 0]; out.append(s if raw else s / np.sqrt(len(s) / 20))
        return out if raw else np.r_[np.concatenate(out), y[7] * 6, y[8] * 6]
    lo = np.array([-9] * 3 + [-1e5] * 2 + [10, 1e-3, -1.5, -1.5, .35, .35]); hi = np.array([9] * 3 + [1e5] * 3 + [.6, 1.5, 1.5, .65, .65])
    r = least_squares(res, np.zeros(len(ix)), bounds=((lo - x)[ix] / st[ix] - 1e-9, (hi - x)[ix] / st[ix] + 1e-9), loss='soft_l1', f_scale=scale); y = full(r.x); return y, res(r.x, True), glob, keep
CAM = np.array([1] * 9 + [0, 0], bool)
AX = dict(U=(0, 1, 0), D=(0, -1, 0), F=(0, 0, 1), B=(0, 0, -1), R=(1, 0, 0), L=(-1, 0, 0))
def from_marks(m):
    """Camera from a few corners and edge middles picked by hand (photos.json, pixels of the 900 px crop); only a start."""
    X = np.array([np.mean([AX[c] for c in k], 0) for k in m], float); u = np.array(list(m.values()), float); best = None; rng = np.random.default_rng(0)
    for _ in range(40):
        r = least_squares(lambda y: np.r_[(L.project(X, y) - u).ravel(), y[7:9] * 20], [*rng.normal(size=3) * 1.5, *u.mean(0), 450, .15, 0, 0], loss='soft_l1', f_scale=8)
        if .01 < r.x[6] < .5 and (best is None or r.cost < best.cost): best = r
    return best.x
def run(k):
    p, img, mask = L.load(k); R = ridge(mask); starts = [from_marks(p['marks'])] if 'marks' in p else []
    for fn, key in () if starts else (('refit', 'cam'),):
        try: starts.append(json.load(open(f'{OUT}/{fn}.json'))[k][key][:9])
        except Exception: pass
    if not starts: starts = [[*c, 0, 0] for _, c in fit.init(fit.Model('eto'), mask, 6000)[:8]]
    best = None
    for c in starts:
        x = np.array([*c, .5, .5]); x[6] = np.clip(x[6], 2e-3, .5)
        try:
            for sc in (12, 6, 3, 2): x, z, _, keep = solve(R, x, CAM, sc)
        except Exception: continue
        v = np.median(np.abs(np.concatenate(z))) - .1 * len(keep)
        if best is None or v < best[0]: best = (v, x)
    x0 = best[1]; out = dict(px=max(img.shape), scale=float(x0[5]), stickers=len({i for q in R for i in q}))
    for name, extra in (('half', [0, 0]), ('free', [1, 0]), ('two', [1, 1])):
        fr = CAM.copy(); fr[9:] = extra; x = x0.copy()
        for _ in range(3): x, z, glob, keep = solve(R, x, fr, 2)
        out[name] = dict(x=x.tolist(), mean=float(np.mean([np.abs(q).mean() for q in z])), grooves=len(z))
    ov = img.copy(); S, P = segs(np.array(out['half']['x']))
    for q in P: cv2.polylines(ov, [np.round(q * 8).astype(np.int32)], False, (255, 0, 255), 1, cv2.LINE_AA, 3)
    for q in R.values():
        for a in q: cv2.circle(ov, tuple(np.round(a).astype(int)), 1, (255, 255, 0), -1)
    os.makedirs(f'{OUT}/grooves', exist_ok=True); cv2.imwrite(f'{OUT}/grooves/{k}.png', ov); return out
if __name__ == '__main__':
    path = f'{OUT}/grooves.json'; out = json.load(open(path)) if os.path.exists(path) else {}
    for k in sys.argv[1:] or L.USE:
        r = run(k); out[k] = r
        print(f"{k:6} {r['half']['grooves']} grooves, {r['scale']:.0f} px per unit; cut 1/2: mean {r['half']['mean']:.2f} px; free {r['free']['x'][9]:.4f}: {r['free']['mean']:.2f}; two {r['two']['x'][9]:.4f} {r['two']['x'][10]:.4f}: {r['two']['mean']:.2f}", flush=True)
        json.dump(out, open(path, 'w'), indent=1)
