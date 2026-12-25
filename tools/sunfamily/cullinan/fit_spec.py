"""The last word on LEAN, SIDE and POLE in src/sunfamily/specs/cullinan.ts: move the app's own stickers with
their faces, together with a camera per photo, until their outlines lie on the photos' sticker edges.
  python tools/sunfamily/cullinan/fit_spec.py      (after the export of layover.py)"""
import json, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
import layover as L

F = L.MESH['right']['faces']; N0 = np.array([f['n'] for f in F]); D0 = np.array([f['d'] for f in F])
SPEC = np.array([np.degrees(np.arcsin(N0[1, 1])), D0[1], D0[0]])

def moved(X, face, g):
    """Points on their faces, after the faces have moved to lean, side, pole = g."""
    out = X.copy()
    for f in range(12):
        m = face == f
        if f in (0, 11): out[m] = X[m] + N0[f] * (g[2] - D0[f]); continue
        n = N0[f]; ax = np.cross(n, [0, 1, 0]); ax /= np.linalg.norm(ax); up = np.sign(n[1])
        R = Rot.from_rotvec(ax * np.radians(g[0] - SPEC[0]) * up).as_matrix(); out[m] = (X[m] - n * D0[f]) @ R.T + R @ n * g[1]
    return out

def scene(g):
    st = [dict(s) for s in L.MESH['right']['positions'][''] if s['kind'] != 'hollow']; sc = L.Scene(st); face = np.array([s['color'] for s in st]); cut = np.cumsum([0] + [len(a) for a in sc.at])
    al = moved(np.concatenate(sc.at), np.repeat(face, [len(a) for a in sc.at]), g); sc.at = [al[a:b] for a, b in zip(cut, cut[1:])]; sc.mid = np.array([a.mean(0) for a in sc.at])
    sc.face = face[sc.own]; sc.base = sc.pts; sc.bn = sc.nrm; tip = moved(sc.base + .01 * sc.bn, sc.face, g); sc.pts = moved(sc.base, sc.face, g); sc.nrm = (tip - sc.pts) / .01
    z = np.array([[0, 0, 0]] * len(st), float); e = moved(sc.mid * 0 + np.array([N0[f] * D0[f] for f in face]), face, g); sc.n = np.array([(np.array(moved(np.array([N0[f] * (D0[f] + 1)]), np.array([f]), g))[0] - e[i]) for i, f in enumerate(face)]); return sc

def matches(sc, soft, p, cap=5):
    h, w = soft.shape; look = lambda q: L.map_coordinates(soft, [q[:, 1], q[:, 0]], order=1, mode='nearest')
    out, f = sc.draw(p, w, h); use = f[sc.own] > .25; q = L.project(p, sc.pts, w, h); d = L.project(p, sc.pts + .01 * sc.nrm, w, h) - q; l = np.linalg.norm(d, axis=1); u = d / np.maximum(l, 1e-9)[:, None]
    ins = np.round(q - 1.5 * u).astype(int); use &= (ins >= 0).all(1) & (ins[:, 0] < w) & (ins[:, 1] < h); use[use] &= out[ins[use, 1], ins[use, 0]] == sc.own[use] + 2
    i = np.nonzero(use)[0]; ts = np.arange(-cap, cap + .01, .5); prof = np.stack([look(q[i] + t * u[i]) for t in ts], 1); drop = prof[:, :-2] - prof[:, 2:]; j = (drop - .012 * np.abs(ts[1:-1])).argmax(1); good = drop[np.arange(len(j)), j] > .12
    i = i[good]; return i, q[i] + ts[1:-1][j[good]][:, None] * u[i], u[i]

def load(ph):
    img = cv2.imread(L.CONF['dir'] + ph['file']); a = b = 0
    if 'frame' in ph: a, b, c, d = ph['frame']; img = img[b:d, a:c]
    z = 1000 / max(img.shape); img = cv2.resize(img, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC); return cv2.GaussianBlur(L.sticker_mask(img, ph.get('dark', 60)).astype(np.float32), (0, 0), 1.2)

def fit(names, res, g, off0=0.):
    photos = [p for p in L.CONF['photos'] if p['name'] in names]; soft = [load(p) for p in photos]; cams = [np.array(res[p['name']]['right']['camera']) for p in photos]
    # last unknown: how much wider or narrower the real stickers are than the model's (px of outline, per unit)
    x = np.concatenate([g, [off0], *cams])
    for cap in (6, 5, 4, 4, 3, 3):
        sc = scene(x[:3]); ms = [matches(sc, s, x[4 + 7 * i:11 + 7 * i], cap) for i, s in enumerate(soft)]
        def one(i, g4, c):
            idx, goal, u = ms[i]; h, w = soft[i].shape; X = moved(sc.base[idx] + g4[3] * sc.bn[idx], sc.face[idx], g4); return np.einsum('ij,ij->i', L.project(c, X, w, h) - goal, u) / np.sqrt(len(idx)) * 40
        fun = lambda x: np.concatenate([one(i, x[:4], x[4 + 7 * i:11 + 7 * i]) for i in range(len(soft))])
        r = least_squares(fun, x, loss='soft_l1', f_scale=.5, x_scale=np.concatenate([[.3, .01, .01, .003], *[[.01, .01, .01, .02, .02, .3, 80]] * len(soft)])); x = r.x
    return x[:4], r.cost / len(soft)

if __name__ == '__main__':
    res = json.load(open(f'{L.OUT}/dice.json')); fitset = ['cubein-white', 'cubein-green-purple', 'cubein-grey', 'cubein-yellow', 'cubein-blue']
    print('spec now', SPEC); show = lambda t, r: print(f'{t:22} lean {r[0][0]:.2f} side {r[0][1]:.4f} pole {r[0][2]:.4f} sticker {r[0][3]:+.4f} cost {r[1]:.2f}', flush=True)
    r = fit(fitset, res, SPEC); show('five CubeIn photos', r)
    for n in fitset + ['cubicle', 'museum2', 'museum3']: show('  ' + n, fit([n], res, r[0][:3], r[0][3]))
