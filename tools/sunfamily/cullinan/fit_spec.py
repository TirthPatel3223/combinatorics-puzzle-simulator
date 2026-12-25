"""Check of the solid in src/sunfamily/specs/cullinan.ts with the app's own stickers: lean, side distance and
pole distance are freed together with a camera per photo, and the middles of all stickers pulled onto the
middles of the sticker regions in the photos. Needs mesh.json and layover.json, so first
  MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/export
  python tools/sunfamily/layover.py cullinan
then
  python tools/sunfamily/cullinan/fit_spec.py"""
import json, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
sys.argv = ['layover.py', 'cullinan', '-']            # import the shared tool without running it on a photo
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import layover as L

F = L.MESH['right']['faces']; N0 = np.array([f['n'] for f in F]); D0 = np.array([f['d'] for f in F])
SPEC = np.array([np.degrees(np.arcsin(N0[1, 1])), D0[1], D0[0]]); UNIT = np.array([.01, .01, .01, 3, 3, 3, .02, .02, .02])

def moved(X, face, g):
    """Points on their faces, after the faces have moved to lean, side, pole = g."""
    out = X.copy()
    for f in range(12):
        m = face == f; n = N0[f]
        if f in (0, 11): out[m] = X[m] + n * (g[2] - D0[f]); continue
        ax = np.cross(n, [0, 1, 0]); ax /= np.linalg.norm(ax)
        R = Rot.from_rotvec(ax * np.radians(g[0] - SPEC[0]) * np.sign(n[1])).as_matrix(); out[m] = (X[m] - n * D0[f]) @ R.T + R @ n * g[1]
    return out

def photo(p):
    img = cv2.imread(L.CONF['dir'] + p['file']); a, b, c, d = p['crop']; img = img[b:d, a:c]; z = L.SIZE / max(img.shape)
    return L.spots(L.sticker_mask(cv2.resize(img, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC), p.get('dark', 60)))

SC = L.Scene([s for s in L.MESH['right']['positions'][''] if s['kind'] != 'hollow'])
FACE = np.array([s['color'] for s in SC.st]); OWN = np.repeat(FACE, np.diff(SC.cut)); BASE = SC.pts.copy()

def mids(g, c, ids): SC.pts = moved(BASE, OWN, g); return L.middles(SC, c, ids)

def fit(names, g):
    ph = [p for p in L.CONF['photos'] if p['name'] in names]; S = [photo(p) for p in ph]; res = json.load(open(f'{L.OUT}/layover.json')); K = len(ph)
    x = np.concatenate([g, *[res[p['name']]['right']['camera'] for p in ph]]); unit = np.concatenate([[.5, .01, .01], np.tile(UNIT, K)])
    for reach in (20, 14, 10, 10, 8, 8):
        pairs = []
        for i, (P, A) in enumerate(S):
            c = x[3 + 9 * i:12 + 9 * i]; see = np.nonzero(SC.facing(c)[0] > .3)[0]; m, a = mids(x[:3], c, see); d = np.linalg.norm(m[:, None] - P[None], axis=2) + 40 * np.abs(np.log(a[:, None] / A[None])); j = d.argmin(1); r = d.argmin(0)
            hit = [n for n in range(len(see)) if r[j[n]] == n and np.linalg.norm(m[n] - P[j[n]]) < reach and abs(np.log(a[n] / A[j[n]])) < .7]; pairs.append((see[hit], P[j[hit]]))
        fun = lambda e: np.concatenate([(mids((x + e * unit)[:3], (x + e * unit)[3 + 9 * i:12 + 9 * i], ids)[0] - T).ravel() for i, (ids, T) in enumerate(pairs)])
        r = least_squares(fun, np.zeros(len(x)), loss='soft_l1', f_scale=2.); x = x + r.x * unit
    v = np.linalg.inv(r.jac.T @ r.jac + 1e-9 * np.eye(len(x))); e = np.linalg.norm(fun(np.zeros(len(x))).reshape(-1, 2), axis=1)
    return x[:3], np.sqrt(np.diag(v)[:3] * 2 * r.cost / (len(r.fun) - len(x))) * unit[:3], float(np.median(e)), len(e)

if __name__ == '__main__':
    print('spec: lean, side, pole', SPEC); allp = [p['name'] for p in L.CONF['photos']]; shop = allp[:5]
    for t, n in [('five CubeIn photos', shop), ('all photos', allp), *[('  ' + k, [k]) for k in allp]]:
        g, s, e, k = fit(n, SPEC); print(f'{t:22} lean {g[0]:.2f} ± {s[0]:.2f}  side {g[1]:.4f} ± {s[1]:.4f}  pole {g[2]:.4f} ± {s[2]:.4f}  | {k} stickers, median {e:.2f} px of 900', flush=True)
