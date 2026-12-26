"""Fine-tunes a cut on unwarped faces: the numbers whose lines run along the darkest pixels.  python tools/icosa/refine.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from flat import *; from geom import R_V
from scipy.optimize import minimize
def lines(img, P, funcs, inside):
    """Mean brightness along the zero lines (3 pixels wide) inside the face."""
    tot = n = 0; g = cv2.GaussianBlur(img, (0, 0), 1.6).astype(float); px = np.linalg.norm(P[0, 1] - P[0, 0])
    for f in funcs:
        d = f(P); gy, gx = np.gradient(d, px); d = d / np.maximum(np.hypot(gx, gy), 1e-6); w = np.exp(-(d / px / 1.5) ** 2) * inside; tot += (w * g).sum(); n += w.sum()
    return tot / n
def refine(keys, kind, funcs, x0, mask, size=1.1, step=.02, N=300):
    ims = [flat(k, kind, size, N) for k in keys]; res = []
    for (img, P), k in zip(ims, keys):
        m = mask(P); g = lambda x: lines(img, P, funcs(x), m); r = min((minimize(g, x0 + d, method='Nelder-Mead', options=dict(xatol=1e-4, fatol=1e-3, initial_simplex=np.array([x0 + d] + [x0 + d + step * np.eye(len(x0))[i] for i in range(len(x0))]))) for d in (np.zeros(len(x0)),)), key=lambda r: r.fun)
        print(k, 'start', round(g(x0), 1), 'best', round(r.fun, 1), np.round(r.x, 4), flush=True); res.append(r.x)
    return ims, res
n = F[0]; corners = [v for v in V if v @ n > .7]; mids = [e for e in E if e @ n > .9]; H = 1.32317 * 3 ** .5 / 2
def face(P): u = np.min([((P - e / (e @ n)) @ unit(n - e / (e @ n))) for e in mids], 0); far = np.min([np.linalg.norm(P - v * R_V, axis=-1) for v in corners], 0); return (u > .03) & (far > .22)
if __name__ == '__main__':
    near = [a for a in E if a @ n > .75]; ec = lambda x: [cone(a, x[0], x[1]) for a in near]
    e0 = E[0]; ne = [a for a in E if .3 < a @ e0 < .99]
    def rhomb(P): d = np.min([1 - (P @ a) for a in ne if a @ e0 > .8], 0); far = np.min([np.linalg.norm(P - v / (v @ e0), axis=-1) for v in V if v @ e0 > .8], 0); return (d > .015) & (far > .2)
    ball = lambda a, c, r: lambda P: np.sqrt((P * P).sum(-1) - 2 * c * (P @ a) + c * c) - r
    fn = [a for a in F if a @ n > -.5]
    for key in sys.argv[1:]:
        th = json.load(open(f'fit-out/icosa/{key}.json'))['th']; x0 = np.array(list(th.values())[:2])
        if key.startswith('xj'): refine([key], 'E', lambda x: [cone(a, x[0], x[1]) for a in ne], x0, rhomb, size=.72)
        elif 'c' in th: refine([key], 'F', lambda x: [ball(a, x[0], x[1]) for a in fn], x0, face)
        else: refine([key], 'F', ec, x0, face)
