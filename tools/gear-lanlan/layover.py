"""
Lay renders of the app's own meshes of the seven LanLan shapes over the real photos.

    python -I tools/gear-lanlan/layover.py [state.json] [photo ...]      (first run export_mesh.gen.ts)

Camera and play of every photo come from the fit. "Play" is how the real, loose puzzle stands on that photo: each of the
nine layers a few degrees off, each gear a little turned; it moves whole pieces and never changes a shape. Prints the
Dice score of the stickers (all, and the lowest colour), and with NOPLAY=1 the score of the exactly solved model.
Writes fit-out/gear-lanlan/layover_<photo>.png: photo | render | half and half | outlines on the photo.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numba, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import *  # noqa

FILE = dict(octa='octahedron', rhom='rhombic-dodecahedron', hexa='hexadecahedron', tetd='cuboctahedron', pris='hexagonal-prism', dipy='hexagonal-dipyramid', tetr='tetra-pyramid')


@numba.njit(cache=True)
def raster(P, Z, zb, out):
    H, W = zb.shape
    for i in range(len(P)):
        x0, y0, x1, y1, x2, y2 = P[i, 0, 0], P[i, 0, 1], P[i, 1, 0], P[i, 1, 1], P[i, 2, 0], P[i, 2, 1]
        a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(a) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2)))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(np.floor(min(x0, x1, x2)))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / a; v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / a; w = 1 - u - v
                if u < -1e-6 or v < -1e-6 or w < -1e-6: continue
                z = u * Z[i, 0] + v * Z[i, 1] + w * Z[i, 2]
                if z > zb[y, x]: zb[y, x] = z; out[y, x] = i


def render(mesh, cam, play, crop):
    _, s, lo, size = crop; shape = crop[0].shape[:2]; R = cv2.Rodrigues(np.asarray(cam[:3], float))[0]; eye = -R.T @ np.asarray(cam[3:6]); T, C = [], []; pal = {}
    for p in mesh['placed']:
        g = mesh['meshes'][p['mesh']]; v = tuple(p['dir']); X = g['V'] @ np.array(p['m'], float).reshape(3, 3).T
        X = pose([('gear' if p['gear'] else 'x', v, 0, X)], play)[0][3] if any(v) else X; t = X[g['F']]
        n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ok = np.einsum('ij,ij->i', n, eye - t[:, 0]) > 0; T.append(t[ok])
        C.append(np.full(ok.sum(), 0 if p['color'] is None else pal.setdefault(p['color'], len(pal) + 1)))
    T, C = np.concatenate(T), np.concatenate(C); q = (project(cam, T.reshape(-1, 3), size) - lo) * s - .5; z = 1 / (T.reshape(-1, 3) @ R[2] + cam[5])
    zb = np.full(shape, -1e9); out = np.full(shape, -1, np.int64); raster(q.reshape(-1, 3, 2), z.reshape(-1, 3), zb, out)
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    return np.where(out >= 0, C[np.maximum(out, 0)], -1), N[np.maximum(out, 0)], pal, R


def dice(a, b, w): return 2 * (w * a * b).sum() / max((w * (a + b)).sum(), 1e-9)


def one(job):
    name, cam, play, C = job; shape = PHOTOS[name][0]; mesh = json.load(open(os.path.join(OUT, f'mesh_{FILE[shape]}.json')))
    for m in mesh['meshes']: m['V'] = np.array(m['V']).reshape(-1, 3); m['F'] = np.array(m['F']).reshape(-1, 3)
    crop = crop_of(name); al, w = target(name, C); w = (w > .5).astype(float); al = (al > .5).astype(float)
    lab, N, pal, R = render(mesh, cam, play, crop); S = (lab > 0).astype(float); free = render(mesh, cam, load_play({}), crop)[0]; tot = dice(S, al, w)
    near = lambda m: cv2.dilate(m.astype(np.uint8), np.ones((9, 9))) > 0; per = {c: dice((lab == k) * 1., al * near(lab == k) * ~((lab > 0) & (lab != k)), w) for c, k in pal.items() if (lab == k).sum() > 900}
    # the silhouette, where the backdrop allows one
    hull = np.zeros(lab.shape, np.uint8); fill(hull, SIL[name], crop[1], crop[2]); mine = np.zeros(lab.shape, np.uint8); pts = np.argwhere(lab >= 0)[:, ::-1].astype(np.int32); cv2.fillPoly(mine, [cv2.convexHull(pts)], 255)
    sil = 2 * ((hull > 127) & (mine > 0)).sum() / ((hull > 127).sum() + (mine > 0).sum())
    A = R.T @ np.array([-.3, -.6, -.75]); A /= np.linalg.norm(A); P = np.zeros((len(pal) + 1, 3)); P[0] = (32, 32, 34)
    for c, k in pal.items(): P[k] = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    rgb = np.where(lab[..., None] >= 0, P[np.maximum(lab, 0)] * (.6 + .45 * np.maximum(0, N @ A))[..., None], 240).clip(0, 255); im = crop[0].clip(0, 255)
    ov = im.copy(); e = cv2.morphologyEx((lab > 0).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2))) > 0; ov[e] = (255, 0, 255)
    sheet = np.hstack([im, rgb, .5 * im + .5 * rgb, ov]).astype(np.uint8); cv2.imwrite(os.path.join(OUT, f'layover_{name}.png'), sheet[..., ::-1])
    return name, tot, dice((free > 0) * 1., al, w), sil, min(per.items(), key=lambda x: x[1]), len(per)


if __name__ == '__main__':
    st = json.load(open(os.path.join(OUT, sys.argv[1] if len(sys.argv) > 1 else 'final.json'))); names = sys.argv[2:] or list(st['cams'])
    jobs = [(n, st['cams'][n], load_play(st['spin'].get(n, {})), st['cols'][n]) for n in names]
    with ProcessPoolExecutor(4) as ex:
        for n, t, f, s, (c, d), k in ex.map(one, jobs): print(f'{n:8s} stickers {t:.3f}  exactly solved {f:.3f}  silhouette {s:.3f}  lowest of {k} colours {d:.3f} {c}', flush=True)
