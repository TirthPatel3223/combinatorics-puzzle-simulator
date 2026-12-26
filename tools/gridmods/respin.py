"""Turns the camera of photos through a set of rotations and keeps the best: python tools/gridmods/respin.py quarter|half|all|behind|given key ...
quarter: about the upright axis; all: the 24 of a cube; beside: 14 degrees each way, for
cameras found by the outline alone; behind: the outline of a tetrahedron looks the same from the other side."""
import json, os, sys
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from scipy.spatial.transform import Rotation as Rn
from concurrent.futures import ProcessPoolExecutor
import layover as L
kind = sys.argv[1]; F = np.diag([1., 1, -1]); G = [q.as_matrix() for q in Rn.create_group('O')]
T = lambda *v: Rn.from_euler('xyz', v, degrees=True).as_matrix()
S = {'beside': [(T(a, b, c), np.eye(3)) for a in (-14, 0, 14) for b in (-14, 0, 14) for c in (-14, 0, 14)], 'quarter': [(np.eye(3), Rn.from_euler('y', 90 * i, degrees=True).as_matrix()) for i in range(4)], 'all': [(np.eye(3), g) for g in G], 'behind': [(np.eye(3), np.eye(3)), (F, np.array([[0, 1., 0], [1, 0, 0], [0, 0, 1]]))]}[kind]
def f(a):
    k, i = a; c = np.array(L.USE[k]['cam'], float); A, B = S[i]; c[:3] = Rn.from_matrix(A @ Rn.from_rotvec(c[:3]).as_matrix() @ B).as_rotvec(); L.USE[k] = {**L.USE[k], 'cam': c}; r = L.run((k, 'right', kind != 'behind'))[2]; return float(r['loss']), r['dice'], r.get('seam'), i, r['cam']
if __name__ == '__main__':
    P = HERE + '/layover.json'; U = json.load(open(P))
    with ProcessPoolExecutor(8) as ex:
        for k in sys.argv[2:]: g = sorted(ex.map(f, [(k, i) for i in range(len(S))]), key=lambda t: t[0]); print(k, [(round(x[0], 1), *x[1:4]) for x in g[:4]], flush=True); U[k]['cam'] = g[0][4]
    open(P, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
