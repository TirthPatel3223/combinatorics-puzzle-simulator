"""Cut depths and bulge of a many-layered Megaminx (its faces are slightly domed), read off a photo.
  python tools/dodeca/lines.py <key> ...      keys in rows.py
The cut lines are worked out on the domed faces, thrown into the photo by the camera, and camera, first depth, step and
bulge are searched for which the lines run along dark seams and the middles between them do not."""
import sys, os, json, math, time, numpy as np, cv2, torch
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.optimize import minimize
from layover import camera, turned, load, nm
R0 = (math.sqrt(5) - 1) / 2; COS = 1 / math.sqrt(5); SIN = 2 * COS
el = math.atan(.5); ring = lambda a, s: [math.cos(el) * math.sin(math.radians(a)), s * math.sin(el), math.cos(el) * math.cos(math.radians(a))]
FN = np.array([[0, 1, 0]] + [ring(72 * i, 1) for i in range(5)] + [[0, -1, 0]] + [ring(36 + 72 * i, -1) for i in range(5)])
SHAPE = os.environ.get('DOME', 'pillow'); POW = float(os.environ.get('POW', 1))   # with POW the search starts from the last result
E5 = np.array([[math.cos(2 * math.pi * i / 5), math.sin(2 * math.pi * i / 5)] for i in range(5)])
def height(x, y, h):
    """Height of a domed face, x towards one of its sides. pillow: straight edges; ball: part of a sphere."""
    if SHAPE == 'ball': rho = (h * h + R0 * R0) / (2 * max(h, 1e-5)); return 1 + h - rho + np.sqrt(np.maximum(0, rho * rho - x * x - y * y))
    return 1 + h * np.prod([np.maximum(0, 1 - (x * a + y * b) / R0) for a, b in E5], 0) ** POW
def lines(pairs, cs, h, m=36):
    """Points along the cuts at depths `cs` for every (face, neighbour): worked out once, then set in each frame."""
    s = np.tile(np.linspace(-.72, .72, m), (len(cs), 1)); c = np.asarray(cs)[:, None]; x = np.repeat((c - COS) / SIN, m, 1)
    for _ in range(9): x = (c - COS * height(x, s, h)) / SIN
    z = height(x, s, h); ok = np.max([x * a + s * b for a, b in E5], 0) < R0 * .965; q = np.stack([z[ok], x[ok], s[ok]], 1); return np.concatenate([q @ frame(f, g) for f, g in pairs])
def frame(f, g): n = FN[f]; e = (FN[g] - COS * n) / SIN; return np.stack([n, e, np.cross(n, e)])
def faces_seen(cam):
    from scipy.spatial.transform import Rotation
    R = Rotation.from_quat([cam[1], cam[2], cam[3], cam[0]]).as_matrix(); D = 1 / np.clip(abs(cam[7]), .02, .45); eye = np.array([-cam[8] * D, -cam[9] * D, D]) @ R; v = (eye - FN) @ np.eye(3); v /= np.linalg.norm(v, axis=1, keepdims=True); a = (v * FN).sum(1); return [f for f in np.argsort(-a) if a[f] > .45][:4]
def run(a):
    from rows import PHOTOS
    key = a; n, path, box = PHOTOS[key]; r = json.load(open(f'fit-out/dodeca/rows-{key}.json')); im = load('dev-assets/dodeca27/' + path, box); S = 900; im = cv2.resize(im, (S, S), interpolation=cv2.INTER_CUBIC if im.shape[0] < S else cv2.INTER_AREA); L = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); k = np.ones((11, 11)); H = cv2.morphologyEx(L[..., 0], cv2.MORPH_CLOSE, k) - L[..., 0]; loc = np.sqrt(cv2.GaussianBlur(H * H, (0, 0), 25)) + 1.5; H = H / loc
    seen = faces_seen(r['cam']); pairs = [(f, g) for f in seen for g in range(12) if .4 < FN[f] @ FN[g] < .5]; c0 = np.array(r['cam'])
    def val(x, sig, B, per=False):
        cam = turned(c0, x[:9]); c = x[9] - np.arange(n) * x[10]; mids = np.r_[c - x[10] / 2]; h = abs(x[11]); on = lines(pairs, c, h); off = lines(pairs, mids, h); get = lambda P: cv2.remap(B, *(camera(P, cam, S)[:, :2].astype(np.float32).T.reshape(2, -1, 1)), cv2.INTER_LINEAR).mean()
        return -(get(on) - get(off)) + 40 * max(0, .618 - c[-1]) + 5 * max(0, h - .16) + 3 * float(np.sum(np.maximum(0, np.abs(x[7:9]) - .1)))
    st = np.array([.01, .01, .01, .006, .006, .006, .01, .02, .02, .006, .002, .015]); best = None; blur = [cv2.GaussianBlur(H, (0, 0), s) for s in (3, 1.8, 1.)]
    if 'POW' in os.environ:
        w = json.load(open(f'fit-out/dodeca/lines-{key}.json')); c0 = np.array(w['cam']); best = min((nm(lambda y: val(y, 2, blur[0]), np.r_[np.zeros(9), w['first'], w['step'], w['bulge'] * k], st, 200) for k in (.4, .7, 1)), key=lambda v: v[0])
    else:
     for h in (.01, .05, .1):
        for c1 in (.855, .87, .885, .9):
            for cn in (.62, .635): x = np.r_[np.zeros(9), c1, (c1 - cn) / (n - 1), h]; v = nm(lambda y: val(y, 3, blur[0]), x, st, 130); best = v if best is None or v[0] < best[0] else best
    x = best[1]
    for B, z in ((blur[1], .5), (blur[2], .25)): v, x = nm(lambda y: val(y, 0, B), x, st * z, 260)
    cam = turned(c0, x[:9]); o = im.copy()
    for u, w in camera(lines(pairs, x[9] - np.arange(n) * x[10], abs(x[11]), 300), cam, S)[:, :2]: cv2.circle(o, (int(round(u)), int(round(w))), 0, (255, 0, 255), -1)
    return key, dict(score=round(float(-v), 3), first=round(float(x[9]), 4), step=round(float(x[10]), 5), last=round(float(x[9] - (n - 1) * x[10]), 4), bulge=round(float(abs(x[11])), 4), cam=cam.tolist()), np.hstack([im, o])
TAG = '-ball' if SHAPE == 'ball' else f'-p{POW}' if 'POW' in os.environ else ''
if __name__ == '__main__':
    os.environ.setdefault('OMP_NUM_THREADS', '1')
    t = time.time()
    with ProcessPoolExecutor(3) as ex:
        for k, r, pic in ex.map(run, sys.argv[1:]): cv2.imwrite(f'fit-out/dodeca/lines-{k}{TAG}.png', pic); json.dump(r, open(f'fit-out/dodeca/lines-{k}{TAG}.json', 'w')); print(k, {a: b for a, b in r.items() if a != 'cam'}, round(time.time() - t), 's', flush=True)
