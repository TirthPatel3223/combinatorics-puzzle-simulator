"""Third photograph for the layover of the LanLan 4x4 Octahedron: the black puzzle in shop2, caught part way
through a turn. The cap round one corner (four white stickers) and the cap round the opposite corner (four
yellow ones) are each rigid, turned by some angle against each other about the axis through the two corners;
everything between them is on moving layers and is left out. Only those eight stickers are compared: the app's
final meshes, camera and the one angle fitted here, against the right model and the one with every cut 10%
further out.
  npx vitest run -c tools/octahedra/vitest.config.ts export -t lanlan-4x4     (writes mesh-lanlan4.json)
  python tools/octahedra/lanlan4_mid.py                  -> $OCTA_OUT/layover/lanlan4-mid.png, mid.json"""
import sys, os, json
import numpy as np, cv2
from scipy.optimize import minimize, least_squares
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit, layover as L

FILE = 'dev-assets/octa6/lanlan4/photos/shop2.jpg'
BOX = (slice(40, 560), slice(0, 500))
# A point inside each of the eight stickers, in the crop scaled to 900: white cap (end of the axis, two edges,
# middle triangle), then the yellow cap at the other end in the same order.
SEEDS = [(670, 193), (506, 255), (682, 386), (565, 370), (167, 714), (136, 534), (295, 677), (234, 562)]
A_CUT = .285

def load():
    img = cv2.imread(FILE)[BOX]; s = 900 / max(img.shape); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    mask = fit.photo_mask(img, 80); _, lab = cv2.connectedComponents((mask == 2).astype(np.uint8), connectivity=4)
    ids = [int(lab[y, x]) for x, y in SEEDS]; assert all(ids) and len(set(ids)) == 8, ids
    A = np.isin(lab, ids); at = np.array([np.argwhere(lab == i).mean(0)[::-1] for i in ids]); return img, A, at

def caps(m):
    """For every face of the mesh: its stickers as dict(kind, axes beyond the cut) -> number."""
    out = {}
    for i, s in enumerate(m.st):
        g = s['at'].mean(0); out.setdefault(s['face'], {})[tuple(np.nonzero(np.abs(g) > A_CUT)[0])] = i
    return out

def names_of(m, first):
    """Sticker numbers of the eight: the axis is x, the white face +++, the yellow one -++; `first` says which
    of the yellow face's two edge stickers is the first seed."""
    table = caps(m); face = lambda s: next(i for i in range(len(m.n)) if np.all(np.sign(m.n[i]) == s))
    w, y = table[face((1, 1, 1))], table[face((-1, 1, 1))]
    pick = lambda t, e: [t[(0,)], t[tuple(sorted((0, e)))], t[tuple(sorted((0, 3 - e)))], t[(0, 1, 2)]]
    return pick(w, 1) + pick(y, first)

def turned(m, names, angle):
    """All sticker points, with the yellow cap turned by `angle` about x."""
    c, s = np.cos(angle), np.sin(angle); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); P = m.pts.copy()
    for i in names[4:]: P[m.cut[i]:m.cut[i + 1]] = P[m.cut[i]:m.cut[i + 1]] @ R.T
    return P

def only(m, x, shape, names, stickers):
    """The listed stickers, drawn with camera x[:9] and the yellow cap turned by x[9]."""
    out = np.zeros(shape, np.uint8); p = L.project(turned(m, names, x[9]), x[:9])
    for i in stickers: L.fill(out, p[m.cut[i]:m.cut[i + 1]], 1)
    return out

def pose(m, at):
    """Camera, turn and naming from the eight stickers' middles."""
    mids = np.array([s['at'].mean(0) for s in m.st]); rng = np.random.default_rng(2); best = None
    centre = at.mean(0); spread = np.linalg.norm(at - centre, axis=1).mean()
    for first in (1, 2):
        names = names_of(m, first)
        def res(c):
            P = mids[names].copy(); a = c[7]; R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); P[4:] = P[4:] @ R.T
            return (L.project(P, [*c[:7], 0, 0]) - at).ravel()
        for _ in range(120):
            q = rng.normal(size=4); q /= np.linalg.norm(q); ang = 2 * np.arccos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * ang * (1 if q[0] > 0 else -1)
            c0 = [*v, *centre, spread / .45, .1, rng.uniform(-3, 3)]
            r = least_squares(res, c0, bounds=([-7, -7, -7, -900, -900, 50, 0, -7], [7, 7, 7, 1800, 1800, 2000, .6, 7]), max_nfev=200)
            c = [*r.x[:7], 0, 0]; f = L.facing(m, c)
            if f[m.st[names[0]]['face']] <= .05: continue
            if best is None or r.cost < best[0]: best = (r.cost, names, np.array([*c, r.x[7]]))
    return best

def refine(m, A, c, names, stickers):
    x = np.array(c, float); step = np.array([.05, .05, .05, 6, 6, 8, .06, .08, .08, .06])
    for sig, W in ((3, 300), (1.6, 450), (.9, 900), (.6, 900)):
        s = min(1, W / max(A.shape)); mk = cv2.resize(A.astype(np.uint8), None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST)
        t = cv2.GaussianBlur(mk.astype(np.float32), (0, 0), sig); px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8], y[9]]
        def f(d):
            y = x + d * step
            b = cv2.GaussianBlur(only(m, px(y), mk.shape, names, stickers).astype(np.float32), (0, 0), sig)
            return float(((b - t) ** 2).mean()) + .001 * max(0, abs(y[7]) - .5) + .001 * max(0, abs(y[8]) - .5) + .001 * max(0, abs(y[6]) - .5)
        for _ in range(2):
            n = len(x); r = minimize(f, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=900, xatol=.002, fatol=1e-10, adaptive=True)); x = x + r.x * step
    x[6] = abs(x[6]); return x

if __name__ == '__main__':
    d = json.load(open(f'{fit.WORK}/mesh-lanlan4.json')); img, A, at = load(); res = {}; pics = [img]
    right = L.Mesh(d['right']); cost, names, c0 = pose(right, at); print(f'middles: {(2 * cost / 8) ** .5:.1f} px rms, turn {np.degrees(c0[9]):.0f} deg')
    _, lab = cv2.connectedComponents(A.astype(np.uint8), connectivity=4); ids = [int(lab[y, x]) for x, y in SEEDS]
    for which in ('right', 'wrong'):
        m = L.Mesh(d[which]) if which == 'wrong' else right
        x = refine(m, A, c0, names, names); B = only(m, x, A.shape, names, names) > 0
        each = [round(L.dice(lab == k, only(m, x, A.shape, names, [i]) > 0), 3) for i, k in zip(names, ids)]
        res[which] = dict(x=x.tolist(), turn=round(float(np.degrees(x[9])), 1), dice=round(L.dice(A, B), 3), each=each)
        ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
        diff = np.zeros_like(img); diff[A & B] = (200, 200, 200); diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); pics += [ov, diff]
        print(f"{which}: dice {res[which]['dice']} turn {res[which]['turn']} per sticker {each}", flush=True)
    os.makedirs(f'{fit.WORK}/layover', exist_ok=True); cv2.imwrite(f'{fit.WORK}/layover/lanlan4-mid.png', np.hstack(pics))
    json.dump(res, open(f'{fit.WORK}/mid.json', 'w'), indent=1)
