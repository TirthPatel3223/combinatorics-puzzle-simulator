"""Shop photo 8 stopped part way through turns: which layers are turned, and how far? Then the app's own meshes
over it. Run from the repo root: python tools/curvydino4/midturn.py

Corners A to T are matched by colour and sticker outline through a small ray tracer: turned caps (both layers of a
corner together) are tried at every 10 degrees at each visible corner, then camera and angles are refined."""
import json
import cv2, numpy as np
from scipy.optimize import least_squares
from layover import C, COLORS, CUT, MARGIN, cam_of, compare, render
from model import *

W = H = 1000; c0 = (500, 500)
# the lettering of src/curvydino4/geometry.ts: rings from the top, each anticlockwise from the front
AZ = np.round(np.arctan2(AX[:, 0], AX[:, 2]) % (2 * np.pi), 6) % 6.283185
ORDER = sorted(range(20), key=lambda i: (-round(AX[i, 1], 5), AZ[i])); NAME = {a: chr(65 + k) for k, a in enumerate(ORDER)}

def entry(o, d):
    den = d @ F.T; num = 1 - F @ o
    with np.errstate(divide='ignore', invalid='ignore'): s = num / den
    inn = np.where(den < 0, s, -np.inf); f = inn.argmax(-1); near = inn.max(-1); hit = near < np.where(den > 0, s, np.inf).min(-1)
    return f, np.where(hit, near, 0), hit

def stickers(p, f, w):
    cosfg = F[f] @ F.T; gap = 1 - p @ F.T; sin = np.sqrt(np.maximum(1 - cosfg ** 2, 1e-9))
    ds = np.minimum(np.where((cosfg > .4) & (cosfg < .9), gap / sin, 9).min(-1), np.minimum(edge_dist(p, f, 'sphere', *CUT[:2]), edge_dist(p, f, 'sphere', *CUT[2:]))) - MARGIN * MM
    return 1 / (1 + np.exp(-np.clip(ds / w, -40, 40)))

def trace(q, turns, xx, yy, w=.006):
    """Sticker mask, face colours and silhouette with caps {axis: angle} turned."""
    o, d = rays(q, xx, yy, c0); depth = np.full(xx.shape, np.inf); mask = np.zeros(xx.shape); col = np.zeros(xx.shape, int)
    def add(o, d, keep, solid):
        f, s, hit = entry(o, d); p = o + s[..., None] * d; on = hit & keep(p) & (s < depth)
        mk = stickers(p, f, w) if solid else 0
        depth[on] = s[on]; mask[on] = mk[on]; col[on] = f[on]
    inside = lambda a: (lambda p: np.linalg.norm(p - C * AX[a], axis=-1) < CUT[3])
    add(o, d, lambda p: ~np.any([inside(a)(p) for a in turns], axis=0) if turns else np.ones(xx.shape, bool), True)
    for a, th in turns.items():
        r = cv2.Rodrigues(-AX[a] * th)[0]; add(r @ o, d @ r.T, inside(a), True)
    return mask, col, np.isfinite(depth)

if __name__ == '__main__':
    im = cv2.imread(P + 'cubicle-8.jpg'); t = sticker_mask(im)
    # the camera, from corners that no turned cap holds
    cf = corners(0); off = VERT[np.abs(VERT @ F[0] - 1) > 1e-9]
    obj = np.array([cf[0], cf[4], cf[2], off[np.argmax(off @ cf[2])]]); px = np.array([(683, 217), (317, 217), (498, 724), (499, 920)], float)
    q0 = start_camera('white face', (H, W))[0]; q0[7:] = 0
    def reproj(q):
        k = obj @ cv2.Rodrigues(q[:3])[0].T + [q[3], q[4], np.exp(q[5])]; uv = np.exp(q[6]) * k[:, :2] / k[:, 2:] + 500
        return np.r_[(uv - px).ravel(), (q[6] - 8.33) * 30]
    q = np.r_[least_squares(reproj, q0[:7], x_scale=[.01] * 5 + [.02] * 2).x, 0, 0]
    yy, xx = np.mgrid[0:H:11, 0:W:11]; pic = cv2.GaussianBlur(im, (0, 0), 2)[yy, xx].astype(float); bg = pic.min(-1) > 240
    def cost(turns, q=q, C2=None):
        mk, f, hit = trace(q, turns, xx, yy); c = COLORS[f] * mk[..., None] + 30 * (1 - mk[..., None])
        return np.where(hit & ~(bg & ~hit), np.minimum(np.abs(c - pic).mean(-1), 90), 0).sum()
    # which way round is the white face? the colours of its neighbours, with nothing turned
    face_turn = [cv2.Rodrigues(F[0] * 2 * np.pi * k / 5)[0] for k in range(5)]; rot = cv2.Rodrigues(q[:3])[0]
    qs = [np.r_[cv2.Rodrigues(rot @ r)[0].ravel(), q[3:]] for r in face_turn]; q = min(qs, key=lambda x: cost({}, x))
    eye = -cv2.Rodrigues(q[:3])[0].T @ np.r_[q[3], q[4], np.exp(q[5])]; seen = [a for a in range(20) if AX[a] @ eye / np.linalg.norm(eye) > -.1]
    turns = {}
    for sweep in range(2):
        for a in seen:
            rest = {k: v for k, v in turns.items() if k != a}; base = cost(rest, q)
            best = min(((cost({**rest, a: np.radians(g)}, q), g) for g in range(10, 360, 10)))
            turns = {**rest, a: np.radians(best[1])} if best[0] < base * .985 else rest
        print('sweep', sweep, {NAME[a]: round(float(np.degrees(v))) for a, v in turns.items()}, 'cost %.0f' % cost(turns, q), flush=True)
    keys = list(turns); sc = np.r_[SC := np.array([.01] * 5 + [.02, .02, .01, .01]), np.full(len(keys), .02)]; x0 = np.r_[q, [turns[a] for a in keys]]; u = np.ones(len(x0))
    for st, w, sig in ((7, .02, 3), (6, .008, 1.5)):
        yy, xx = np.mgrid[0:H:st, 0:W:st]; tv = cv2.GaussianBlur(t, (0, 0), sig)[yy, xx]
        def res(u):
            x = x0 + sc * (u - 1); mk, _, hit = trace(x[:9], dict(zip(keys, x[9:])), xx, yy, w); return np.r_[np.where(hit, mk - tv, 0).ravel(), .5 * x[7:9] / .02]
        u = least_squares(res, u, diff_step=3e-3, loss='soft_l1', max_nfev=25).x
    x = x0 + sc * (u - 1); q = x[:9]
    print('refined', {NAME[a]: round(float(np.degrees(v)), 1) for a, v in zip(keys, x[9:])})
    parts = [dict(axis=ORDER.index(a), layer='both', angle=float(v)) for a, v in zip(keys, x[9:])]
    cam = cam_of(OUT + 'midturn_8', cv2.Rodrigues(q[:3])[0], q, W, H, parts=parts); render([cam], OUT + 'cams8.json')
    d, iou, per, n, row = compare(im, cam['out']); cv2.imwrite(OUT + 'midturn.png', row)
    print(f'photo 8: Dice {d:.3f} IoU {iou:.3f} | ' + ' '.join(f'{k} {v:.3f}' for k, v in per.items()))
