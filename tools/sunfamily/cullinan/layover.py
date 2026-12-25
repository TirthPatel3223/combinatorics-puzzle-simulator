"""Lay the app's final sticker meshes (fit-out/sunfamily/cullinan/mesh.json, written by
tools/sunfamily/export.gen.ts) over the photos through a pinhole camera whose axis goes through the middle
of the photo's frame. Only the camera is fitted (rotation, position, focal length), by pulling the outlines of all
visible stickers onto the edges of the stickers in the photo. Dice compares sticker pixels.

  MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts export
  python tools/sunfamily/cullinan/layover.py [photo ...]

Sheets: fit-out/sunfamily/cullinan/sheet-<photo>.png (photo | outlines | render | difference), numbers: dice.json."""
import json, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import map_coordinates

OUT = 'fit-out/sunfamily/cullinan'; KINDS = ['centre', 'sliver', 'kite', 'edge', 'corner', 'hollow']
CONF = json.load(open('tools/sunfamily/photos/cullinan.json')); MESH = json.load(open(f'{OUT}/mesh.json'))
HELD_OUT = {'cubicle', 'museum1', 'museum2', 'museum3'}   # not used to fit the solid

def project(p, X, w, h):
    q = X @ Rot.from_rotvec(p[:3]).as_matrix().T - p[3:6]
    return np.stack([w / 2 - p[6] * q[:, 0] / q[:, 2], h / 2 + p[6] * q[:, 1] / q[:, 2]], 1)

def sticker_mask(img, dark):
    v = img.max(2); k = int(max(img.shape) * .05) | 1
    loc = cv2.GaussianBlur(cv2.dilate(v, np.ones((k, k), np.uint8)), (0, 0), k / 2).astype(int)
    return (v > np.maximum(dark, .52 * loc)).astype(np.uint8)

class Scene:
    def __init__(self, st):
        self.st = st; self.at = [np.array(s['at']) for s in st]; self.n = np.array([s['n'] for s in st]); self.mid = np.array([a.mean(0) for a in self.at])
        self.kind = np.array([KINDS.index(s['kind']) for s in st])
        self.pts, self.nrm, self.own = [], [], []        # outline points every 0.02 with their outward direction
        for i, a in enumerate(self.at):
            b = np.roll(a, -1, 0); l = np.linalg.norm(b - a, axis=1)
            for p, q, d in zip(a, b, l):
                if d < 1e-6: continue
                t = (np.arange(max(1, int(d / .02))) + .5) / max(1, int(d / .02)); self.pts.append(p + (q - p) * t[:, None]); o = np.cross((q - p) / d, self.n[i])
                self.nrm.append(np.repeat(o[None], len(t), 0)); self.own.append(np.full(len(t), i))
        self.pts, self.nrm, self.own = map(np.concatenate, (self.pts, self.nrm, self.own))
        c = self.mid[self.own]; s = np.sign(np.einsum('ij,ij->i', self.nrm, self.pts - c)); self.nrm *= s[:, None] if (s < 0).mean() > .5 else 1
    def facing(self, p):
        eye = p[3:6] @ Rot.from_rotvec(p[:3]).as_matrix(); v = eye - self.mid; d = np.linalg.norm(v, axis=1); return np.einsum('ij,ij->i', self.n, v) / d, d
    def draw(self, p, w, h):
        """Painter's picture: 0 nothing, 1 plastic beside a sticker, 2 + sticker."""
        f, d = self.facing(p); out = np.zeros((h, w), np.int32); size = p[6] / np.linalg.norm(p[3:6]); rim = max(1, int(.07 * size))
        for i in sorted(np.nonzero(f > 0)[0], key=lambda i: -d[i]):
            q = np.round(project(p, self.at[i], w, h) * 16).astype(np.int32); cv2.polylines(out, [q], True, 1, rim, cv2.LINE_8, 4); cv2.fillPoly(out, [q], 2 + int(i), cv2.LINE_8, 4)
        return out, f

def dice(a, b): return round(2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b)), 3)

def start(pts, w, h):
    faces = {f['name']: f for f in MESH['right']['faces']}; P, Q, N = [], [], []
    for k, px in pts.items():
        fs = [faces[n] for n in k.split()]; N += [f['n'] for f in fs]
        P.append(np.array(fs[0]['n']) * fs[0]['d'] if len(fs) == 1 else np.linalg.solve([f['n'] for f in fs], [f['d'] for f in fs])); Q.append(px)
    P, Q, N = np.array(P), np.array(Q, float), np.array(N); best = None
    for R in Rot.random(150, random_state=2):
        x = np.array([*R.as_rotvec(), 0, 0, 8.]); foc = max(w, h) * 2.8; f = lambda x: (project([*x, foc], P, w, h) - Q).ravel()
        if (N @ R.as_matrix().T)[:, 2].min() < -.2: continue
        r = least_squares(f, x, x_scale=[.1, .1, .1, .2, .2, 1.], max_nfev=60)
        if (N @ Rot.from_rotvec(r.x[:3]).as_matrix().T)[:, 2].min() > 0 and r.x[5] > 3 and (best is None or r.cost < best.cost): best = r
    return np.array([*best.x, foc]), round(float(np.sqrt(2 * best.cost / len(P))), 1)

def refine(sc, soft, p, caps=(14, 8, 4, 3)):
    """soft: blurred sticker mask. Each outline point looks along its normal for the photo's own edge."""
    h, w = soft.shape
    look = lambda q: map_coordinates(soft, [q[:, 1], q[:, 0]], order=1, mode='nearest')
    for cap in (*caps, caps[-1], caps[-1]):
        for _ in range(4):
            out, f = sc.draw(p, w, h); use = f[sc.own] > .17; q = project(p, sc.pts, w, h); q2 = project(p, sc.pts + .01 * sc.nrm, w, h); d = q2 - q; L = np.linalg.norm(d, axis=1); use &= L > .1
            u = d / np.maximum(L, 1e-9)[:, None]
            inside = np.round(q - 1.5 * u).astype(int); ok = (inside >= 0).all(1) & (inside[:, 0] < w) & (inside[:, 1] < h); use &= ok
            use[use] &= out[inside[use, 1], inside[use, 0]] == sc.own[use] + 2                       # not hidden behind another sticker
            idx = np.nonzero(use)[0]; ts = np.arange(-cap, cap + .01, .5)
            prof = np.stack([look(q[idx] + t * u[idx]) for t in ts], 1); drop = prof[:, :-2] - prof[:, 2:]; score = drop - .012 * np.abs(ts[1:-1]); j = score.argmax(1); good = drop[np.arange(len(j)), j] > .12
            idx = idx[good]; goal = q[idx] + ts[1:-1][j[good]][:, None] * u[idx]; un = u[idx]
            g = lambda x: np.einsum('ij,ij->i', project(x, sc.pts[idx], w, h) - goal, un)
            p = least_squares(g, p, loss='soft_l1', f_scale=1., x_scale=[.01, .01, .01, .02, .02, .3, 80]).x
    e = g(p); return p, round(float(np.median(np.abs(e))), 2), len(idx)

def main(names):
    path = f'{OUT}/dice.json'; res = json.load(open(path)) if os.path.exists(path) else {}
    for ph in CONF['photos']:
        k = ph['name']
        if names and k not in names: continue
        img = cv2.imread(CONF['dir'] + ph['file']); H0, W0 = img.shape[:2]
        if 'frame' in ph: a, b, c, d = ph['frame']; img = img[b:d, a:c]
        else: a = b = 0
        z = 1000 / max(img.shape); img = cv2.resize(img, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC); h, w = img.shape[:2]
        mask = sticker_mask(img, ph.get('dark', 60)); soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.2)
        keep = np.ones((h, w), bool)
        for e in ph.get('ignore', []): keep[int((e[1] - b) * z):int((e[3] - b) * z), int((e[0] - a) * z):int((e[2] - a) * z)] = False
        pts = {q: [(v[0] - a) * z, (v[1] - b) * z] for q, v in ph['points'].items()}; p, err = start(pts, w, h); row = dict(held_out=k in HELD_OUT)
        for which in ('right', 'wrong'):
            sc = Scene(MESH[which]['positions'][ph.get('moves', '')]); p, med, n = refine(sc, soft, p); r, f = sc.draw(p, w, h)
            A, B = mask > 0, r > 1; _, near = cv2.distanceTransformWithLabels((~B).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); tab = np.zeros(near.max() + 1, int); tab[near[B]] = r[B] - 2; own = tab[near]
            solid = (r > 0) & keep; see = solid & (f[own] > np.cos(np.radians(70))); kind = sc.kind[own]
            row[which] = dict(all=dice(A & solid, B & solid), seen=dice(A & see, B & see), edge_px=med, camera=np.round(p, 4).tolist(), families={KINDS[q]: dice(A & see & (kind == q), B & see & (kind == q)) for q in range(6) if (B & see & (kind == q)).sum() > 80})
            if which == 'right':
                want = [i for i in np.unique(r[see & B]) if (r == i).sum() > 60]; _, lab = cv2.connectedComponents((A & solid).astype(np.uint8), connectivity=4); got = set()
                for i in want:
                    v = lab[(r == i) & (lab > 0)]
                    if len(v): got.add(int(np.bincount(v).argmax()))
                row['regions'] = [len(want), len(got)]
                ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
                diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B & solid] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); ren = np.full_like(img, 255); ren[r > 0] = 20
                cols = [tuple(int(q['color'][i:i + 2], 16) for i in (5, 3, 1)) for q in MESH['right']['faces']]
                for i in np.unique(r[r > 1]): ren[r == i] = cols[sc.st[i - 2]['color']]
                cv2.imwrite(f'{OUT}/sheet-{k}.png', np.hstack([img, ov, ren, diff]))
        res[k] = row; json.dump(res, open(path, 'w'), indent=1); R, W = row['right'], row['wrong']
        print(f"{k:20} start {err} | seen {R['seen']} all {R['all']} edges {R['edge_px']} px | wrong depth {W['seen']} | regions {row['regions']} | " + ' '.join(f'{q} {v}' for q, v in R['families'].items()) + f" | dist {p[5]:.1f}", flush=True)
if __name__ == '__main__': main(sys.argv[1:])
