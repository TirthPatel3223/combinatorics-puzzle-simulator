"""
The smallest change of the fitted outlines with which the gear train turns: the black bodies are the outlines moved
inwards by `trim`, and every moving gap must be at least `want`.      python loosen.py <in.json> <out.json> [trim] [want]
"""
import copy, json, multiprocessing as mp, os, sys, time
import numpy as np
os.environ.setdefault('OMP_NUM_THREADS', '1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from photos import OUT
from clearance import *  # noqa
import clearance
SIGN = -1
KEYS = [('gear', k) for k in ('tipR', 'tipA', 'tr', 'rootR', 'rootA')] + [('corner', k) for k in ('tx', 'ty', 'bx', 'by', 'cx', 'cy', 'dx', 'dy', 'ex', 'ey', 'v')] + [('base', k) for k in ('ax', 'ay', 'ab', 'bx', 'by')]
WIDE = dict(ab=6)
_protos = protos


def trimmed(K, trim):
    out = []
    for k, C, xy in _protos(K):
        p = Polygon(xy).buffer(0).buffer(-trim, quad_segs=6); p = max(p.geoms, key=lambda g: g.area) if hasattr(p, 'geoms') else p
        out.append((k, C, np.asarray(p.exterior.coords)[:-1]))
    return out


def gaps(K, trim, steps):
    clearance.protos = lambda q: trimmed(q, trim)
    return sweep(K, steps, SIGN)


def value(a):
    K, x, trim, want, steps = a; K = copy.deepcopy(K)
    for (p, k), d in zip(KEYS, x): K[p][k] += d * WIDE.get(k, 1)
    try: w = gaps(K, trim, steps)
    except Exception: return 1e3
    # a quarter turn of the layer is a full period of the train, so few angles are enough
    return float((x ** 2).sum() / .004 ** 2 + sum((max(want - d, 0) / .001) ** 2 for d, _ in w.values()) * 3)


if __name__ == '__main__':
    from search import Cma
    S = json.load(open(os.path.join(OUT, sys.argv[1]))); K = S['K']; trim, want = (float(v) for v in (sys.argv[3:] + ['.018', '.007'][len(sys.argv) - 3:])[:2]); t0 = time.time()
    clearance_steps = 107   # 360 / 106 degrees: with a period of 90 degrees these fall on 106 different places
    o = Cma(np.zeros(len(KEYS)), np.full(len(KEYS), .003), 24)
    with mp.Pool(12) as pool:
        while time.time() - t0 < 70: X = o.ask(); o.tell(X, np.array(pool.map(value, [(K, x, trim, want, clearance_steps) for x in X], chunksize=1)))
    print(o.t, 'generations, cost', round(o.best[0], 2)); print({f'{p}.{k}': round(d * WIDE.get(k, 1), 4) for (p, k), d in zip(KEYS, o.best[1])})
    for (p, k), d in zip(KEYS, o.best[1]): K[p][k] += d * WIDE.get(k, 1)
    print({k: (round(1000 * d, 1), round(t)) for k, (d, t) in sorted(gaps(K, trim, 721).items(), key=lambda q: q[1][0])}); json.dump(S, open(os.path.join(OUT, sys.argv[2]), 'w'), indent=1)
