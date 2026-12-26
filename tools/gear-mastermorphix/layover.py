"""
Lay renders of the app's own Gear Mastermorphix meshes over the real photos.

    python tools/gear-mastermorphix/layover.py [mesh.json [photo ...]]     CAMS=other.json for other cameras

The camera of every photo comes from the fit. `move`, `mixed` and `cubicle2` show the puzzle after one or two half turns
of the +X layer: there the slice, the gears and that layer were not used in the fit, and only the turn itself (one
number, since the slice and gears follow from it) is solved for here. Prints Dice per colour and per sticker family and
writes fit-out/gear-mastermorphix/layover_<photo>.png (photo | render | blend | outlines).
"""
import itertools, json, os, sys
import cv2, numba, numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks

MODEL = ['#f7d417', '#d5152b', '#1f62d8', '#12a03f']  # faces UFL, DFR, UBR, DBL
FAM = ['corner', 'centre', 'bracket', 'gear']
TURN = dict(move=1, mixed=1, cubicle2=1)  # photos of a turned puzzle


def about(axis, a):
    return cv2.Rodrigues(np.asarray(axis, float) / np.linalg.norm(axis) * a)[0]


def pose(d, gear, t):
    """Turn of a part at `d` after t half turns of the +X layer (the -X layer stays put)."""
    if t == 0 or d[0] < 0 or not any(d): return np.eye(3)
    if d[0] > 0: return about([1, 0, 0], -np.pi * t)
    m = about([1, 0, 0], -np.pi / 2 * t)
    return m @ about(d, np.radians(300) * t) if gear else m


@numba.njit(cache=True)
def raster(P, Z, lab, zb, out):
    H, W = zb.shape
    for i in range(len(P)):
        x0, y0, x1, y1, x2, y2 = P[i, 0, 0], P[i, 0, 1], P[i, 1, 0], P[i, 1, 1], P[i, 2, 0], P[i, 2, 1]
        a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(a) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / a; v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / a; w = 1 - u - v
                if u < -1e-6 or v < -1e-6 or w < -1e-6: continue
                z = u * Z[i, 0] + v * Z[i, 1] + w * Z[i, 2]
                if z > zb[y, x]: zb[y, x] = z; out[y, x] = lab[i]


def render(mesh, cam, t, shape):
    """Depth-buffered: label image, 0 = nothing, else 1 + placed part * 5 + (0 black, 1..4 colour)."""
    H, W = shape; zb = np.full((H, W), -1e9); out = np.full((H, W), -1, np.int64); N, L = [], []; base = 0
    fam, col = [], []
    for p in mesh['placed']:
        g = mesh['meshes'][p['mesh']]; T = (g['V'] @ (pose(p['dir'], p['gear'], t) @ np.array(p['m']).reshape(3, 3)).T)[g['F']]
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ok = np.sum(n * (cam.eye - T[:, 0]), 1) > 0; T, n = T[ok], n[ok]
        q = T.reshape(-1, 3) @ cam.R.T; w = 1 / (1 - cam.k * q[:, 2])
        raster(cam.project(T.reshape(-1, 3)).reshape(-1, 3, 2), w.reshape(-1, 3), base + np.arange(len(T)), zb, out); base += len(T)
        N.append(n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]); k = 0 if p['color'] is None else 1 + MODEL.index(p['color'])
        col.append(np.full(len(T), k)); fam.append(np.full(len(T), FAM.index(g['family']) if k else -1))
    N, col, fam = map(np.concatenate, (N, col, fam)); hit = out >= 0; o = np.where(hit, out, 0)
    return np.where(hit, col[o], -1), np.where(hit, fam[o], -1), N[o]


def dice(a, b): return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def main():
    mesh = json.load(open(f"{OUT}/{sys.argv[1] if len(sys.argv) > 1 else 'mesh.json'}")); fit = json.load(open(f"{OUT}/{os.environ.get('CAMS', 'model.json')}"))
    for m in mesh['meshes']: m['V'] = np.array(m['V']).reshape(-1, 3) / fit['scale']; m['F'] = np.array(m['F']).reshape(-1, 3)
    for n in sys.argv[2:] or fit['cams']:
        im = load(n); cam = Cam(np.array(fit['cams'][n]['R0']), fit['cams'][n]['p']); U = masks(im); names = list(U); H, W = im.shape[:2]
        t = TURN.get(n, 0); best = None
        slack = -(list(fit['cams'][n]['p']) + [0] * 10)[9] / np.pi  # the few degrees by which the layer stands off (fitted)
        T = [slack]
        if t:  # coarse over every turn, then fine around the best
            sm = Cam(np.array(fit['cams'][n]['R0']), fit['cams'][n]['p']); sm.c, sm.s = sm.c / 4, sm.s / 4; Us = {c: U[c][::4, ::4] for c in names}
            def agree(tt):
                col = render(mesh, sm, tt, Us[names[0]].shape)[0]; O = np.array([[((col == k + 1) & Us[c]).sum() for c in names] for k in range(4)])
                return max(sum(O[i, p[i]] for i in range(4)) for p in itertools.permutations(range(4)))
            s0 = {a: agree(a) for a in np.arange(-6, 6, .025)}; a0 = max(s0, key=s0.get); s1 = {a: agree(a) for a in a0 + np.arange(-.03, .031, .005)}
            print(n, 'best turns', [(round(180 * a), int(s0[a])) for a in sorted(s0, key=s0.get)[::-1][:6]]); T = [max(s1, key=s1.get)]
        for tt in T:
            col, fam, N = render(mesh, cam, tt, (H, W))
            M = [col == k + 1 for k in range(4)]; O = np.array([[(a & U[c]).sum() for c in names] for a in M])
            p = max(itertools.permutations(range(4)), key=lambda p: sum(O[i, p[i]] for i in range(4))); s = sum(O[i, p[i]] for i in range(4))
            if best is None or s > best[0]: best = (s, tt, p, col, fam, N, O)
        _, tt, p, col, fam, N, O = best
        ORDER = ['yellow', 'red', 'blue', 'green']; sure = sum(O[i, p[i]] > 500 for i in range(4)) >= 3
        even = round(np.linalg.det(np.eye(4)[[ORDER.index(names[i]) for i in p]])) == 1  # an odd order would be the mirror image
        G = np.zeros((H, W), int)
        for i in range(4): G[U[names[p[i]]]] = i + 1
        per = {names[p[i]]: round(dice(col == i + 1, G == i + 1), 3) for i in range(4) if (G == i + 1).sum() > 1500}
        tot = 2 * ((col == G) & (G > 0)).sum() / ((col > 0).sum() + (G > 0).sum()); fams = {}
        for k, f in enumerate(FAM):
            m = (fam == k) & (col > 0); near = cv2.dilate(m.astype(np.uint8), np.ones((9, 9))) > 0
            fams[f] = round(float(dice(m, (G > 0) & near & ~((col > 0) & ~m))), 3)
        print(f'{n:9s} all {tot:.3f}', {k: float(v) for k, v in per.items()}, 'faces UFL DFR UBR DBL =', [names[i] for i in p], 'overlap', O[range(4), list(p)].tolist(), fams, f'turn {180 * tt:.0f} deg' if t else '', ('colour order right' if even else 'MIRRORED') if sure else 'colour order not decided by this photo', flush=True)
        A = cam.R.T @ np.array([.35, .6, .75]); A /= np.linalg.norm(A); pal = np.array([[34, 32, 32], [20, 210, 250], [40, 20, 215], [215, 95, 30], [60, 160, 20]], float)
        rgb = np.where(col[..., None] >= 0, pal[np.maximum(col, 0)] * (.6 + .5 * np.maximum(0, N @ A))[..., None] + 60 * (np.maximum(0, N @ A) ** 40)[..., None], 255).clip(0, 255).astype(np.uint8)
        ov = im.copy(); e = ndimage.maximum_filter(col, 3) != ndimage.minimum_filter(col, 3); ov[e] = (255, 0, 255)
        cv2.imwrite(f'{OUT}/layover_{n}.png', np.hstack([cv2.resize(i, (900, 900 * H // W), interpolation=cv2.INTER_AREA) for i in (im, rgb, cv2.addWeighted(im, .5, rgb, .5, 0), ov)]))


if __name__ == '__main__':
    main()
