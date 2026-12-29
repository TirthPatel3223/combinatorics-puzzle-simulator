"""Fits camera, layer depths and axis choice of an NxN mod in a cube to photos.

  python -I tools/gridmods/big_fit.py <photo dir> <hex.json> <out.json> <photo> [<photo> ...]

For every photo and every choice of axes: the camera starts from the six outline corners; then camera, the two cut
depths, the centre and the groove width are fitted so that the predicted grooves lie on the photo's black plastic,
many guesses at once on the graphics card.
Writes its results to out.json after every photo and skips what is already there."""
import json, math, os, sys
import cv2, numpy as np
import torch
from scipy.optimize import least_squares, minimize
from scipy.spatial.transform import Rotation as Rn

# Colours of the sides, in the puzzle's frame: right, left, up, down, front, back.
SIDE = {'red': (1, 0, 0), 'orange': (-1, 0, 0), 'blue': (0, 1, 0), 'green': (0, -1, 0), 'white': (0, 0, 1), 'yellow': (0, 0, -1)}
# What each photo shows: the left, the right and the top side.
PHOTOS = {
    'kostek-ax5-31393.jpg': ('ax5', 'white', 'red', 'blue'), 'kostek-ax5-31394.jpg': ('ax5', 'orange', 'yellow', 'green'),
    'kostek-df5-32735.jpg': ('df5', 'white', 'red', 'blue'), 'kostek-df5-32584.jpg': ('df5', 'white', 'red', 'blue'),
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
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'

def tensor(a):
    return torch.tensor(np.asarray(a), dtype=torch.float32, device=DEVICE)

class Card:
    """What score() needs, on the card: one photo, one choice of axes, one grid of points."""
    def __init__(self, faces, A, N, dark, c0, q):
        self.P, self.Q, self.edge = tensor(faces.P), tensor(faces.Q), tensor(faces.edge)
        self.A, self.N, self.m = tensor(A), N, faces.n * faces.n
        self.s = torch.sqrt(torch.clamp(1 - (tensor(faces.N) @ self.A.T) ** 2, min=1e-6))
        self.dark, self.h, self.w = tensor(dark).ravel(), dark.shape[0], dark.shape[1]
        self.c0, self.q, self.corners = tensor(c0), tensor(q), tensor(CORNERS)

def project_card(cam, P, c0):
    k = cam[:, :3]
    zero = torch.zeros_like(k[:, 0])
    skew = torch.stack([zero, -k[:, 2], k[:, 1], k[:, 2], zero, -k[:, 0], -k[:, 1], k[:, 0], zero], 1).reshape(-1, 3, 3)
    Q = torch.einsum('mj,bij->bmi', P, torch.linalg.matrix_exp(skew))
    z = torch.exp(cam[:, 5:6]) - Q[..., 2]
    f = torch.exp(cam[:, 6:7]) * 1000
    return f * (Q[..., 0] + cam[:, 3:4]) / z + c0[0], -f * (Q[..., 1] + cam[:, 4:5]) / z + c0[1]

def score_card(x, t, tau):
    """score() for a batch of guesses x (B, 13)."""
    cam, a, b, centre, w = x[:, :7], x[:, 7], x[:, 8], x[:, 9:12], x[:, 12]
    px, py = project_card(cam, t.P, t.c0)
    px = px.clamp(0, t.w - 1.001); py = py.clamp(0, t.h - 1.001)
    i = px.detach().floor().long(); j = py.detach().floor().long(); u = px - i; v = py - j
    k = j * t.w + i
    d = t.dark
    img = (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + t.w] * (1 - u) + d[k + t.w + 1] * u) * v
    q = (t.Q[None] - centre[:, None]) @ t.A.T
    cuts = torch.stack([-b, -a, torch.zeros_like(a), a, b] if t.N == 6 else [-b, -a, a, b], 1)
    far = (q[..., None] - cuts[:, None, None, :]).abs().amin(-1) / t.s[None]
    far = torch.where(t.s[None] < 0.05, torch.full_like(far, 9.0), far)
    dist = torch.minimum(t.edge[None], far.amin(-1))
    pred = torch.sigmoid((w[:, None] - dist) / tau)
    p = pred.reshape(len(x), 3, t.m); g = img.reshape(len(x), 3, t.m)
    p = p - p.mean(2, keepdim=True); g = g - g.mean(2, keepdim=True)
    miss = (1 - (p * g).sum(2) / (p.norm(dim=2) * g.norm(dim=2) + 1e-9)).mean(1)
    cx, cy = project_card(cam, t.corners, t.c0)
    off = torch.hypot(cx - t.q[None, :, 0], cy - t.q[None, :, 1])
    return miss + 3 * (centre ** 2).sum(1) + 0.02 * ((off / 8) ** 2).mean(1)

def inside(x):
    """The limits of score(): 0.02 < a < b - 0.05, b < 0.95, 0.006 < w < 0.035."""
    b = x[:, 8].clamp(0.08, 0.95)
    a = torch.minimum(x[:, 7].clamp(min=0.02), b - 0.05)
    return torch.cat([x[:, :7], a[:, None], b[:, None], x[:, 9:12], x[:, 12:13].clamp(0.006, 0.035)], 1)

def descend(x0, t, tau, steps, rate):
    """Adam on every guess of the batch by itself, in units of STEP, the rate falling to a tenth."""
    step = tensor(STEP)
    u = torch.zeros_like(x0, requires_grad=True)
    opt = torch.optim.Adam([u], lr=rate)
    best, at = torch.full((len(x0),), 9.0, device=DEVICE), x0.clone()
    for n in range(steps):
        opt.param_groups[0]['lr'] = rate * 0.1 ** (n / steps)
        x = inside(x0 + u * step)
        v = score_card(x, t, tau)
        with torch.no_grad():
            better = v < best
            best = torch.where(better, v, best); at[better] = x[better]
        opt.zero_grad(); v.sum().backward(); opt.step()
    return at, best

def fit(kind, photo, M, A, im, corners):
    torch.manual_seed(1)
    N = int(kind[-1])
    h, w_ = im.shape[:2]; c0 = np.array([w_ / 2, h / 2])
    q = np.array(corners, float)
    cam, err = camera(q, c0)
    dark = darkness(im)
    coarse = Card(Faces(M, 70), A, N, cv2.GaussianBlur(dark, (0, 0), 3.0), c0, q)
    # A first look over the depths, with the camera from the corners; the best go on together.
    a_list = np.arange(0.07, 0.30, 0.012) if N == 6 else np.arange(0.07, 0.24, 0.01)
    grid = tensor([np.r_[cam, a, a + gap, 0, 0, 0, 0.022] for a in a_list for gap in np.arange(0.14, 0.34, 0.012)])
    with torch.no_grad():
        v = torch.cat([score_card(part, coarse, 0.015) for part in grid.split(64)])
    x, v = descend(grid[v.argsort()[:48]], coarse, 0.015, 500, 0.6)
    fine = Card(Faces(M, 150), A, N, cv2.GaussianBlur(dark, (0, 0), 1.0), c0, q)
    x = x[v.argsort()[:8]]
    for tau, rate in ((0.008, 0.3), (0.006, 0.15)):
        x, v = descend(x, fine, tau, 350, rate)
    k = int(v.argmin()); x, v = x[k].double().cpu().numpy(), float(v[k])
    return dict(score=round(v, 4), a=round(float(x[7]), 4), b=round(float(x[8]), 4), centre=[round(float(c), 4) for c in x[9:12]], w=round(float(x[12]), 4),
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
        for label, A in choices(kind):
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
