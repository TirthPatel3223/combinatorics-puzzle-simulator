"""Flat model of Meffert's 4D8 and its fit: eight cut-off tips on an octahedron. All coloured faces lie in the planes
+-x+-y+-z = 1 (a stella octangula) and the caps in x+y+z = c. A tip stands on the base plate at x+y+z = b.
  python tools/octa/stella.py [photo ...]   -> fit-out/octa/fit.json, fit-out/octa/fit/<photo>.png"""
import sys, os, json, itertools
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
cv2.setNumThreads(1); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photo as P
SIGNS = [np.array(s, float) for s in itertools.product((1, -1), repeat=3)]
key = lambda n: int(np.argmax([s @ n for s in SIGNS]))
class Stella:
    """tips: per tip (direction, body points, [(face, family, outline)]). Each tip is convex; nearer ones hide farther ones."""
    def __init__(self, tips, core, planes):
        n = np.array([q[0] for q in planes], float); l = np.linalg.norm(n, axis=1); self.n = n / l[:, None]; self.d = np.array([q[1] for q in planes]) / l; self.tips = tips; self.core = np.array(core)
        self.st = [s for t in tips for s in t[2]]; self.R = max(np.linalg.norm(t[1], axis=1).max() for t in tips)
    def draw(self, c, shape, which=None, number=False):
        out = np.zeros(shape, np.uint8); f = P.facing(self.n, self.d, c); M = cv2.Rodrigues(np.array(c[:3], float))[0]; eye = np.array([-c[7], -c[8], 1.]) @ M
        hull = lambda q: cv2.convexHull(P.project(q, c).astype(np.float32))[:, 0]
        order = sorted(range(len(self.tips)), key=lambda i: self.tips[i][0] @ eye); done = False
        for i in order:
            u, body, st = self.tips[i]
            if not done and u @ eye > 0: P.fill(out, hull(self.core), 0 if number else 1); done = True
            P.fill(out, hull(body), 0 if number or which else 1)
            for s in st:
                if f[s[0]] > 0 and (which is None or which(s, f[s[0]])): P.fill(out, P.project(s[2], c), s[0] + 1 if number else 2)
        return out
def flat(b, c, border, corner, cap):
    tips = []; planes = [(s, 1.) for s in SIGNS]   # a cap's plane is parallel to its colour's face, further out
    for u in SIGNS:
        side = [u * np.where(np.arange(3) == i, -1, 1) for i in range(3)]   # normals of the three sides
        at = lambda i, h: np.linalg.solve(np.array([side[i], side[(i + 1) % 3], u]), np.array([1., 1., h]))   # corner of the tip at height h
        lo = [at(i, b) for i in range(3)]; hi = [at(i, c) for i in range(3)]; st = []
        def add(face, fam, q):
            s = P.inset(np.array(q), (cap if fam == 'cap' else border) + corner)
            if s is None: return
            n = SIGNS[face] / 3 ** .5; a = np.cross(n, [.3, .5, .81]); a /= np.linalg.norm(a); w = np.cross(n, a); off = s[0] @ n
            k = np.stack([s @ a, s @ w], 1); k = (k[:, None] + corner * P.RING[None]).reshape(-1, 2).astype(np.float32); h = cv2.convexHull(k)[:, 0]; st.append((face, fam, h[:, :1] * a + h[:, 1:] * w + n * off))
        add(key(u), 'cap', hi)
        for i in range(3): add(key(side[(i + 1) % 3]), 'side', [lo[i], lo[(i + 1) % 3], hi[(i + 1) % 3], hi[i]])
        tips.append((u, np.array(lo + hi), st))
    return Stella(tips, [s * e for s in (1, -1) for e in np.eye(3)], planes)
def job(k):
    p, img, mask = P.load(k); memo = {}
    def make(v):
        q = tuple(np.round(np.abs(v), 4))
        if q not in memo: memo[q] = flat(*q)
        return memo[q]
    x0 = [1.13, 2.22, .077, .03, .05]; base = make(x0); R = base.R; cam = np.array([.05, .05, .05, 6, 6, 6, .03 / R, .05, .05])
    old = json.load(open('fit-out/octa/fit.json')).get(k)
    if old: c = [(np.array(old['cam']), 0)]
    else: c = P.guess(base, mask, 5000, outline=0, keep=10)
    if not old: c = [P.refine(lambda _: base, q, cam, mask, outline=0, levels=((3, 120),), rounds=1) for q in c]
    c = sorted(c, key=lambda q: q[1]); best = None
    for q, _ in c[:3]:
        x, v = P.refine(make, [*q, *x0], np.array([*cam * .6, .03, .05, .012, .012, .015]), mask, outline=0, levels=((2, 240), (1.2, 480)), rounds=1)
        if best is None or v < best[1]: best = (x, v)
    x, v = best; m = make(x[9:]); r = P.render(m, x[:9], mask.shape); A, B = mask == 2, r == 2; fm, f = P.face_map(m, x[:9], mask.shape); see = np.isin(fm, np.nonzero(f > .5)[0] + 1)
    for i in range(8):
        w = cv2.erode((fm == i + 1).astype(np.uint8), np.ones((5, 5))) > 0
        if w.sum() > 60 and f[i] > .12: print(k, SIGNS[i].astype(int).tolist(), 'square %.2f' % f[i], 'rgb', np.median(img[w], 0)[::-1].astype(int).tolist())
    os.makedirs('fit-out/octa/fit', exist_ok=True); cv2.imwrite(f'fit-out/octa/fit/{k}.png', P.sheet(img, mask, r)); return k, dict(puzzle='4d8', cam=x[:9].tolist(), b=abs(x[9]), c=abs(x[10]), border=abs(x[11]), corner=abs(x[12]), cap=abs(x[13]), all=P.dice(A, B), square=P.dice(A & see, B & see))
if __name__ == '__main__':
    ks = sys.argv[1:] or ['8a', '8b', '8c', '8d']; out = json.load(open('fit-out/octa/fit.json'))
    with ProcessPoolExecutor(4) as ex:
        for k, r in ex.map(job, ks): out[k] = r; print(k, *[f'{q} {v:.4f}' for q, v in r.items() if isinstance(v, float)], flush=True)
    json.dump(out, open('fit-out/octa/fit.json', 'w'), indent=1)
