"""Lay the app's sticker meshes over photos through a fitted camera.

  MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts export
  python tools/sunfamily/layover.py heavens-eyes [photo ...]

Photos are listed in tools/sunfamily/photos/<model>.json: file, crop [x0, y0, x1, y1] in pixels, moves
from solved, and rough pixels of a few points (a face's middle "UF", or the corner of three faces
"UF UR FR") to start the camera from. Optional "dark": brightness under which a pixel is plastic.
"ignore": rectangles [x0, y0, x1, y1] left out (fingers).

Only the camera is fitted, to the middles of the stickers: rotation, position, scale, distance and how far off the photo's axis the
puzzle is. Dice compares sticker pixels, over stickers seen at less than 65 degrees and per family. The
wrong model (cuts at depth 0.45) gets its own best camera. Writes fit-out/sunfamily/<model>/layover-*.png
(photo | outlines | difference | render) and layover.json."""
import json, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares

MODEL = sys.argv[1]; OUT = f'fit-out/sunfamily/{MODEL}'; SIZE = 900
CONF = json.load(open(f'tools/sunfamily/photos/{MODEL}.json', encoding='utf-8'))
MESH = json.load(open(f'{OUT}/mesh.json'))
KINDS = ['centre', 'sliver', 'kite', 'edge', 'corner', 'hollow']

def sticker_mask(img, dark):
    """Pixels of stickers: bright for their neighbourhood. The puzzle's plastic is black."""
    v = img.max(2).astype(int); L = max(img.shape); k = int(L * .06) | 1
    loc = cv2.GaussianBlur(cv2.dilate(v.astype(np.uint8), np.ones((k, k), np.uint8)), (0, 0), k / 2).astype(int)
    m = (v > np.maximum(dark, .52 * loc)).astype(np.uint8)
    return cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))

def project(P, c):
    Q = P @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w], 1)

class Scene:
    def __init__(self, st):
        self.st = st; self.pts = np.concatenate([np.array(s['at']) for s in st]); self.cut = np.cumsum([0] + [len(s['at']) for s in st])
        self.n = np.array([s['n'] for s in st]); self.mid = np.array([np.mean(s['at'], 0) for s in st]); self.kind = [KINDS.index(s['kind']) + 1 for s in st]
    def facing(self, c):
        M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = self.n @ M.T; v = np.array([-c[7] / c[6], -c[8] / c[6], 1 / c[6]]) - self.mid @ M.T
        return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1), np.linalg.norm(v, axis=1)
    def draw(self, c, shape, ids=False):
        """0 nothing, 1 plastic near a sticker, 2 + number of the sticker."""
        f, dist = self.facing(c); p = np.round(project(self.pts, c) * 16).astype(np.int32); out = np.zeros(shape, np.int32); rim = max(1, int(round(.045 * c[5])))
        for i in sorted(np.nonzero(f > .02)[0], key=lambda i: -dist[i]):
            q = p[self.cut[i]:self.cut[i + 1]]; cv2.polylines(out, [q], True, 1, rim, cv2.LINE_8, 4); cv2.fillPoly(out, [q], 2 + int(i), cv2.LINE_8, 4)
        return (out, f) if ids else out

def soft(m, s): return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))

def start(faces, pts, shape, near):
    names = [f['name'] for f in faces]; P, Q = [], []
    for k, px in pts.items():
        fs = [faces[names.index(n)] for n in k.split()]
        P.append(np.array(fs[0]['n']) * fs[0]['d'] if len(fs) == 1 else np.linalg.solve(np.array([f['n'] for f in fs]), [f['d'] for f in fs])); Q.append(px)
    P, Q = np.array(P), np.array(Q, float); rng = np.random.default_rng(1); best = None
    for _ in range(60):
        a = rng.normal(size=3); a *= rng.uniform(0, 3.1) / np.linalg.norm(a)
        f = lambda x: (project(P, [*x[:6], near, 0, 0]) - Q).ravel()
        r = least_squares(f, [*a, *Q.mean(0), .35 * shape[0]], x_scale=[.1, .1, .1, 20, 20, 20])
        M = cv2.Rodrigues(r.x[:3])[0]; seen = all((M @ np.array(faces[names.index(n)]['n']))[2] > 0 for k in pts for n in k.split())
        if seen and r.x[5] > 0 and (best is None or r.cost < best.cost): best = r
    return np.array([*best.x, near, 0, 0])

def spots(mask):
    """Middle and area of every separate sticker region of the photo."""
    n, lab, st, mid = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=4); ok = st[1:, 4] > 60
    return mid[1:][ok], st[1:, 4][ok].astype(float)

def middles(sc, c, which):
    p = project(sc.pts, c); out = []; area = []
    for i in which:
        q = p[sc.cut[i]:sc.cut[i + 1]]; r = np.roll(q, -1, 0); z = q[:, 0] * r[:, 1] - r[:, 0] * q[:, 1]; A = z.sum() / 2
        out.append(((q + r) * z[:, None]).sum(0) / (6 * A)); area.append(abs(A))
    return np.array(out), np.array(area)

def settle(sc, mask, keep, x, rounds=25):
    """Match the middles of the model's stickers with the nearest regions of the photo, over and over."""
    P, S = spots(mask * keep); unit = np.array([.01, .01, .01, 3, 3, 3, .02, .02, .02]); reach = .06 * SIZE; cost = 9e9
    for k in range(rounds):
        f, _ = sc.facing(x); see = np.nonzero(f > .3)[0]; m, a = middles(sc, x, see)
        d = np.linalg.norm(m[:, None] - P[None], axis=2) + 40 * np.abs(np.log(a[:, None] / S[None])) * SIZE / 900
        j = d.argmin(1); i = d.argmin(0); hit = [n for n in range(len(see)) if i[j[n]] == n and np.linalg.norm(m[n] - P[j[n]]) < reach and abs(np.log(a[n] / S[j[n]])) < .8]
        if len(hit) < 12: return x, 9e9, len(hit)
        T = P[j[hit]]; ids = see[hit]
        fun = lambda e: np.concatenate([(middles(sc, np.r_[(x + e * unit)[:6], np.clip((x + e * unit)[6], 1e-3, .6), (x + e * unit)[7:]], ids)[0] - T).ravel(), 6 * np.clip(np.abs((x + e * unit)[7:]) - .3, 0, None) * 50])
        r = least_squares(fun, np.zeros(9), loss='soft_l1', f_scale=2., max_nfev=20); x = x + r.x * unit; x[6] = np.clip(x[6], 1e-3, .6)
        cost = float(np.median(np.linalg.norm(fun(np.zeros(9))[:2 * len(hit)].reshape(-1, 2), axis=1))); reach = max(.02 * SIZE, reach * .85)
        if k > 8 and np.abs(r.x).max() < .02: break
    return x, cost, len(hit)

def main(names):
    path = f'{OUT}/layover.json'; res = json.load(open(path)) if os.path.exists(path) else {}
    for p in CONF['photos']:
        if names and p['name'] not in names: continue
        img = cv2.imread(CONF['dir'] + p['file']); a, b, c, d = p['crop']; img = img[b:d, a:c]; z = SIZE / max(img.shape); img = cv2.resize(img, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
        keep = np.ones(img.shape[:2], np.uint8)
        for e in p.get('ignore', []): keep[int((e[1] - b) * z):int((e[3] - b) * z), int((e[0] - a) * z):int((e[2] - a) * z)] = 0
        mask = sticker_mask(img, p.get('dark', 60)); print(p['name'], flush=True)
        pts = {k: [(q[0] - a) * z, (q[1] - b) * z] for k, q in p['points'].items()}; row = {}; pics = []
        starts = [start(MESH['right']['faces'], pts, img.shape, near) for near in (.04, .1, .17, .25)]
        for which in ('right', 'wrong'):
            sc = Scene(MESH[which]['positions'][p.get('moves', '')]); x, cost, hits = max((settle(sc, mask, keep, s) for s in starts), key=lambda q: q[2] - q[1]); r, f = sc.draw(x, mask.shape, True)
            good = np.concatenate([[False, False], f > np.cos(np.radians(65))]); kind = np.concatenate([[0, 0], sc.kind])
            # every pixel of the solid belongs to the nearest sticker
            _, near = cv2.distanceTransformWithLabels((r < 2).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); table = np.zeros(near.max() + 1, int); table[near[r > 1]] = r[r > 1]; own = table[near]
            solid = (cv2.dilate((r > 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & (keep > 0); see = good[own] & solid; A, B = mask > 0, r > 1
            row[which] = dict(px=round(cost, 2), matched=hits, all=round(dice(A & solid, B & solid), 3), seen=round(dice(A & see, B & see), 3), camera=[round(float(v), 4) for v in x], families={KINDS[k - 1]: round(dice(A & see & (kind[own] == k), B & see & (kind[own] == k)), 3) for k in range(1, 7) if np.count_nonzero(B & see & (kind[own] == k)) > 60})
            if which == 'right':
                # stickers of the model seen well, and separate sticker regions of the photo under them
                want = [i for i in np.unique(r[see & B]) if np.count_nonzero(r == i) > 40]; _, lab = cv2.connectedComponents((A & see).astype(np.uint8), connectivity=4)
                got = set()
                for i in want:
                    v = lab[(r == i) & (lab > 0)]
                    if len(v): got.add(int(np.bincount(v).argmax()))
                row['regions'] = [len(want), len(got)]
                ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
                diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B & solid] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); ren = np.zeros_like(img)
                cols = [tuple(int(h['color'][i:i + 2], 16) for i in (5, 3, 1)) for h in MESH['right']['faces']]
                for i in np.unique(r[r > 1]): ren[r == i] = cols[sc.st[i - 2]['color']]
                pics = [img, ov, diff, ren]
        res[p['name']] = row; cv2.imwrite(f"{OUT}/layover-{p['name']}.png", np.hstack(pics))
        R, W = row['right'], row['wrong']; print(f"   {R['matched']} stickers matched, median {R['px']} px of {SIZE} | seen {R['seen']} all {R['all']} | wrong depth seen {W['seen']} | regions model/photo {row['regions']} | " + ' '.join(f'{k} {v}' for k, v in R['families'].items()), flush=True)
        json.dump(res, open(path, 'w'), indent=1)
main(sys.argv[2:])
