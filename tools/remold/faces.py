"""python tools/remold/faces.py <photo key>  Tries the twelve ways a tetrahedron can stand in the outline that layover.json has a camera for.
--save keeps the best, --show <n> draws the n-th to fit-out/remold/z.png."""
import sys, os, json, itertools, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import layover as L
key = sys.argv[1]; s2 = np.sqrt(2); T = np.array([[0, 1, 0], [-np.sqrt(6) / 3, -1 / 3, s2 / 3], [np.sqrt(6) / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
def one(a):
    i, cam = a; L.USE[key]['cam'] = cam; k, w, r, _ = L.run((key, 'right', False)); return i, r
if __name__ == '__main__':
    L.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4); jobs = []; c = np.array(L.USE[key]['cam'])
    for q in itertools.permutations(range(4)):
        M = T[list(q)].T @ np.linalg.pinv(T.T)
        if np.linalg.det(M) > 0: jobs.append((q, [*(Rn.from_rotvec(c[:3]) * Rn.from_matrix(M)).as_rotvec(), *c[3:]]))
    with ProcessPoolExecutor(6) as ex: got = sorted(ex.map(one, jobs), key=lambda t: t[1]['loss'])
    for q, r in got: print(q, r['dice'], r['loss'])
    if '--save' in sys.argv:
        U = json.load(open(HERE + '/layover.json')); U[key]['cam'] = got[0][1]['cam']; open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(a)}: {json.dumps(b)}' for a, b in U.items()) + '\n}\n')
    if '--show' in sys.argv:
        import cv2
        k = int(sys.argv[sys.argv.index('--show') + 1]); L.USE[key]['cam'] = got[k][1]['cam']; cv2.imwrite('fit-out/remold/z.png', L.run((key, 'right', True))[3]); print(json.dumps(got[k][1]['cam']))
