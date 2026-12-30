"""python tools/duo/fit.py PUZZLE [fishers]: tilt of the 3x3x3 grid, resting angles of its two outer layers and the cut, from all sides at once.
Body frame: red +x, white +y, green +z, orange -x, yellow -y, blue -z. Corners are read off by eye where the body is white."""
import os
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from lib import *
from concurrent.futures import ProcessPoolExecutor
nan = float('nan')
DIR = {'red': (1,0,0), 'white': (0,1,0), 'green': (0,0,1), 'orange': (-1,0,0), 'yellow': (0,-1,0), 'blue': (0,0,-1)}
# photo: (colour on top, colour on the left), corners or None for the outline
PHOTOS = {
 'axis2': {'axis2_01': ('orange', 'white', None), 'axis2_02': ('white', 'green', None), 'axis2_03': ('white', 'green', None),
           'axis2_07': ('red', 'yellow', [(388,22),(42,250),(412,535),(746,200),(140,515),(437,752),(675,485)]), 'axis2_08': ('yellow', 'red', [(395,33),(30,258),(390,548),(763,222),(143,522),(432,790),(690,520)])},
 'trapezoid': {'trapezoid_00': ('blue', 'white', None), 'trapezoid_03': ('blue', 'yellow', [(425,104),(150,210),(442,322),(714,206),(160,565),(442,697),(704,551)])},
 'slice': {'slice_05': ('orange', 'white', [(378,28),(62,293),(530,527),(775,190),(163,580),(507,775),(690,505)]), 'slice_07': ('green', 'orange', [(403,38),(57,232),(412,520),(748,232),(150,535),(408,772),(672,520)]),
           'slice_10': ('red', 'blue', [(372,25),(57,255),(462,515),(768,180),(168,565),(470,770),(700,500)]), 'slice_09': ('yellow', 'green', [(380,27),(48,215),(430,452),(735,212),(112,540),(432,782),(665,515)])},
 'ghost': {'ghost_01': ('red', 'green', None)},
}
def turnto(top, left):
    """Photo frame to body frame."""
    t, l = np.array(DIR[top], float), np.array(DIR[left], float); return np.stack([np.cross(t, l), t, l], 1)
def camof(k, corners):
    im = load(k); size = (im.shape[1], im.shape[0]); f = f'{OUT}/cam_{k}.json'
    if corners is None: return im, np.array(json.load(open(f))['cam'])
    cam, e = solve(corners, size); json.dump({'cam': cam.tolist()}, open(f, 'w')); return im, cam
def plastic(im, white):
    if white:
        s = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)[..., 1]; return 1 - np.clip(s / .45, 0, 1)
    g = cv2.GaussianBlur(im.min(-1) if False else im.max(-1), (0, 0), .6); r = max(15, im.shape[1] // 40)
    top = cv2.GaussianBlur(cv2.dilate(g, np.ones((r, r), np.uint8)), (0, 0), r / 2); return 1 - np.clip(g / (top + .02), 0, 1) ** 1.5
class Sides:
    def __init__(s, puzzle, n=72, blur=0):
        P, N, V, F = [], [], [], []; s.names = []; s.show = []
        for k, (top, left, corners) in PHOTOS[puzzle].items():
            im, cam = camof(k, corners); white = k in ('axis2_07', 'axis2_08') or puzzle == 'slice'; M = turnto(top, left); m = plastic(im, white)
            for f, d in FACES.items():
                colour = {tuple(v): c for c, v in DIR.items()}[tuple((M @ np.array(d)).round().astype(int).tolist())]
                if white and colour == 'white': continue
                a = flat(np.repeat(m[..., None], 3, 2), cam, f, 4 * n)[..., 0]; a = cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
                if blur: a = cv2.GaussianBlur(a, (0, 0), blur)
                P.append(grid(f, n).reshape(-1, 3) @ M.T); N.append(np.tile(M @ np.array(d, float), (n * n, 1))); V.append(a.ravel()); F.append(np.full(n * n, len(F))); s.names.append(f'{k}:{colour}'); s.show.append(flat(im, cam, f, 300))
        s.P, s.N, s.V, s.F, s.n = np.concatenate(P), np.concatenate(N), np.concatenate(V), np.concatenate(F), n
def dist(x, P, N):
    """x: rotation vector 3, centre 3, cut, resting angles of the lower and the upper layer of the second axis."""
    R = Rn.from_rotvec(x[:3]).as_matrix(); q = (P - x[3:6]) @ R; nq = N @ R; c = x[6]
    inv = lambda n: 1 / np.sqrt(np.maximum(1 - n ** 2, 1e-2)); y = q[:, 1]; out = np.minimum(abs(y - c), abs(y + c)) * inv(nq[:, 1])
    a = np.where(y > c, x[8], np.where(y < -c, x[7], 0)); cs, sn = np.cos(a), np.sin(a)
    for i, j, s in ((0, 2, 1), (2, 0, -1)):
        v = cs * q[:, i] + s * sn * q[:, j]; nv = cs * nq[:, i] + s * sn * nq[:, j]; out = np.minimum(out, np.minimum(abs(v - c), abs(v + c)) * inv(nv))
    return out
def loss(S, x, w=.035, tau=.012):
    p = 1 / (1 + np.exp(np.clip((dist(x, S.P, S.N) - w) / tau, -40, 40))); L = 0
    for r, b in S.rows: a = p[r]; a = a - a.mean(); L += 1 - (a @ b) / (np.linalg.norm(a) + 1e-6)
    return L / len(S.rows)
def thin(S, most):
    """Up to so many points of every side, off its rim, with the photo's part of the correlation ready."""
    g = np.random.default_rng(0); pick = []; S.rows = []; at = 0
    for f in range(len(S.names)):
        k = np.nonzero((S.F == f) & (np.sort(abs(S.P), 1)[:, 1] < .95))[0]; k = k if len(k) <= most else g.choice(k, most, False); b = S.V[k] - S.V[k].mean(); S.rows.append((slice(at, at + len(k)), b / np.linalg.norm(b))); pick.append(k); at += len(k)
    k = np.concatenate(pick); S.P, S.N = S.P[k], S.N[k]; return S
def nm(S, x, w, tau, free, it):
    from scipy.optimize import minimize
    st = np.array([.06, .06, .06, .02, .02, .02, .015, .12, .12]) * (w / .05); free = np.array(free); x = x.copy()
    def f(v): y = x.copy(); y[free] += v * st[free]; return loss(S, y, w, tau)
    n = len(free); r = minimize(f, np.zeros(n), method='Nelder-Mead', options={'maxfev': it, 'initial_simplex': np.r_[np.zeros((1, n)), np.eye(n)], 'xatol': 1e-3, 'fatol': 1e-5}); y = x.copy(); y[free] += r.x * st[free]; return y, r.fun
def load_sides(k): global C, S; C, S = thin(Sides(k, 40, .7), 220), thin(Sides(k, 90), 2500)
def batch(a):
    seed, n, twist = a; g = np.random.default_rng(seed); X = np.zeros((n, 9)); X[:, :3] = Rn.random(n, random_state=seed).as_rotvec(); X[:, 6] = 1 / 3
    if twist: X[:, 7:] = g.uniform(-math.pi / 4, math.pi / 4, (n, 2))
    L = np.array([loss(C, x, .06, .03) for x in X]); j = L.argsort()[:14]; ang = [7, 8] if twist else []
    got = sorted((nm(C, X[i], .05, .02, [0, 1, 2] + ang, 220) for i in j), key=lambda t: t[1])[:4]
    return sorted((nm(C, x, .04, .012, [0, 1, 2, 6] + ang, 300) for x, _ in got), key=lambda t: t[1])[:2]
def fine(a): x, twist = a; ang = [7, 8] if twist else []; x, _ = nm(S, x, .035, .01, [0, 1, 2, 6] + ang, 300); return nm(S, x, .035, .008, [0, 1, 2, 3, 4, 5, 6] + ang, 700)
def tell(x, L):
    R = Rn.from_rotvec(x[:3]).as_matrix(); print(f'loss {L:.4f} cut {x[6]:.4f} centre {x[3:6].round(4)} angles {np.degrees(x[7:]).round(1)}'); print(' axes', R.T.round(3).tolist())
if __name__ == '__main__':
    import time; t0 = time.time(); k = sys.argv[1]
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 5)), initializer=load_sides, initargs=(k,)) as ex:
        for twist, m in ((True, 36), (False, 12)):
            got = [g for r in ex.map(batch, [(s, 700, twist) for s in range(m)]) for g in r]; got.sort(key=lambda t: t[1]); r = sorted(ex.map(fine, [(x, twist) for x, _ in got[:12]]), key=lambda t: t[1])
            print('with' if twist else 'without', 'resting angles', np.array([t[1] for t in r]).round(4), f'{time.time() - t0:.0f} s')
            for x, L in r[:3 if twist else 1]: tell(x, L)
            if twist: np.save(f'{OUT}/fit_{k}.npy', r[0][0])
            else: np.save(f'{OUT}/fit0_{k}.npy', r[0][0])
