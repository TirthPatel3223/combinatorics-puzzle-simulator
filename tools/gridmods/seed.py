"""First cameras for layover.py.  python tools/gridmods/seed.py [key ...]   Writes photos.json and layover.json.
Box-shaped puzzles start from the corners marked in corners.py, the others from the best of many directions,
compared by the colours of their faces (or, for "plain" photos of patterns, by the outline alone)."""
import json, os, sys, glob
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from PIL import Image
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from corners import C, B, D
CORNERS = np.array([[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]], float)
HALF = {'lee-3x3x2-split-mirror-cube': (1, 1.112, .806), 'lee-ghost-cube-3x3x2': (1, 1.0486, .9576), 'calvins-4x4x5-fisher-cuboid-center-shifted': (1, 1.235, 1), 'crazybad-4x4x6-fisher-cuboid': (1, 1.44, 1),
        'sidgman-2x4x6-fisher-cuboid': (1, 1.49, 1), 'sidgman-2x4x6-fisher-brick-wall-cube': (1, 1.49, 1), 'sidgman-2x4x6-fisher-spiral-cube': (1, 1.49, 1)}
FILE = lambda k: os.path.basename(glob.glob(f'{D}/photos/{k}.*')[0])
def look(az, el): a, e = np.radians(az), np.radians(el); return np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
def turn(z, up): z = np.array(z, float) / np.linalg.norm(z); x = np.cross(up, z); x /= np.linalg.norm(x); return Rn.from_matrix(np.stack([x, np.cross(z, x), z])).as_rotvec()
def solve(q, P, w, h, starts):
    S = max(w, h); ok = ~np.isnan(q[:, 0]); m = np.stack([q[:, 0] * 2 / S - w / S, h / S - q[:, 1] * 2 / S], 1)[ok]; P = P[ok]; best = None
    def res(c): p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; z = np.minimum(p[:, 2], -.3); return np.r_[(p[:, :2] / -z[:, None] * np.exp(c[6]) - m).ravel(), .02 * (c[6] - 1.6), .3 * max(0, 2.5 - c[5])]
    for r0 in starts:
        r = least_squares(res, np.r_[r0, 0, 0, 7., 1.6], max_nfev=300)
        if best is None or r.cost < best.cost: best = r
    return best.x, np.linalg.norm(res(best.x)[:-2].reshape(-1, 2), axis=1).max() * 50
# Other photos: key, file, box in pixels, puzzle, then direction and what is up (default the corner view), or corners of a box.
from photolist import MORE
SPINS = [Rn.from_matrix(np.array(m, float)) for m in {tuple(tuple(int(v) for v in r) for r in np.round(q.as_matrix())) for q in Rn.create_group('O')}]
def picture(f, box, S):
    import cv2
    im = cv2.imdecode(np.fromfile(f'{D}/photos/{f}', np.uint8), 1)[box[1]:box[3], box[0]:box[2]]; k = S / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); return cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
def spin(d, f, box, c):
    """Which way round a cube in one colour lies: the dark and light of its grooves."""
    from layover import View, Mesh, G, near, nm
    m = Mesh(d['puzzle'], 'right'); w, h = box[2] - box[0], box[3] - box[1]; v = View(m, '', (h, w)); L = picture(f, box, 260)[..., 0]; got = []
    P = v.P
    for q in SPINS:
        v.P = q.apply(P); T = v.P.reshape(-1, 3, 3); v.n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); v.n /= np.linalg.norm(v.n, axis=1, keepdims=True) + 1e-12; v.c = T.mean(1); v.aim(c)
        def loss(x):
            r = v.see(near(c, x), 260)[0]; r = r[:L.shape[0], :L.shape[1]]; l = L[:r.shape[0], :r.shape[1]]
            grid = G((r == 1).astype(np.float32), 1); on = r > 0; hp = l - G(l, 12); g = grid - G(grid, 12); a, b = hp[on], g[on]; return -abs(float(np.corrcoef(a, b)[0, 1]))
        e, x = nm(loss, np.zeros(7), np.array([.012, .012, .012, .01, .01, .05, .012]), 40); got.append((e, near(c, x), q))
    got.sort(key=lambda t: t[0]); note = [round(-t[0], 2) for t in got[:4]]; e, c, q = got[0]; c = c.copy(); c[:3] = (Rn.from_rotvec(c[:3]) * q).as_rotvec(); return c, note
def search(d, f, box, info):
    import cv2
    from layover import View, Mesh, G, near, nm, back
    m = Mesh(d['puzzle'], d.get('mesh', 'right')); w, h = box[2] - box[0], box[3] - box[1]; v = View(m, '', (h, w)); S = 110; L = picture(f, box, S); hh, ww = L.shape[:2]; lut = np.zeros((9000, 3), np.float32); hexes = [info['plastic'], info['plastic'], *info['colors']]
    pal = cv2.cvtColor(np.array([[[int(x[i:i + 2], 16) / 255 for i in (5, 3, 1)] for x in hexes]], np.float32), cv2.COLOR_BGR2LAB)[0]; lab = m.lab.copy(); lut[:] = 0
    v.lab = np.maximum(lab, 1).astype(np.int64); k = np.nonzero(lab > 1)[0]; v.Q, v.L, v.O, v.keep = v.P.reshape(-1, 3, 3)[k].reshape(-1, 3), v.lab[k], m.piece[k], np.arange(len(k)); lut[0] = back(L); lut[1:len(pal)] = pal[1:]; big = np.linalg.norm(v.P, axis=1).max()
    bg = np.median(L[:4].reshape(-1, 3), 0); fg = (np.linalg.norm((L - bg) * [.4, 1, 1], axis=-1) > 11).astype(np.float32); GL = G(L, 1.5); wt = np.array([.35, 1, 1])
    def loss(c):
        r = v.see(c, S)[0][:hh, :ww]; a = (r > 0).astype(np.float32); e = 60 * float(((G(a, 1.5) - G(fg, 1.5)) ** 2).mean()); return e if d.get('plain') else e + float(np.minimum(np.linalg.norm((G(lut[r], 1.5) - GL) * wt, axis=-1), 60).mean())
    def first(q):
        dist = 5.5 * big; p = q.apply(v.P[::7]); x, y = p[:, 0] / (dist - p[:, 2]), p[:, 1] / (dist - p[:, 2]); k = min(2 * w / max(w, h) * .94 / np.ptp(x), 2 * h / max(w, h) * .94 / np.ptp(y)); return np.r_[q.as_rotvec(), -(x.max() + x.min()) / 2 * dist, -(y.max() + y.min()) / 2 * dist, dist, np.log(k)]
    cs = [first(q) for q in Rn.random(500, random_state=3)]; e = [loss(c) for c in cs]; st = np.array([.12, .12, .12, .06, .06, .1, .03]); got = [nm(lambda x, c=cs[i]: loss(near(c, x)), np.zeros(7), st, 130) + (i,) for i in np.argsort(e)[:10]]; got.sort(key=lambda t: t[0]); return near(cs[got[0][2]], got[0][1]), [round(t[0], 1) for t in got[:6]]
def one(k):
    d = MORE[k]; info = json.load(open(f"fit-out/gridmods/mesh/{d['puzzle']}.right.json")); im = Image.open(f"{D}/photos/{d['file']}"); box = [int(round(float(v))) for v in d['box']]; w, h = box[2] - box[0], box[3] - box[1]; note = ''
    if 'corners' in d:
        c, e = solve(np.array(d['corners'], float) - box[:2], CORNERS * d.get('half', (1, 1, 1)), w, h, [turn(look(a, 25), (0, 1, 0)) for a in (25, 40, 55)]); note = f'off by {e:.1f} %'
        if 'spin' in d: c, t = spin(d, d['file'], box, c); note += f' {t}'
    else: c, note = search(d, d['file'], box, info)
    return k, [d['file'], box], {'puzzle': d['puzzle'], 'cam': [round(float(x), 5) for x in c], **{a: b for a, b in d.items() if a in ('light', 'blank', 'plain', 'mesh', 'vivid')}}, note
if __name__ == '__main__':
    want = sys.argv[1:]; PJ, LJ = (HERE + '/photos.json', HERE + '/layover.json'); P0 = json.load(open(PJ)) if os.path.exists(PJ) else {}; U = json.load(open(LJ)) if os.path.exists(LJ) else {}
    def store(): json.dump(P0, open(PJ, 'w'), indent=0); open(LJ, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
    for k, pts in C.items():
        if want and k not in want: continue
        f = FILE(k[:-1] if k.endswith('w') else k); W, H = Image.open(f'{D}/photos/{f}').size; s = W / (900 if W > 1200 else W); q = np.array(pts, float) * s; pid = k.rsplit('-', 1)[0]
        if k == 'lee-ghost-cube-3x3x2-3': continue
        lo, hi = np.nanmin(q, 0), np.nanmax(q, 0); m = .06 * (hi - lo).max(); box = [int(max(0, lo[0] - m)), int(max(0, lo[1] - m)), int(min(W, hi[0] + m)), int(min(H, hi[1] + m))]
        c, e = solve(q - box[:2], CORNERS * HALF.get(pid, (1, 1, 1)), box[2] - box[0], box[3] - box[1], [turn(look(a, 25), (0, 1, 0)) for a in (25, 40, 55)])
        P0[k] = [f, box]; U[k] = {'puzzle': pid, 'cam': [round(float(x), 5) for x in c]}; print(k, 'off by', round(e, 1), '%')
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(10) as ex:
        for k, p, u, note in ex.map(one, [k for k in MORE if not want or k in want]): P0[k], U[k] = p, u; print(k, note, flush=True); store()
    store()
