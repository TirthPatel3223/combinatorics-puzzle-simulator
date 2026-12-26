"""Border and corner radius of the stickers, one pair for each kind of piece, fitted on two photos only; the cuts stay at 1/2.
  python tools/eto/fitlook.py [photo photo]   -> fit-out/edgeturn/look.json   (needs layover/layover.json for the first cameras)
Turn by turn: a camera for each photo with the stickers as they are, then the eight sizes with the cameras as they are.
Only the faces seen at less than 60 degrees count for the sizes."""
import json, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
import common, fitpoints as F
from common import fit, layover as L
MM = 68 / 2 ** .5; KINDS = ['corner', 'wing', 'flat', 'centre']; GAP = .3
def kind(q):
    a = fit.proto.area(q); return 'corner' if len(q) == 4 else 'centre' if a > .15 else 'flat' if a > .05 else 'wing'
def cells():
    """Every sticker's cell with the half gap taken off its cut sides, as the app draws the plastic."""
    out = []
    for t, q, n in F.model(.5):
        side = [0 if np.any(np.maximum(abs(q[j]), abs(q[(j + 1) % len(q)])) < 1e-6) else GAP / 2 / MM for j in range(len(q))]
        out.append((t, kind(q), fit.inset(q, side), n))
    return out
CELLS = cells(); T = np.linspace(0, 2 * np.pi, 17)[:-1]
def mesh(look):
    """layover.Mesh of the app's export with the stickers redrawn: look = border and radius in mm for each kind."""
    m = L.Mesh.__new__(L.Mesh); m.__dict__.update(BASE.__dict__); m.st = []
    for f, k, q, n in CELLS:
        b, r = np.array(look[k]) / MM; core = fit.inset(q, b + r)
        if core is None: continue
        u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u); P = (core[:, None] + r * (np.cos(T)[:, None] * u + np.sin(T)[:, None] * w)).reshape(-1, 3)
        h = cv2.convexHull(np.stack([P @ u, P @ w], 1).astype(np.float32), returnPoints=False)[:, 0]
        m.st.append(dict(face=int(np.argmax(m.n @ n)), family=k, at=P[h]))
    m.pts = np.concatenate([s['at'] for s in m.st]); m.cut = np.cumsum([0] + [len(s['at']) for s in m.st]); return m
BASE = L.Mesh(json.load(open(f'{fit.WORK}/mesh-eto.json'))['right'])
def camera(a):
    k, x, look = a; _, _, mask = L.load(k); x, f = L.refine(mesh(look), mask, np.array(x), [], not L.PHOTOS[k].get('hull')); x[6] = abs(x[6]); return x.tolist()
def targets(k, x):
    _, _, mask = L.load(k); fm, f = L.face_map(BASE, x, mask.shape); see = np.isin(fm, np.nonzero(f > .5)[0] + 1); return mask, see, fit.soft(mask, 1.)[0]
def loss(look, cams, tg):
    m = mesh(look); s = 0
    for k, x in cams.items():
        mask, see, t = tg[k]; a = fit.soft(L.render(m, x, mask.shape), 1.)[0]; s += ((a - t) ** 2)[see].mean() / len(cams)
    return s
def sizes(look, cams):
    tg = {k: targets(k, x) for k, x in cams.items()}; v = {k: list(p) for k, p in look.items()}
    for step in (.3, .1):
        for k in KINDS:
            f = lambda p: loss({**v, k: p}, cams, tg) if p[0] > .3 and .15 < p[1] < 4 else 9.
            r = minimize(f, v[k], method='Nelder-Mead', options=dict(initial_simplex=np.array(v[k]) + step * np.array([[0, 0], [1, 0], [0, 1]]), xatol=.01, fatol=1e-8, maxiter=80)); v[k] = [float(z) for z in r.x]
    return v, loss(v, cams, tg)
if __name__ == '__main__':
    ks = sys.argv[1:] or ['shop', 'mus9']; P = json.load(open(f'{fit.WORK}/layover/layover.json')); cams = {k: P[k]['right']['x'] for k in ks}; look = {k: [1.45, 1.0] for k in KINDS}
    with ProcessPoolExecutor(2) as ex:
        for r in range(5):
            look, f = sizes(look, cams); print(r, round(f, 5), {k: [round(z, 2) for z in p] for k, p in look.items()}, flush=True)
            json.dump(dict(look=look, cams=cams, photos=ks), open(f'{fit.WORK}/look.json', 'w'))
            if r < 4: cams = dict(zip(ks, ex.map(camera, [(k, cams[k], look) for k in ks])))
        # each photo alone, to see how far they agree
        for k in ks: print(k, 'alone', {a: [round(z, 2) for z in b] for a, b in sizes(look, {k: cams[k]})[0].items()}, flush=True)
