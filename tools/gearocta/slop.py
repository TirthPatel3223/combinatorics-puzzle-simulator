"""Second pass of the shape fit, see slop_lib.py. Reads joint.json, writes shape2.json."""
import json, numpy as np
from scipy.optimize import minimize
from pose import OUT
import shape
from joint import unpack
from slop_lib import load, slips, total, dices
J = json.load(open(f'{OUT}/joint.json')); x = np.array(J['x']); ph = load(J['poses'])
for it in range(3):
    for q in ph: q.fitpose(shape.stickers(unpack(x)), (3, 1.2) if it == 0 else (1.2,)); q.targets()
    S = [slips(q, shape.stickers(unpack(x))) for q in ph]
    r = minimize(total, x, args=(S, ph), method='Nelder-Mead', options=dict(maxfev=260, initial_simplex=np.vstack([x] + [x * (1 + .04 * (np.arange(12) == j)) for j in range(12)]))); x = r.x
    print(it, round(r.fun, 4), np.round(x, 4).tolist(), dices(x, S, ph), flush=True)
    json.dump(dict(x=list(x), poses={q.name: dict(p=list(q.p), c=list(q.c)) for q in ph}), open(f'{OUT}/shape2.json', 'w'))
print('mean slip px', [np.round(np.abs(np.array(s)).mean((0, 1)), 1).tolist() for s in S])
