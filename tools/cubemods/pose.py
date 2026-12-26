"""Camera of a photo of a cube, from its outline alone, and its three visible faces flattened.

The cube is [-1, 1]^3 seen with +y up, +z the face on the left and +x the one on the right (or z in front).
cam = rotation vector (3), x, y, log distance, log focal length / width : as in layover.py.
"""
import numpy as np, cv2, itertools
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

RING = np.array([[-1, 1, -1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, 1]], float)  # clockwise on the picture, from the far top corner

def project(cam, P, w, h):
    Q = R.from_rotvec(cam[:3]).apply(P); z = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * w
    return np.c_[w / 2 + f * (Q[:, 0] / z + cam[3]), h / 2 - f * (Q[:, 1] / z + cam[4])]

def outline(im, bg=None, thr=26):
    """Mask of the thing on a plain backdrop: what differs from a smooth model of the border's colours, holes filled."""
    h, w = im.shape[:2]; lab = cv2.cvtColor(cv2.GaussianBlur(im, (5, 5), 0), cv2.COLOR_BGR2LAB).astype(float)
    y, x = np.mgrid[:h, :w]; m = max(6, w // 40); b = np.zeros((h, w), bool); b[:m] = b[-m:] = 1; b[:, :m] = b[:, -m:] = 1
    A = np.stack([np.ones(h * w), x.ravel() / w, y.ravel() / h, (x * y).ravel() / w / h], 1); d = np.zeros((h, w))
    for c in range(3):
        k = np.linalg.lstsq(A[b.ravel()], lab[..., c][b], rcond=None)[0]; d += ((lab[..., c] - (A @ k).reshape(h, w)) * (1 if c else .7)) ** 2
    d = np.sqrt(d); mask = (d > thr).astype(np.uint8)
    dark = (im.max(2) < 85).astype(np.uint8) | ((im.max(2).astype(int) - im.min(2)) > 60).astype(np.uint8)
    return mask, dark

def hexagon(mask):
    """The six corners of the mask's hull: straight sides fitted to it and intersected."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask); big = lab == 1 + np.argmax(st[1:, 4])
    c = max(cv2.findContours(big.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); H = cv2.convexHull(c)[:, 0].astype(float)
    per = np.linalg.norm(H - np.roll(H, -1, 0), axis=1).sum(); D = [H[0]]
    for a, b in zip(H, np.roll(H, -1, 0)):
        k = int(np.linalg.norm(b - a) // 1) + 1; D += [a + (b - a) * (i + 1) / k for i in range(k)]
    D = np.array(D[1:])
    for e in np.linspace(.005, .08, 60):
        q = cv2.approxPolyDP(H.astype(np.float32)[:, None], e * per, True)[:, 0]
        if len(q) <= 6: break
    if len(q) != 6: return None, big
    idx = [int(np.argmin(np.linalg.norm(D - p, axis=1))) for p in q]; lines = []
    for i in range(6):
        a, b = idx[i], idx[(i + 1) % 6]; s = D[np.arange(a, b if b > a else b + len(D)) % len(D)]; k = len(s); s = s[int(k * .18):max(int(k * .82), int(k * .18) + 2)]
        vx, vy, x0, y0 = cv2.fitLine(s.astype(np.float32), cv2.DIST_L1, 0, .01, .01).ravel(); lines.append((np.array([x0, y0]), np.array([vx, vy])))
    out = []
    for i in range(6):
        (p, u), (q0, v) = lines[i - 1], lines[i]; t = np.linalg.solve(np.array([u, -v]).T, q0 - p)[0]; out.append(p + t * u)
    return np.array(out), big

def solve(six, w, h, ring=RING, inner=None):
    """Camera from the six outline corners in any order; `inner` = the near corner if known."""
    c = six.mean(0); a = np.arctan2(six[:, 1] - c[1], six[:, 0] - c[0]); six = six[np.argsort(a)]; best = None; size = np.linalg.norm(six - c, axis=1).mean()
    for s in range(6):
        T = np.roll(six, s, 0)
        # upright: the ring's first corner is among the two highest
        if np.sum(T[:, 1] < T[0, 1]) > 2: continue
        P, Y = (ring, T) if inner is None else (np.r_[ring, [[1, 1, 1]]], np.r_[T, [inner]])
        for ry, rx in itertools.product((-.9, -.5, -.2), (.2, .5, .8)):
            q = np.r_[(R.from_euler('x', rx) * R.from_euler('y', ry)).as_rotvec(), 0, 0, np.log(9.), np.log(9 * size / 1.45 / w)]
            q[3:5] = [(c[0] - w / 2) / (np.exp(q[6]) * w), -(c[1] - h / 2) / (np.exp(q[6]) * w)]
            r = least_squares(lambda v: np.r_[(project(v, P, w, h) - Y).ravel(), 1.5 * (v[5] - np.log(9.))], q, loss='soft_l1', f_scale=3, max_nfev=80)
            near = R.from_rotvec(r.x[:3]).apply([[1, 1, 1]])[0, 2]; up = R.from_rotvec(r.x[:3]).apply([[0, 1, 0]])[0, 1]
            if near < .5 or up < .1: continue
            if best is None or r.cost < best[1].cost: best = (T, r)
    if best is None: return None, 99
    e = project(best[1].x, ring, w, h) - best[0]; return best[1].x, float(np.sqrt((e ** 2).sum(1).mean()))

FACES = {'z': ([0, 0, 1], [1, 0, 0], [0, 1, 0]), 'x': ([1, 0, 0], [0, 0, -1], [0, 1, 0]), 'y': ([0, 1, 0], [1, 0, 0], [0, 0, -1])}
def flat(im, cam, face, n=420, pad=1.06):
    """A face as a square picture seen from outside; its edges at 1/pad of the half width."""
    o, u, v = (np.array(x, float) for x in FACES[face]); h, w = im.shape[:2]; g = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(g * pad, -g * pad)
    p = project(cam, o + X.reshape(-1, 1) * u + Y.reshape(-1, 1) * v, w, h).reshape(n, n, 2).astype(np.float32); return cv2.remap(im, p[..., 0], p[..., 1], cv2.INTER_AREA if False else cv2.INTER_LINEAR, borderValue=(255, 255, 255))

def load(path, crop=None):
    from PIL import Image
    im = Image.open(path).convert('RGBA'); b = Image.new('RGBA', im.size, 'white'); b.alpha_composite(im); im = b.convert('RGB')
    if crop: W, H = im.size; im = im.crop([int(crop[0] * W), int(crop[1] * H), int(crop[2] * W), int(crop[3] * H)])
    if max(im.size) > 1000: im.thumbnail((1000, 1000), Image.LANCZOS)
    return np.array(im)[:, :, ::-1].copy()

def dense(big, k=160):
    c = max(cv2.findContours(big.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); H = cv2.convexHull(c)[:, 0].astype(float); out = []; per = np.linalg.norm(H - np.roll(H, -1, 0), axis=1); s = np.r_[0, np.cumsum(per)]; P = np.r_[H, H[:1]]
    t = np.linspace(0, s[-1], k, endpoint=False); return np.c_[np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])]

def away(D, poly):
    """Distance of points from a closed polygon's sides."""
    a = poly; b = np.roll(poly, -1, 0); d = b - a; t = np.clip(((D[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-9), 0, 1); return np.linalg.norm(D[:, None] - (a + t[..., None] * d), axis=2).min(1)

def by_outline(D, w, h, ring=RING, near=(1, 1, 1)):
    """Camera whose cube has the outline D (points on a convex hull)."""
    lo, hi = D.min(0), D.max(0); c = (lo + hi) / 2; size = (hi - lo).mean() / 2; found = []
    for ry, rx in itertools.product((-1.2, -.95, -.7, -.45, -.2), (.15, .4, .65, .9)):
        q = np.r_[(R.from_euler('x', rx) * R.from_euler('y', ry)).as_rotvec(), 0, 0, np.log(8.), np.log(8 * size / 1.5 / w)]
        q[3:5] = [(c[0] - w / 2) / (np.exp(q[6]) * w), -(c[1] - h / 2) / (np.exp(q[6]) * w)]
        f = lambda v: np.r_[away(D, project(v, ring, w, h)) , .4 * np.linalg.norm(project(v, ring, w, h)[:, None] - D, axis=2).min(1), 1.5 * (v[5] - np.log(8.))]
        r = least_squares(f, q, loss='soft_l1', f_scale=2, max_nfev=25); found.append(r)
    found.sort(key=lambda r: r.cost)
    for r in found[:4]:
        r = least_squares(f, r.x, loss='soft_l1', f_scale=1, max_nfev=120); n = R.from_rotvec(r.x[:3]).apply([near, [0, 1, 0]])
        if n[0, 2] > .8 and n[1, 1] > .1: return r.x, float(np.median(away(D, project(r.x, ring, w, h))))
    return None, 99

def auto(im, thr=26):
    h, w = im.shape[:2]; best = (None, 99, None); mask, dark = outline(im, thr=thr)
    for m in (dark, mask, mask | dark):
        for c in (3, 9):
            m2 = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((c, c), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(m2)
            if n < 2 or st[1:, 4].max() < w * h / 40: continue
            D = dense(lab == 1 + np.argmax(st[1:, 4])); cam, e = by_outline(D, w, h)
            if cam is not None and e < best[1]: best = (cam, e, D)
            if e < .8: return best
    return best
