"""Fits a homography from the layout to each photo, by finding the dials in it. Prints how far the dials are from where the layout has
them, the radii, and the outline. python tools/clocks/fit.py [id ...]"""
import json, subprocess, sys
import cv2, numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, 'tools/clocks')
from photos import CORNERS, PHOTOS

L = json.loads(subprocess.run(['node', 'tools/clocks/layouts.mjs'], capture_output=True, text=True, encoding='utf8').stdout)

def project(H, p):
    q = np.c_[np.asarray(p, float), np.ones(len(p))] @ H.T
    return q[:, :2] / q[:, 2:]

def seed(c, pitch, deg):
    a = np.deg2rad(deg)
    # Layout x right, y up; the photo's y goes down.
    return np.array([[pitch * np.cos(a), pitch * np.sin(a), c[0]], [pitch * np.sin(a), -pitch * np.cos(a), c[1]], [0, 0, 1.]])

def scale(H, p):
    e = 1e-3
    a, b, c = project(H, [p, (p[0] + e, p[1]), (p[0], p[1] + e)])
    return np.sqrt(abs((b - a)[0] * (c - a)[1] - (b - a)[1] * (c - a)[0])) / e

def find(im, H, dials):
    """Centres (px) and equivalent radii (pitches) of the dials, by colour."""
    h, w = im.shape[:2]
    c = project(H, dials)
    look = lambda pts: np.median([im[int(y), int(x)] for x, y in pts if 0 <= x < w and 0 <= y < h], axis=0)
    ring = np.array([(np.cos(t), np.sin(t)) for t in np.arange(0, 6.28, .4)]) * .24
    dial = look(np.concatenate([project(H, np.asarray(d) + ring) for d in dials]))
    plate = look(np.concatenate([project(H, np.asarray(d) + ring / .24 * .44) for d in dials]))
    near = np.linalg.norm(im - dial, axis=2) < np.linalg.norm(im - plate, axis=2)
    out = []
    for (x, y), d in zip(c, dials):
        s = scale(H, d)
        r = int(s * .47)
        x0, y0 = int(x) - r, int(y) - r
        if x0 < 0 or y0 < 0 or x0 + 2 * r >= w or y0 + 2 * r >= h: out.append(None); continue
        yy, xx = np.mgrid[y0:y0 + 2 * r, x0:x0 + 2 * r]
        m = near[y0:y0 + 2 * r, x0:x0 + 2 * r] & ((xx - x) ** 2 + (yy - y) ** 2 < r * r)
        m = ndimage.binary_opening(ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=1)), iterations=max(1, r // 12))
        lab, n = ndimage.label(m)
        if not n: out.append(None); continue
        k = np.argmax(ndimage.sum(m, lab, range(1, n + 1))) + 1
        m = lab == k
        out.append((xx[m].mean() + .5, yy[m].mean() + .5, np.sqrt(m.sum() / np.pi) / s))
    return out, dial, plate

def fit(name, photo, layout=None, rounds=6, H=None):
    f, c, pitch, deg = photo[:4]
    im = np.array(Image.open(f).convert('RGB')).astype(float)
    dials = np.array((layout or L[name])['dials'])
    H = seed(c, pitch, deg) if H is None else H
    for _ in range(rounds):
        got, dial, plate = find(im, H, dials)
        ok = [i for i, g in enumerate(got) if g and g[2] > .15]
        H, keep = cv2.findHomography(dials[ok].astype(np.float32), np.array([got[i][:2] for i in ok], np.float32), cv2.RANSAC, pitch * .05)
    back = np.linalg.inv(H)
    P = project(back, [got[i][:2] for i in ok])
    err = np.linalg.norm(P - dials[ok], axis=1)
    return dict(H=H, im=im, ok=ok, at=P, err=err, r=np.array([got[i][2] for i in ok]), dial=dial, plate=plate, inliers=int(keep.sum()))

def fit_line(name, photo):
    """For the 4 x 4 maze, whose dials have the colour of the plate: by its red line, from the bends of it marked in the photo."""
    from scipy.optimize import least_squares
    f, px, side = photo[:3]; im = np.array(Image.open(f).convert('RGB')).astype(float); D = np.array(L[name]['dials']); path = D[json.load(open('fit-out/clocks/specs.json'))[name]['maze']]
    bends = [i for i in range(1, 15) if np.linalg.norm(path[i + 1] + path[i - 1] - 2 * path[i]) > .1]
    H = cv2.findHomography(path[[0, *bends, 15]].astype(np.float32), np.array(px, np.float32), cv2.RANSAC, 12)[0]
    red = (im[..., 0] - im[..., 1] > 90) & (im[..., 1] < 95); y, x = np.nonzero(ndimage.binary_opening(red, iterations=2)); pick = np.random.default_rng(1).permutation(len(x))[:4000]; P = np.c_[x, y][pick] + .5
    A, B_ = path[:-1], path[1:]
    def res(h):
        q = project(np.linalg.inv(np.append(h, 1).reshape(3, 3)), P)[:, None]; t = np.clip(((q - A) * (B_ - A)).sum(2), 0, 1)[..., None]; return np.linalg.norm(q - A - t * (B_ - A), axis=2).min(1)
    s = np.abs((H / H[2, 2]).ravel()[:8]) + 1e-6; o = least_squares(res, (H / H[2, 2]).ravel()[:8], x_scale=s, loss='soft_l1', f_scale=.05); H = np.append(o.x, 1).reshape(3, 3)
    look = lambda p: np.median([im[int(b), int(a)] for a, b in project(H, p)], axis=0); plate = look(np.array(L[name]['pins']) * .02 + (0, 2.1))
    d = res(o.x); print('   red line: mean distance from the middle of the line', round(d.mean(), 4), '(width / 4 =', .15 / 4, 'if it lies right)')
    return dict(H=H, im=im, err=d, r=np.array([.47]), dial=plate, plate=plate, inliers=16)

def fit_corners(name, photo):
    """The same from four or more dials marked in the photo. Every way round is tried; the red marks at twelve decide."""
    f, px, side = photo[:3]; D = np.array(L[name]['dials']); r = np.hypot(*D.T)
    at = np.array(photo[3]) if len(photo) > 3 else sorted(D[r > r.max() - 1e-6], key=lambda p: np.arctan2(p[0], p[1])); best = None
    for k in range(len(at)):
        H = cv2.findHomography(np.array(at, np.float32), np.roll(np.array(px, np.float32), k, axis=0))[0]
        g = fit(name, (f, None, scale(H, (0, 0)), None), H=H); R = .405 if 'hexagram' in name else .445
        look = lambda a: np.mean([max((lambda q: q[0] - max(q[1], q[2]))(g['im'][int(np.clip(y + j, 0, g['im'].shape[0] - 1)), int(np.clip(x + i, 0, g['im'].shape[1] - 1))]) for i in (-1, 0, 1) for j in (-1, 0, 1)) for x, y in project(g['H'], D + R * np.array([np.sin(a), np.cos(a)]))])
        red = look(0) - np.mean([look(a * np.pi / 6) for a in range(1, 12)])
        # On a solved clock the pointers say it more clearly than the small marks.
        R = .17; red += .5 * (look(0) - np.mean([look(a * np.pi / 6) for a in range(3, 10)]))
        if 'maze' in name:
            m = D[json.load(open('fit-out/clocks/specs.json'))[name]['maze']]; q = project(g['H'], (m[1:] + m[:-1]) / 2).astype(int); red = np.mean([g['im'][y, x, 0] - g['im'][y, x, 1] for x, y in q])
        if best is None or g['inliers'] * 10 + red > best[0]: best = (g['inliers'] * 10 + red, g)
    return best[1]

if __name__ == '__main__':
    for name in sys.argv[1:] or PHOTOS:
        for ph in PHOTOS[name]:
            r = fit(name, ph)
            print(f"{name:38s} {ph[0].split('/')[-1]:46s} dials {r['inliers']}/{len(L[name]['dials'])} err mean {r['err'].mean():.4f} max {r['err'].max():.4f} dialR {np.median(r['r']):.3f}±{r['r'].std():.3f}  dial {r['dial'].astype(int)} plate {r['plate'].astype(int)}")
