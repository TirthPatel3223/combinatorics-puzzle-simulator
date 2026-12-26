"""Photo layover of the app's own meshes. Run from the repo root: python tools/curvydino4/layover.py

For each shop photo only the camera is fitted (the cuts stay as in src/curvydino4/config.ts), the final meshes are
rendered through it (render.gen.ts), and the sticker masks are compared. The sheet is fit-out/curvydino4/layover.png:
photo | render | half and half | photo with the render's sticker outlines.
"""
import json, os, re, subprocess, sys
from multiprocessing import Pool
import cv2, numpy as np
from scipy.optimize import least_squares
from model import *

CFG = open('src/curvydino4/config.ts', encoding='utf-8').read()
num = lambda k: float(re.search(k + r'\s*[=:]\s*([\d.]+)', CFG)[1])
C = num('CENTER_DIST'); CUT = (C, C * np.sqrt((1 - np.sqrt(5) / 3) / 2), C, num('INNER_RADIUS')); MARGIN = num('stickerMarginMm')
COLORS = np.array([[int(h[i:i + 2], 16) for i in (4, 2, 0)] for h in re.findall(r'0x([0-9a-f]{6}), //', CFG)], float)  # BGR
SCALE = np.array([.01] * 5 + [.02, .02, .01, .01])

def fit_camera(name):
    cv2.setNumThreads(1); im = cv2.imread(P + PHOTOS[name][0]); H, W = im.shape[:2]; c0 = (W / 2, H / 2)
    q0, rms = start_camera(name, (H, W)); t = sticker_mask(im); u = np.ones(9)
    for st, w, sig in ((9, .02, 3), (7, .01, 1.5), (5, .006, 1)):
        tv = cv2.GaussianBlur(t, (0, 0), sig); yy, xx = np.mgrid[0:H:st, 0:W:st]; tv = tv[yy, xx]
        def res(u):
            q = q0 + SCALE * (u - 1); mk, hit = model(q, xx, yy, c0, CUT, m=MARGIN * MM, w=w)
            return np.r_[np.where(hit, mk - tv, 0).ravel(), .5 * q[7:9] / .02]
        u = least_squares(res, u, diff_step=3e-3, loss='soft_l1', max_nfev=30).x
    q = q0 + SCALE * (u - 1)
    # the control: ideal stickers through this camera, with each cut's radius right and wrong
    yy, xx = np.mgrid[0:H:2, 0:W:2]; b = t[yy, xx] > .5; ctl = {}
    for lab, cut in (('ideal', CUT), ('outer -4%', (C, CUT[1] * .96, C, CUT[3])), ('outer +4%', (C, CUT[1] * 1.04, C, CUT[3])),
                     ('inner -4%', (C, CUT[1], C, CUT[3] * .96)), ('inner +4%', (C, CUT[1], C, CUT[3] * 1.04))):
        a, hit = model(q, xx, yy, c0, cut, m=MARGIN * MM); a = (a > .5) & hit; ctl[lab] = 2 * (a & b & hit).sum() / (a.sum() + (b & hit).sum())
    # The dodecahedron looks the same turned a fifth about the face in front: take the turn whose colours match.
    face = PHOTOS[name][3]; rot = cv2.Rodrigues(q[:3])[0]; best = None
    for k in range(5):
        r2 = rot @ cv2.Rodrigues(F[face] * 2 * np.pi * k / 5)[0]; q2 = np.r_[cv2.Rodrigues(r2)[0].ravel(), q[3:]]
        o, d = rays(q2, xx, yy, c0); den = d @ F.T; s = np.where(den < 0, (1 - F @ o) / den, -np.inf); f = s.argmax(-1)
        mk, hit = model(q2, xx, yy, c0, CUT, m=MARGIN * MM); on = (mk > .9) & hit & b
        e = np.abs(COLORS[f][on] - im[yy, xx][on]).mean()
        if best is None or e < best[0]: best = (e, r2)
    return name, best[1], q, rms, ctl, best[0]

def cam_of(out, rot, q, W, H, **more):
    return dict(out=out, R=rot.ravel().tolist(), t=[q[3], q[4], float(np.exp(q[5]))], f=float(np.exp(q[6])), cx=W / 2 + 1000 * q[7], cy=H / 2 + 1000 * q[8], W=W, H=H, **more)

def render(cams, path):
    json.dump(cams, open(path, 'w'))
    r = subprocess.run('npx vitest run -c tools/curvydino4/vitest.config.ts render', shell=True, env={**os.environ, 'CAMS': path}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-2000:])

KINDS = ['corner', 'wing', 'edge', 'star', 'core']
def compare(im, out):
    """Dice, IoU, Dice per kind, sticker counts, and the row of the sheet."""
    col = cv2.imread(out + '.ppm'); mk = cv2.imread(out + '_mask.pgm', 0); ids = cv2.imread(out + '_id.pgm', 0)
    b = (sticker_mask(im) > .5) & (mk > 0); a = mk == 255
    # Each photo sticker pixel goes to the kind of the nearest rendered sticker.
    _, lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    near = np.zeros(lab.max() + 1, np.uint8); near[lab[a]] = ids[a]; fam = near[lab]
    dice = lambda x, y: 2 * (x & y).sum() / max(1, x.sum() + y.sum())
    per = {k: dice(a & (ids == i + 1), b & (fam == i + 1)) for i, k in enumerate(KINDS)}
    n = lambda q: sum(s[4] > 60 for s in cv2.connectedComponentsWithStats(q.astype(np.uint8))[2][1:])
    cs, _ = cv2.findContours(a.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); o = im.copy(); cv2.drawContours(o, cs, -1, (255, 0, 255), 1)
    return dice(a, b), (a & b).sum() / (a | b).sum(), per, (n(a), n(b)), np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), o])

if __name__ == '__main__':
    with Pool(3) as pool: got = pool.map(fit_camera, PHOTOS, chunksize=1)
    cams = [cam_of(OUT + n.replace(' ', '_'), rot, q, 1000, 1000) for n, rot, q, *_ in got]
    render(cams, OUT + 'cams.json'); sheet = []
    for (name, _, _, rms, ctl, ce), cam in zip(got, cams):
        im = cv2.imread(P + PHOTOS[name][0]); d, iou, per, n, row = compare(im, cam['out']); sheet.append(row)
        print(f"{name:12s} corners {rms:.1f}px colour {ce:.0f} Dice {d:.3f} IoU {iou:.3f} | " + ' '.join(f'{k} {v:.3f}' for k, v in per.items()) + f" | stickers {n[0]} vs {n[1]} | " + ' '.join(f'{k} {v:.3f}' for k, v in ctl.items()))
    cv2.imwrite(OUT + 'layover.png', np.vstack(sheet))
