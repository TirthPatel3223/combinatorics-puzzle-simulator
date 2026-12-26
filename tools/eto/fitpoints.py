"""Fit camera, cut distance, border and sticker corners to photos by matching sticker outlines.
  python tools/eto/fitpoints.py [photo ...] [--fix a=0.5]   -> fit-out/edgeturn/points.json, points/<photo>.png
Every sticker of a photo is matched with the model's sticker nearest to it; the residuals are the distances of its
outline points from the model's outline, in pixels. The camera is the 9-number one of tools/octahedra/layover.py."""
import sys, json, os
import numpy as np, cv2
from scipy.optimize import least_squares
import common
from common import fit, layover as L
OUT = fit.WORK

def cells(a):
    m = fit.Model('eto', a=a); n = np.array([p[0] for p in m.solid], float); n /= np.linalg.norm(n, axis=1)[:, None]
    return [(t, np.array(q), n[t]) for t, q in m.polys], n
_memo = {}
def model(a):
    k = round(a, 6)
    if k not in _memo:
        if len(_memo) > 40: _memo.clear()
        # The slivers that appear when a is not 1/2 are the tips of the edge pieces, not stickers.
        _memo[k] = [(t, q, n) for t, q, n in cells(k)[0] if fit.proto.area(q) > .02]
        assert len(_memo[k]) == 104, len(_memo[k])
    return _memo[k]
def outline(q, n, m, r, step=14):
    """Outline of a sticker with border m and corners of radius r, as many points on every rounded corner."""
    s = fit.inset(q, m + r)
    if s is None: return None
    u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u); p = np.stack([s @ u, s @ w], 1); out = []
    if (p[1] - p[0])[0] * (p[2] - p[1])[1] < (p[1] - p[0])[1] * (p[2] - p[1])[0]: p = p[::-1]
    for i in range(len(p)):
        e0 = p[i] - p[i - 1]; e1 = p[(i + 1) % len(p)] - p[i]; a0 = np.arctan2(-e0[0], e0[1]); a1 = np.arctan2(-e1[0], e1[1])
        while a1 < a0: a1 += 2 * np.pi
        for t in np.linspace(a0, a1, 5): out.append(p[i] + r * np.array([np.cos(t), np.sin(t)]))
    o = np.array(out); return o[:, :1] * u + o[:, 1:] * w + n * (q[0] @ n)
def facing(ns, c):
    M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = ns @ M.T; eye = np.array([-c[7] / c[6], -c[8] / c[6], 1 / c[6]]); v = eye - N / np.sqrt(3); return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1)
def blobs(mask):
    n, lab, st, cen = cv2.connectedComponentsWithStats((mask == 2).astype(np.uint8), connectivity=4); out = []
    for i in range(1, n):
        if st[i, 4] < 60: continue
        x, y, w, h, area = st[i]
        if x <= 1 or y <= 1 or x + w >= mask.shape[1] - 1 or y + h >= mask.shape[0] - 1: continue
        cs, _ = cv2.findContours((lab[y:y + h, x:x + w] == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cs, key=len)[:, 0].astype(float) + [x, y]
        out.append(dict(c=cen[i], area=area, pts=c[::max(1, len(c) // 40)]))
    return out
def dist(p, poly):
    """Signed distance of points from a convex polygon's outline (+ outside)."""
    a, b = poly, np.roll(poly, -1, 0); d = b - a; l = np.maximum(1e-9, (d ** 2).sum(1)); t = np.clip(((p[:, None] - a) * d).sum(2) / l, 0, 1); q = a + t[..., None] * d
    r = np.linalg.norm(p[:, None] - q, axis=2).min(1); s = (d[:, 0] * (p[:, None, 1] - a[:, 1]) - d[:, 1] * (p[:, None, 0] - a[:, 0])); inside = (s >= 0).all(1) | (s <= 0).all(1); return np.where(inside, -r, r)
def match(B, a, m, r, c, minf=.3, tol=.35):
    """(blob, sticker) pairs that are each other's nearest and of similar size."""
    S = model(a); f = facing(np.array([n for _, _, n in S]), c); P = []
    for (t, q, n), g in zip(S, f):
        o = outline(q, n, m, r) if g > minf else None
        if o is None: P.append(None); continue
        z = L.project(o, c); P.append((z.mean(0), abs(cv2.contourArea(z.astype(np.float32)))))
    idx = [i for i, p in enumerate(P) if p]; C = np.array([P[i][0] for i in idx]); out = []
    bc = np.array([b['pts'].mean(0) for b in B])
    for k, b in enumerate(B):
        d = np.linalg.norm(C - bc[k], axis=1); j = int(d.argmin()); i = idx[j]
        if np.linalg.norm(bc - C[j], axis=1).argmin() == k and d[j] < tol * np.sqrt(P[i][1]) and .5 < b['area'] / P[i][1] < 2: out.append((k, i))
    return out
def solve(B, x, pairs, free, prior=True):
    """x = 9 camera numbers, a, border, corner; `free`: which may change."""
    st = np.array([.02, .02, .02, 3, 3, 3, .02, .03, .03, .01, .003, .003]); ix = np.nonzero(free)[0]
    def res(d):
        y = x.copy(); y[ix] += d * st[ix]; S = model(y[9]); out = []
        for k, i in pairs:
            t, q, n = S[i]; o = outline(q, n, y[10], y[11])
            out.append(dist(B[k]['pts'], L.project(o, y)) / np.sqrt(len(B[k]['pts']) / 30) if o is not None else np.full(len(B[k]['pts']), 20.))
        out.append(np.array([y[7], y[8]]) * 6); return np.concatenate(out)
    lo = np.array([-9] * 3 + [-1e5] * 2 + [10, 1e-3, -1.5, -1.5, .4, .004, .004]); hi = np.array([9] * 3 + [1e5] * 2 + [1e5, .6, 1.5, 1.5, .6, .07, .05])
    r = least_squares(res, np.zeros(len(ix)), bounds=((lo - x)[ix] / st[ix] - 1e-9, (hi - x)[ix] / st[ix] + 1e-9), loss='soft_l1', f_scale=2, max_nfev=60); y = x.copy(); y[ix] += r.x * st[ix]; return y, res(r.x)[:-2]
CAM = np.array([1] * 9 + [0] * 3, bool)
def run(k, fixed=None):
    p, img, mask = L.load(k); B = blobs(mask); fixed = fixed or {}; best = None
    try: starts = [json.load(open(f'{OUT}/points.json'))[k]['x'][:9]]
    except Exception:
        starts = []
        try: starts.append(json.load(open(f'{OUT}/refit.json'))[k]['cam'])
        except Exception: pass
        starts += [[*c, 0, 0] for _, c in fit.init(fit.Model('eto'), mask, 6000)[:10]]
    for c in starts:
        x = np.array([*c, .5, .05, .02]); x[6] = np.clip(x[6], 2e-3, .5)
        for tol in (.8, .5, .35):
            pr = match(B, x[9], x[10], x[11], x, tol=tol)
            if len(pr) < 8: break
            x, z = solve(B, x, pr, CAM)
        pr = match(B, x[9], x[10], x[11], x); s = (len(pr), -np.abs(z).mean() if len(pr) >= 8 else -99)
        if best is None or s[0] - 2 * abs(s[1]) > best[0]: best = (s[0] - 2 * abs(s[1]), x)
    x = best[1]; free = CAM.copy(); free[9:] = [q not in fixed for q in ('a', 'border', 'corner')]
    for q, v in fixed.items(): x[9 + ('a', 'border', 'corner').index(q)] = v
    for _ in range(3): pr = match(B, x[9], x[10], x[11], x); x, z = solve(B, x, pr, free)
    ov = img.copy(); S = model(x[9])
    for k2, i in pr: cv2.polylines(ov, [np.round(L.project(outline(S[i][1], S[i][2], x[10], x[11]), x) * 8).astype(np.int32)], True, (255, 0, 255), 1, cv2.LINE_AA, 3)
    os.makedirs(f'{OUT}/points', exist_ok=True); cv2.imwrite(f'{OUT}/points/{k}.png', ov)
    return dict(x=x.tolist(), px=max(img.shape), matched=len(pr), blobs=len(B), rms=float(np.sqrt((z ** 2).mean())), mean=float(np.abs(z).mean()), scale=float(x[5]))
if __name__ == '__main__':
    a = sys.argv[1:]; fixed = {}
    if '--fix' in a: i = a.index('--fix'); fixed = {q.split('=')[0]: float(q.split('=')[1]) for q in a[i + 1].split(',')}; del a[i:i + 2]
    path = f'{OUT}/points.json'; out = json.load(open(path)) if os.path.exists(path) else {}
    for k in a or L.USE:
        r = run(k, fixed); out[k] = {**r} if not fixed else out.get(k, r); x = r['x']
        print(f"{k:6} {r['matched']}/{r['blobs']} stickers, rms {r['rms']:.2f} px of {r['scale']:.0f} px per unit; cut {x[9]:.4f} border {x[10]:.4f} corner {x[11]:.4f}", flush=True)
    json.dump(out, open(path, 'w'), indent=1)
