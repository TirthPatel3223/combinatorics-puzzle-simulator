"""Photo layover of the app's own meshes. Run from the repo root: python tools/bauhinia2/layover.py

For each shop photo a perspective camera is fitted (the cut sphere stays fixed), the final meshes are
rendered through it (render.gen.ts), and the sticker masks are compared. Sheets go to fit-out/bauhinia2/.
"""
import json, os, subprocess, sys
from multiprocessing import Pool
import cv2, numpy as np
from scipy.optimize import least_squares

C, R = 1.42, 1.077
MM = 2 * np.sqrt(3 - 1.618033988749895) / (1.618033988749895 ** 2 * 40)
OUT = 'fit-out/bauhinia2/'; P = 'dev-assets/bauhinia2/photos/'

# ---- the dodecahedron of src/megaminx/geometry.ts
E = np.arctan(.5)
ring = lambda a, s: [np.cos(E) * np.sin(np.radians(a)), s * np.sin(E), np.cos(E) * np.cos(np.radians(a))]
F = np.array([[0, 1, 0]] + [ring(a, 1) for a in (0, 72, 144, 216, 288)] + [[0, -1, 0]] + [ring(a, -1) for a in (36, 108, 180, 252, 324)])
adj = lambda i, j: .4 < F[i] @ F[j] < .9
AX = np.array([F[i] + F[j] + F[k] for i in range(12) for j in range(i) for k in range(j) if adj(i, j) and adj(j, k) and adj(i, k)])
AX /= np.linalg.norm(AX, axis=1)[:, None]
VERT = AX / (AX @ F.T).max(1)[:, None]
def corners(f):
    """Corners of a face, clockwise seen from outside."""
    v = VERT[np.abs(VERT @ F[f] - 1) < 1e-9]; u = v[0] - F[f]; w = np.cross(F[f], u)
    return v[np.argsort(-np.arctan2((v - F[f]) @ w, (v - F[f]) @ u))]
def frame(f):
    n = F[f]; u = np.cross([0, 1, 0] if abs(n[1]) < .9 else [0, 0, -1], n); u /= np.linalg.norm(u)
    return u, np.cross(n, u)

# corners read off each photo: a face's five clockwise, or a corner with the three faces round it
def face_points(px, f):
    """Five corners, then the outer end of the ridge that leaves the face at each (settles which way it tilts)."""
    c = corners(f); off = VERT[np.abs(VERT @ F[f] - 1) > 1e-9]
    return np.vstack([c, [off[np.argmax(off @ v)] for v in c]]), np.array(px, float)
def corner_points(k, px):
    """k = the near corner; px = {near corner, then the ring of nine others round it, clockwise from the top left}"""
    fs = [i for i in range(12) if abs(VERT[k] @ F[i] - 1) < 1e-9]
    if np.cross(F[fs[0]], F[fs[1]]) @ F[fs[2]] > 0: fs = [fs[0], fs[2], fs[1]]
    pts = [VERT[k]]
    for f in fs:  # clockwise faces; each gives its corners after the near one, the last is shared with the next face
        c = corners(f); i = np.argmin(np.linalg.norm(c - VERT[k], axis=1)); c = np.roll(c, -i, axis=0)
        pts += [c[1], c[2], c[3]] 
    return np.array(pts), np.array(px, float)
PHOTOS = {
  'white face': ('cub_16925966085Ma.jpg', face_points([(702, 250), (785, 610), (492, 790), (233, 610), (333, 255), (747, 168), (913, 612), (490, 920), (88, 605), (250, 158)], 0), 'fitted'),
  'grey face': ('cub_1692596610JyT.jpg', face_points([(704, 249), (824, 571), (535, 771), (254, 575), (348, 249), (750, 152), (910, 600), (520, 908), (112, 620), (283, 170)], 6), 'fitted'),
  'two turns': ('cub_1692596604GtY.jpg', corner_points(0, [(492, 553), (243, 397), (335, 138), (655, 138), (757, 397), (910, 570), (750, 856), (492, 856), (240, 856), (88, 570)]), 'held out'),
}

def sticker_mask(im):
    v = im.max(2).astype(np.float32); return np.clip((v - 88) / 45, 0, 1)

def rays(q, xx, yy, c0):
    rot = cv2.Rodrigues(q[:3])[0]; t = np.array([q[3], q[4], np.exp(q[5])]); f = np.exp(q[6])
    d = np.stack([(xx - c0[0]) / f, (yy - c0[1]) / f, np.ones_like(xx, float)], -1) @ rot
    return -rot.T @ t, d

def model(q, xx, yy, c0, c=C, r=R, m=1.35 * MM, k=.006, w=.006):
    """(soft sticker mask, silhouette) of the ideal solved puzzle through a camera."""
    o, d = rays(q, xx, yy, c0); den = d @ F.T; num = 1 - F @ o
    with np.errstate(divide='ignore', invalid='ignore'): s = num / den
    inn = np.where(den < 0, s, -np.inf); out = np.where(den > 0, s, np.inf)
    f = inn.argmax(-1); near = inn.max(-1); hit = near < out.min(-1)
    p = o + near[..., None] * d
    ds = []
    cosfg = F[f] @ F.T; gap = 1 - p @ F.T; sin = np.sqrt(np.maximum(1 - cosfg ** 2, 1e-9))
    ds.append(np.where((cosfg > .4) & (cosfg < .9), gap / sin, 9).min(-1) - m)
    cen = c * AX; h = cen @ F.T - 1  # axis x face
    for a in range(20):
        ha = h[a][f]; rr = np.sqrt(np.maximum(r * r - ha ** 2, 0)); foot = cen[a] - ha[..., None] * F[f]
        ds.append(np.where(rr > 0, np.abs(np.linalg.norm(p - foot, axis=-1) - rr), 9) - m)
    ds = np.array(ds); lo = ds.min(0); soft = lo - k * np.log(np.exp(-np.minimum((ds - lo) / k, 60)).sum(0))
    return np.where(hit, 1 / (1 + np.exp(-np.clip(soft / w, -40, 40))), 0), hit

def fit(job):
    name, f0 = job
    fn, (obj, px), kind = PHOTOS[name]; im = cv2.imread(P + fn); H, W = im.shape[:2]; c0 = (W / 2, H / 2)
    K = np.array([[f0, 0, c0[0]], [0, f0, c0[1]], [0, 0, 1]])
    _, rv, tv = cv2.solvePnP(obj, px, K, None, flags=cv2.SOLVEPNP_SQPNP); rv = rv.ravel(); tv = tv.ravel()
    rms = np.sqrt(((cv2.projectPoints(obj, rv, tv, K, None)[0][:, 0] - px) ** 2).sum(1).mean())
    q0 = np.r_[rv, tv[:2], np.log(tv[2]), np.log(f0)]; sc = np.array([.01, .01, .01, .01, .01, .02, .02])
    t = cv2.GaussianBlur(sticker_mask(im), (0, 0), 1.5); st = 6; yy, xx = np.mgrid[0:H:st, 0:W:st]
    def res(u, ww, kk):
        q = q0 + sc * (u - 1); mk, hit = model(q, xx, yy, c0, w=ww, k=kk)
        return np.where(hit, mk - t[yy, xx], 0).ravel()
    u = np.ones(7)
    for ww in (.02, .006): u = least_squares(res, u, args=(ww, .006), diff_step=3e-3, loss='soft_l1', max_nfev=15).x
    cost = float((res(u, .006, .006) ** 2).sum()); q = q0 + sc * (u - 1); rot = cv2.Rodrigues(q[:3])[0]
    # Controls: the ideal model with this camera, right and wrong radius.
    yy, xx = np.mgrid[0:H:2, 0:W:2]; b = sticker_mask(im)[yy, xx] > .5; ctl = {}
    for lab, dr in (('fitted', 0), ('r-4%', -.04 * R), ('r+4%', .04 * R)):
        a, hit = model(q, xx, yy, c0, r=R + dr); a = (a > .5) & hit; ctl[lab] = 2 * (a & b & hit).sum() / (a.sum() + (b & hit).sum())
    slug = name.replace(' ', '_')
    return name, dict(out=OUT + slug, R=rot.ravel().tolist(), t=[q[3], q[4], float(np.exp(q[5]))], f=float(np.exp(q[6])), cx=c0[0], cy=c0[1], W=W, H=H), rms, ctl, cost

KINDS = ['corner', 'edge', 'petal', 'triangle', 'centre']
if __name__ == '__main__':
    starts = [(n, f0) for n in PHOTOS for f0 in (1500., 2200., 3500.)]
    with Pool(9) as pool: every = pool.map(fit, starts, chunksize=1)
    got = [min((g for g in every if g[0] == n), key=lambda g: g[4])[:4] for n in PHOTOS]
    json.dump([g[1] for g in got], open(OUT + 'cams.json', 'w'))
    r = subprocess.run('npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts render', shell=True, env={**os.environ, 'CAMS': OUT + 'cams.json'}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-2000:])
    sheet = []
    for name, cam, rms, ctl in got:
        im = cv2.imread(P + PHOTOS[name][0]); col = cv2.imread(cam['out'] + '.ppm'); mk = cv2.imread(cam['out'] + '_mask.pgm', 0); ids = cv2.imread(cam['out'] + '_id.pgm', 0)
        b = (sticker_mask(im) > .5) & (mk > 0); a = mk == 255
        # Each photo sticker pixel goes to the family of the nearest rendered sticker.
        _, lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        near = np.zeros(lab.max() + 1, np.uint8); near[lab[a]] = ids[a]; fam = near[lab]
        dice = lambda x, y: 2 * (x & y).sum() / max(1, x.sum() + y.sum())
        per = {k: dice(a & (ids == i + 1), b & (fam == i + 1)) for i, k in enumerate(KINDS)}
        x = (a & b).sum() / (a | b).sum()
        n = lambda q: sum(s[4] > 60 for s in cv2.connectedComponentsWithStats(q.astype(np.uint8))[2][1:])
        print(f"{name:11s} {PHOTOS[name][2]:9s} corners {rms:4.1f}px  z {cam['t'][2]:.2f}  Dice {dice(a, b):.3f} IoU {x:.3f} | " + ' '.join(f'{k} {v:.3f}' for k, v in per.items()) + f" | stickers {n(a)} vs {n(b)} | ideal: " + ' '.join(f'{k} {v:.3f}' for k, v in ctl.items()))
        cs, _ = cv2.findContours(a.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); o = im.copy(); cv2.drawContours(o, cs, -1, (255, 0, 255), 1)
        sheet.append(np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), o]))
    cv2.imwrite(OUT + 'layover.png', np.vstack(sheet))
