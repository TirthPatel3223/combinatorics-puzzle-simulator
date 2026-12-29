"""Fits camera, layer depths and axis choice of an NxN mod in a cube to photos.

  python -I tools/gridmods/big_fit.py <photo dir> <hex.json> <out.json> <photo> [<photo> ...]

For every photo and every choice of axes: the camera starts from the six outline corners; then camera, the two cut
depths, the centre and the groove width are fitted so that the predicted grooves lie on the photo's black plastic.
Writes its results to out.json after every photo and skips what is already there."""
import json, math, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares, minimize
from scipy.spatial.transform import Rotation as Rn

# Colours of the sides, in the puzzle's frame: right, left, up, down, front, back.
SIDE = {'red': (1, 0, 0), 'orange': (-1, 0, 0), 'blue': (0, 1, 0), 'green': (0, -1, 0), 'white': (0, 0, 1), 'yellow': (0, 0, -1)}
# What each photo shows: the left, the right and the top side.
PHOTOS = {
    'kostek-ax5-31393.jpg': ('ax5', 'white', 'red', 'blue'), 'kostek-ax5-31394.jpg': ('ax5', 'orange', 'yellow', 'green'),
    'kostek-df5-32735.jpg': ('df5', 'white', 'red', 'blue'),
    'cubein-ax66-1.jpg': ('ax6', 'green', 'orange', 'yellow'), 'cubein-ax66-2.jpg': ('ax6', 'white', 'orange', 'green'), 'cubein-ax66-3.jpg': ('ax6', 'red', 'yellow', 'blue'),
    'cubein-df66-1.jpg': ('df6', 'green', 'orange', 'yellow'), 'cubein-df66-2.jpg': ('df6', 'red', 'green', 'yellow'), 'cubein-df66-4.jpg': ('df6', 'orange', 'white', 'blue'),
    'cubein-jm66fs-1.jpg': ('fs6', 'white', 'orange', 'green'), 'cubein-jm66fs-2.jpg': ('fs6', 'orange', 'blue', 'yellow'), 'cubein-jm66fs-3.jpg': ('fs6', 'green', 'red', 'white'), 'cubein-jm66fs-6.jpg': ('fs6', 'red', 'green', 'yellow'),
}
CORNERS = np.array([[-1, 1, -1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, 1]], float)
R2 = math.sqrt(0.5)

def choices(kind):
    out = []
    if kind.startswith('ax'):
        for d in ([1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]):
            out.append((f'diag{d}', Rn.from_rotvec(np.radians(60) * np.array(d) / math.sqrt(3)).as_matrix().T))
    elif kind.startswith('df'):
        for s in (-1, 1):
            n0 = (R2, s * R2, 0); n1 = (0.5, -s * 0.5, R2); n2 = (-0.5, s * 0.5, R2)
            out.append((f'n0={s}', np.array([n0, n1, n2])))
    else:
        for axis in (2, 1, 0):
            v = np.zeros(3); v[axis] = 1
            out.append((f'about{axis}', Rn.from_rotvec(np.radians(45) * v).as_matrix().T))
    return out  # rows: the three axes of the mechanism

def project(cam, P, c0):
    Q = P @ Rn.from_rotvec(cam[:3]).as_matrix().T
    z = np.exp(cam[5]) - Q[:, 2]
    f = np.exp(cam[6]) * 1000
    return np.stack([f * (Q[:, 0] + cam[3]) / z + c0[0], -f * (Q[:, 1] + cam[4]) / z + c0[1]], 1)

def camera(q, c0):
    best = None
    for az in (-35, -45, -55):
        for el in (20, 35, 50):
            for f0 in (0.8, 1.8):
                r = (Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec()
                w = q[:, 0].max() - q[:, 0].min()
                d = 1000 * math.exp(f0) * 3.0 / w
                cxy = q.mean(0) - c0
                x0 = np.r_[r, cxy[0] * d / 1000 / math.exp(f0), -cxy[1] * d / 1000 / math.exp(f0), math.log(d), f0]
                res = lambda x: np.r_[(project(x, CORNERS, c0) - q).ravel(), 20 * max(0, x[6] - 2.0), 20 * max(0, -0.3 - x[6])]
                s = least_squares(res, x0, loss='soft_l1', f_scale=6)
                if best is None or s.cost < best.cost: best = s
    err = np.hypot(*(project(best.x, CORNERS, c0) - q).T)
    return best.x, err

def darkness(im):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]; chroma = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    d = 1 / (1 + np.exp((L - 85) / 9)) * 1 / (1 + np.exp((chroma - 34) / 7))
    return d.astype(np.float32)

class Faces:
    """Points on the three visible faces, in the photo's frame, the same in the puzzle's frame."""
    def __init__(self, M, n):
        g = np.linspace(-1, 1, n + 2)[1:-1]
        u, v = (a.ravel() for a in np.meshgrid(g, g, indexing='ij'))
        o = np.ones_like(u)
        P = [np.stack(p, 1) for p in ((u, v, o), (o, v, u), (u, o, v))]   # front, right, top
        self.P = np.concatenate(P)
        self.Q = self.P @ M.T
        normals = np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]], float) @ M.T
        self.N = np.repeat(normals, n * n, 0)
        self.n = n
        self.edge = np.min(np.where(np.abs(self.P) > 0.999, 9, 1 - np.abs(self.P)), 1)

def cuts_of(N, a, b):
    return [-b, -a, 0.0, a, b] if N == 6 else [-b, -a, a, b]

def predicted(faces, A, N, a, b, centre, w, tau):
    q = (faces.Q - centre) @ A.T                 # coordinates along the three mechanism axes
    nq = faces.N @ A.T
    cuts = np.array(cuts_of(N, a, b))
    s = np.sqrt(np.maximum(1 - nq ** 2, 1e-6))
    dist = faces.edge.copy()
    for k in range(3):
        d = np.abs(q[:, k][:, None] - cuts[None]).min(1) / s[:, k]
        d[s[:, k] < 0.05] = 9
        dist = np.minimum(dist, d)
    return 1 / (1 + np.exp(np.clip((dist - w) / tau, -30, 30)))

def sample(dark, pts):
    h, w = dark.shape
    x = np.clip(pts[:, 0], 0, w - 1.001); y = np.clip(pts[:, 1], 0, h - 1.001)
    i = x.astype(np.int64); j = y.astype(np.int64); u = x - i; v = y - j
    k = j * w + i
    d = dark.ravel()
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + w] * (1 - u) + d[k + w + 1] * u) * v

def score(x, faces, A, N, dark, c0, tau, q):
    """How badly the predicted grooves miss the black plastic, with a penalty for leaving the outline's corners q."""
    cam, a, b, centre, w = x[:7], x[7], x[8], x[9:12], x[12]
    if not (0.02 < a < b - 0.05 and b < 0.95 and 0.006 < w < 0.035): return 2.0
    pred = predicted(faces, A, N, a, b, centre, w, tau)
    img = sample(dark, project(cam, faces.P, c0))
    tot = 0.0
    m = faces.n * faces.n
    for f in range(3):
        p = pred[f * m:(f + 1) * m]; i = img[f * m:(f + 1) * m]
        p = p - p.mean(); i = i - i.mean()
        tot += 1 - float(p @ i) / (np.linalg.norm(p) * np.linalg.norm(i) + 1e-9)
    off = np.hypot(*(project(cam, CORNERS, c0) - q).T)
    return tot / 3 + 3 * float(centre @ centre) + 0.02 * float(np.mean((off / 8) ** 2))

STEP = np.array([0.02, 0.02, 0.02, 0.02, 0.02, 0.03, 0.02, 0.012, 0.015, 0.008, 0.008, 0.008, 0.003])

def nelder(f, x0, step, it):
    n = len(x0)
    r = minimize(lambda d: f(x0 + d * step), np.zeros(n), method='Nelder-Mead',
                 options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=0.02, fatol=1e-7, adaptive=True))
    return x0 + r.x * step, r.fun

def fit(kind, photo, M, A, im, corners):
    N = int(kind[-1])
    h, w_ = im.shape[:2]; c0 = np.array([w_ / 2, h / 2])
    q = np.array(corners, float)
    cam, err = camera(q, c0)
    dark = darkness(im)
    soft = cv2.GaussianBlur(dark, (0, 0), 3.0)
    coarse = Faces(M, 70)
    # A first look over the depths, with the camera from the corners.
    a_list = np.arange(0.07, 0.30, 0.012) if N == 6 else np.arange(0.07, 0.24, 0.01)
    best = []
    for a in a_list:
        for gap in np.arange(0.14, 0.34, 0.012):
            x = np.r_[cam, a, a + gap, 0, 0, 0, 0.022]
            best.append((score(x, coarse, A, N, soft, c0, 0.015, q), x))
    best.sort(key=lambda t: t[0])
    got = []
    for _, x in best[:4]:
        x, v = nelder(lambda y: score(y, coarse, A, N, soft, c0, 0.015, q), x, STEP * 2, 900)
        got.append((v, x))
    got.sort(key=lambda t: t[0])
    fine = Faces(M, 150)
    sharp = cv2.GaussianBlur(dark, (0, 0), 1.0)
    x = got[0][1]
    for tau, it in ((0.008, 1500), (0.006, 1200)):
        x, v = nelder(lambda y: score(y, fine, A, N, sharp, c0, tau, q), x, STEP, it)
    return dict(score=round(float(v), 4), a=round(float(x[7]), 4), b=round(float(x[8]), 4), centre=[round(float(c), 4) for c in x[9:12]], w=round(float(x[12]), 4),
                cam=[round(float(c), 5) for c in x[:7]], corner_err=round(float(err.max()), 1))

def overlay(path, im, M, A, N, res):
    faces = Faces(M, 420)
    cam = np.array(res['cam']); c0 = np.array([im.shape[1] / 2, im.shape[0] / 2])
    pred = predicted(faces, A, N, res['a'], res['b'], np.array(res['centre']), 0.006, 0.001)
    pts = project(cam, faces.P, c0)[pred > 0.5].round().astype(int)
    out = im.copy()
    ok = (pts[:, 0] >= 0) & (pts[:, 1] >= 0) & (pts[:, 0] < im.shape[1]) & (pts[:, 1] < im.shape[0])
    out[pts[ok, 1], pts[ok, 0]] = (255, 0, 255)
    cv2.imwrite(path, out)

def main():
    photo_dir, hex_file, out_file, *names = sys.argv[1:]
    hexes = json.load(open(hex_file))
    done = json.load(open(out_file)) if os.path.exists(out_file) else {}
    for name in names:
        kind, left, right, top = PHOTOS[name]
        M = np.array([SIDE[right], SIDE[top], SIDE[left]], float).T     # photo frame -> puzzle frame
        assert abs(np.linalg.det(M) - 1) < 1e-6, (name, 'colours are mirrored')
        im = cv2.imread(photo_dir + '/' + name)
        # The choice that another photo of this puzzle settled comes first; the others only if it does badly here.
        good = [k.split('|')[1] for k, v in done.items() if PHOTOS[k.split('|')[0]][0] == kind and v['score'] < 0.45]
        for label, A in sorted(choices(kind), key=lambda c: c[0] not in good):
            if good and label not in good and done.get(f'{name}|{good[0]}', {}).get('score', 9) < 0.45: break
            key = f'{name}|{label}'
            if key in done: continue
            res = fit(kind, name, M, A, im, hexes[name])
            done[key] = res
            json.dump(done, open(out_file, 'w'), indent=1)
            print(key, res['score'], 'a', res['a'], 'b', res['b'], 'w', res['w'], 'c', res['centre'], 'err', res['corner_err'], flush=True)
        mine = sorted((v['score'], k) for k, v in done.items() if k.startswith(name + '|'))
        label = mine[0][1].split('|')[1]
        A = dict(choices(kind))[label]
        overlay(os.path.dirname(out_file) + '/' + name.replace('.jpg', '.fit.png'), im, M, A, int(kind[-1]), done[mine[0][1]])
        print('==', name, 'best', label, mine[0][0], 'next', mine[1][0] if len(mine) > 1 else None, flush=True)

if __name__ == '__main__':
    main()
