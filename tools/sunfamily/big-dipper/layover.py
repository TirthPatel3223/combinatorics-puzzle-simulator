"""Lay the app's own sticker meshes (export.gen.ts) over the shop photos.

Only the camera is fitted (start: fit_camera.py, refined here on the sticker masks); shapes, cuts and
borders are the app's. Run from anywhere:
    python tools/sunfamily/big-dipper/layover.py [meshes.json] [tag]
Writes fit-out/sunfamily/big-dipper/layover-<photo>[tag].png and prints Dice per photo, per piece
family and per face.
"""
import json
import sys
from collections import defaultdict

import cv2
import numpy as np
from scipy.optimize import minimize

from fit_camera import OUT, PHOTO, PHOTOS, labels, project

# app frame (y up, F towards z) -> frame of solid.py
BASIS = np.array([[np.cos(np.radians(210)), 0, np.cos(np.radians(120))],
                  [np.sin(np.radians(210)), 0, np.sin(np.radians(120))],
                  [0, 1, 0]])
COLOUR = dict(F='white', FL='red', FR='lightgreen', UL='blue', UR='cream', UB='orange', DL='green',
              BL='lightblue', B='yellow', BR='pink', DR='grey', DB='purple')


def stickers(path):
    """Every sticker as (colour, family, loops of 3D points, normal)."""
    out = []
    for m in json.loads(path.read_text()):
        if m['face'] is None:
            continue
        pts = np.array(m['points'], float).reshape(-1, 3) @ BASIS.T
        tri = np.array(m['index']).reshape(-1, 3)
        _, weld = np.unique(np.round(pts, 3), axis=0, return_inverse=True)
        n = np.cross(pts[tri[:, 1]] - pts[tri[:, 0]], pts[tri[:, 2]] - pts[tri[:, 0]])
        area = np.linalg.norm(n, axis=1)
        keep = area > 1e-9
        normal = n[keep].sum(0)
        normal /= np.linalg.norm(normal)
        top = tri[keep][(n[keep] / area[keep, None]) @ normal > 0.99]
        count = defaultdict(int)
        for t in top:
            for a, b in ((0, 1), (1, 2), (2, 0)):
                e = (weld[t[a]], weld[t[b]])
                count[frozenset(e)] += 1
        nxt, where = {}, {}
        for t in top:
            for a, b in ((0, 1), (1, 2), (2, 0)):
                i, j = weld[t[a]], weld[t[b]]
                if count[frozenset((i, j))] == 1:
                    nxt[i] = j
                    where[i] = pts[t[a]]
        loops = []
        while nxt:
            start = i = next(iter(nxt))
            loop = []
            while i in nxt:
                loop.append(where[i])
                i = nxt.pop(i)
            if len(loop) > 2:
                loops.append(np.array(loop))
        out.append((COLOUR[m['face']], m['kind'], loops, normal))
    return out


class Set:
    def __init__(self, st):
        self.st = st
        self.loops = [(k, l) for k, s in enumerate(st) for l in s[2]]
        self.pts = np.concatenate([l for _, l in self.loops])
        self.cut = np.cumsum([0] + [len(l) for _, l in self.loops])
        self.mid = np.array([np.concatenate(s[2]).mean(0) for s in st])
        self.n = np.array([s[3] for s in st])

    def render(self, p, size, value, scale=1.0):
        """Image with value(sticker number) on every visible sticker, 0 elsewhere."""
        h, w = int(size[0] * scale), int(size[1] * scale)
        out = np.zeros((h, w), np.int32)
        R = cv2.Rodrigues(p[:3])[0]
        eye = -R.T @ p[3:6]
        view = eye - self.mid
        see = np.einsum('ij,ij->i', view, self.n) / np.linalg.norm(view, axis=1)
        xy = np.round(project(p, self.pts, size) * scale * 16).astype(np.int32)
        for j, (k, _) in enumerate(self.loops):
            if see[k] > 0:
                cv2.fillPoly(out, [xy[self.cut[j]:self.cut[j + 1]]], int(value(k)), cv2.LINE_8, 4)
        return out, see


def sticker_mask(img):
    """The photo's sticker pixels, found without the model: coloured or light pixels that are not the
    white backdrop (the light region reaching the picture's border; black plastic fences it off from
    white stickers)."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    colour = (hsv[:, :, 1] > 55) & (hsv[:, :, 2] > 80)
    light = ((hsv[:, :, 2] > 150) & ~colour).astype(np.uint8)
    _, comp = cv2.connectedComponents(cv2.morphologyEx(light, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)),
                                      connectivity=4)
    edge = np.unique(np.r_[comp[0], comp[-1], comp[:, 0], comp[:, -1]])
    back = np.isin(comp, edge[edge > 0]).astype(np.uint8)
    back = cv2.dilate(back, np.ones((5, 5), np.uint8)) > 0
    out = (colour | (light > 0)) & ~back
    out[690:738, 545:722] = False  # the shop's watermark, beside the puzzle
    out = out.astype(np.uint8)
    # keep what belongs to the puzzle: inside the hull of its black plastic and coloured stickers
    solid = (colour | (hsv[:, :, 2] < 80)).astype(np.uint8)
    solid[690:738, 545:722] = 0
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, comp, stats, _ = cv2.connectedComponentsWithStats(solid, connectivity=8)
    big = np.isin(comp, 1 + np.nonzero(stats[1:, cv2.CC_STAT_AREA] > 1500)[0])
    hull = np.zeros_like(out)
    cv2.fillConvexPoly(hull, cv2.convexHull(np.argwhere(big)[:, ::-1].astype(np.int32)), 1)
    return (out & hull) > 0


def dice(a, b):
    return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))


def run(name, mesh, tag):
    spec = PHOTO[name]
    cam = json.loads((OUT / (name + '-camera.json')).read_text())
    img = cv2.imread(str(PHOTOS / spec['file']))
    size = img.shape[:2]
    lab, names = labels(img, spec['refs'], np.full(size, 255, np.uint8))
    p0 = np.r_[np.array(cam['params']), 0, 0, 0]
    st = Set(stickers(mesh))
    photo = sticker_mask(img)
    step = np.array([0.02, 0.02, 0.02, 0.03, 0.03, 0.1, 100, 15, 15, 0.1])
    u = np.zeros(10)
    for scale in (0.5, 1.0, 1.0):
        ref = cv2.resize(photo.astype(np.uint8), None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST) > 0

        def loss(u, scale=scale, ref=ref):
            r, _ = st.render(p0 + u * step, size, lambda k: 1, scale)
            return 1 - dice(ref, r > 0)

        res = minimize(loss, u, method='Nelder-Mead', options=dict(
            initial_simplex=np.vstack([u, u + np.eye(10) * 0.6]), maxiter=2500, xatol=1e-3, fatol=1e-7))
        u = res.x
    # restarts from around the best camera, against a local minimum
    rng = np.random.default_rng(1)
    for _ in range(6):
        v = u + rng.normal(0, 0.7, 10)
        again = minimize(loss, v, method='Nelder-Mead', options=dict(
            initial_simplex=np.vstack([v, v + np.eye(10) * 0.6]), maxiter=2500, xatol=1e-3, fatol=1e-7))
        if again.fun < res.fun:
            res, u = again, again.x
    p = p0 + u * step
    colour, see = st.render(p, size, lambda k: names.index(st.st[k][0]) + 1 if st.st[k][0] in names else 99)
    model = colour > 0
    cv2.imwrite(str(OUT / ('photo-mask-%s.png' % name)), photo.astype(np.uint8) * 255)
    total = dice(photo, model)
    right = np.count_nonzero((colour > 0) & (lab == colour - 1)) / max(1, np.count_nonzero((colour > 0) & (colour != 99) & (lab >= 0)))
    # families and faces: every photo pixel belongs to the nearest sticker of the model
    who, _ = st.render(p, size, lambda k: k + 1)
    _, nearest = cv2.distanceTransformWithLabels((who == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(nearest.max() + 1, np.int32)
    table[nearest[who > 0]] = who[who > 0]
    region = table[nearest]
    fams = {}
    for kind in sorted({s[1] for s in st.st}):
        z = np.isin(region, [k + 1 for k, s in enumerate(st.st) if s[1] == kind and see[k] > 0.5])
        if np.count_nonzero(model & z) > 100:
            fams[kind] = round(dice(photo & z, model & z), 3)
    over = img.copy()
    cs, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(over, cs, -1, (0, 255, 255), 1)
    diff = np.zeros_like(img)
    diff[photo & model] = (200, 200, 200)
    diff[photo & ~model] = (0, 0, 255)
    diff[model & ~photo] = (255, 120, 0)
    cv2.imwrite(str(OUT / ('layover-%s%s.png' % (name, tag))), np.hstack([img, over, diff]))
    print('%s%s dice %.3f colours right %.3f %s' % (name, tag, total, right, fams))
    return dict(dice=round(total, 3), colours=round(float(right), 3), families=fams, camera=p.tolist())


if __name__ == '__main__':
    from pathlib import Path
    mesh = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT / 'meshes.json'
    tag = sys.argv[2] if len(sys.argv) > 2 else ''
    res = {name: run(name, mesh, tag) for name in PHOTO}
    (OUT / ('layover%s.json' % tag)).write_text(json.dumps(res, indent=1))
