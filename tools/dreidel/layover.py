"""Photo layover of the app's own meshes (tools/dreidel/render.gen.ts) on rectified real faces.

Each photo face is rectified onto the render's 1000 px square from four rough corners, then refined with
a homography that only uses cues the model does not depend on: the straight 3x3 slice lines must lie in
plastic and the nine 3x3 cell centres must lie on stickers. Curves, the diagonals and every sticker
outline are therefore an independent check. Writes a sheet per photo and layover.json to
fit-out/limcube-dreidel/.

    python tools/dreidel/layover.py            # all photos in dev-assets/limcube-dreidel/layover_photos.json
"""
import cv2, numpy as np, json, sys, os
from scipy.optimize import minimize

N = 1000
ROOT = 'dev-assets/limcube-dreidel/'
OUT = 'fit-out/limcube-dreidel/'
S = 1 / 3
KINDS = open(OUT + 'kinds.txt').read().split()

def pgm(path):
    d = open(path, 'rb').read()
    return np.frombuffer(d[-N * N:], np.uint8).reshape(N, N)

RENDER = OUT
for i, a in enumerate(sys.argv):
    if a == '--render':
        RENDER = OUT + sys.argv[i + 1] + '/'
        del sys.argv[i:i + 2]
        break
RMASK = pgm(RENDER + 'face_mask.pgm') == 255
RKIND = pgm(RENDER + 'face_kind.pgm')
_d = open(RENDER + 'face.ppm', 'rb').read()
RRGB = cv2.cvtColor(np.frombuffer(_d[-3 * N * N:], np.uint8).reshape(N, N, 3), cv2.COLOR_RGB2BGR)

def sticker_prob(img, mode):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    if mode == 'light':
        m = (v > 150) & (s < 90)
    elif mode == 'red':
        m = ((h < 8) | (h > 168)) & (s > 120) & (v > 110)
    elif mode == 'green':
        m = (h > 35) & (h < 90) & (s > 90) & (v > 110)
    elif mode == 'blue':
        m = (h > 98) & (h < 135) & (s > 120) & (v > 80)
    else:
        raise ValueError(mode)
    return m.astype(np.float32)

def pt(x, y):  # face coordinates [-1,1] (y up) -> pixel
    return ((x + 1) / 2 * N, (1 - y) / 2 * N)

def objective_samples():
    """Points that must be plastic (on the slice lines) and points that must be sticker (cell centres)."""
    lines = []
    for a in (-S, S):
        for t in np.linspace(-0.97, 0.97, 60):
            lines.append(pt(a, t)); lines.append(pt(t, a))
    centres = [pt(x, y) for x in (-2 / 3, 0, 2 / 3) for y in (-2 / 3, 0, 2 / 3)]
    return np.float32(lines), np.float32(centres)

LINES, CENTRES = objective_samples()

def warp(img, corners, N=N):
    src = np.float32(corners)
    dst = np.float32([[0, 0], [N, 0], [N, N], [0, N]])
    H = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, H, (N, N), flags=cv2.INTER_CUBIC), H

def rectify(img, corners0, mode):
    c0 = np.float32(corners0)
    size = np.mean([np.linalg.norm(c0[i] - c0[(i + 1) % 4]) for i in range(4)])
    R = 250  # the registration cost is evaluated on a small rectification
    lines = np.int32(LINES * (R / N)).clip(0, R - 1)
    centres = np.int32(CENTRES * (R / N)).clip(0, R - 1)
    def cost(p):
        c = c0 + p.reshape(4, 2) * size
        rect, _ = warp(img, c, R)
        sp = cv2.GaussianBlur(sticker_prob(rect, mode), (0, 0), 1.6)
        l = sp[lines[:, 1], lines[:, 0]].mean()
        k = sp[centres[:, 1], centres[:, 0]].mean()
        return l - k + 2.0 * np.sum(p ** 2)
    # coarse search over scale and shift of the whole quad, then a free 8-parameter refinement
    centre = c0.mean(0)
    def quad(sc, dx, dy):
        return ((c0 - centre) * sc + centre + np.array([dx, dy]) * size - c0) / size
    grid = [(cost(quad(sc, dx, dy).ravel()), (sc, dx, dy))
            for sc in np.arange(0.86, 1.15, 0.02) for dx in np.arange(-0.12, 0.121, 0.02) for dy in np.arange(-0.12, 0.121, 0.02)]
    start = quad(*min(grid)[1]).ravel()
    best = minimize(cost, start, method='Powell', options=dict(xtol=1e-3, ftol=1e-4, maxiter=4000))
    c = c0 + best.x.reshape(4, 2) * size
    rect, H = warp(img, c)
    return rect, c, best.fun

def dice_iou(a, b):
    inter = (a & b).sum(); sa = a.sum(); sb = b.sum()
    return 2 * inter / max(1, sa + sb), inter / max(1, (a | b).sum())

def ncomp(m):
    return cv2.connectedComponents(m.astype(np.uint8))[0] - 1

def evaluate(name, spec):
    img = cv2.imread(ROOT + spec['path'])
    rect, corners, fun = rectify(img, spec['corners'], spec['mode'])
    # face is bounded by the cube edge; a unit square render, so only the sticker masks are compared
    pm = sticker_prob(rect, spec['mode']) > 0.5
    pm = cv2.morphologyEx(pm.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    d, i = dice_iou(RMASK, pm)
    fam = {}
    for k, kn in enumerate(KINDS, start=1):
        rk = RKIND == k
        if rk.sum() < 200:
            continue
        near = cv2.dilate(rk.astype(np.uint8), np.ones((31, 31), np.uint8)) > 0
        pn = pm & near
        fam[kn] = round(2 * (rk & pn).sum() / (rk.sum() + pn.sum()), 3)
    # the same score with the render shifted 2% and scaled 4%: the layover must clearly drop
    M = cv2.getRotationMatrix2D((N / 2, N / 2), 0, 1.04); M[:, 2] += 0.02 * N
    pert = cv2.warpAffine(RMASK.astype(np.uint8), M, (N, N)) > 0
    dp, _ = dice_iou(pert, pm)
    blend = cv2.addWeighted(rect, 0.5, RRGB, 0.5, 0)
    outl = rect.copy()
    edge = cv2.morphologyEx(RMASK.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
    outl[edge] = (255, 0, 255)
    sheet = np.hstack([cv2.resize(x, (500, 500)) for x in (rect, RRGB, blend, outl)])
    cv2.imwrite(RENDER + f'sheet_{name}.png', sheet)
    return dict(dice=round(d, 3), iou=round(i, 3), families=fam, perturbed_dice=round(dp, 3),
                components=dict(render=int(ncomp(RMASK)), photo=int(ncomp(pm))), note=spec['note'])

if __name__ == '__main__':
    specs = json.load(open(ROOT + 'layover_photos.json'))
    names = sys.argv[1:] or list(specs)
    res = {}
    for n in names:
        res[n] = evaluate(n, specs[n])
        print(n, res[n]['dice'], res[n]['iou'], res[n]['families'], 'pert', res[n]['perturbed_dice'])
    json.dump(res, open(RENDER + 'layover.json', 'w'), indent=1)
