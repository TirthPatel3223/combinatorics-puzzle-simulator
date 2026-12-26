"""Ideal sticker mask of the AJ 4x4 Curvy Dinominx seen through a perspective camera.

Units: the distance from the puzzle centre to a face is 1; the frame is src/megaminx/geometry.ts. Every corner
axis carries two cuts of one family: spheres (centre c on the axis, radius r) or cones (apex a on the axis,
half angle b). Cut parameters are (c1, r1, c2, r2) or (a1, b1, a2, b2), the small cap first.
"""
import cv2, numpy as np
from scipy.optimize import least_squares

MM = 2 * np.sqrt(3 - 1.618033988749895) / (1.618033988749895 ** 2 * 40)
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

def face_points(px, outline, f):
    """Five corners of the face clockwise; then the silhouette clockwise, from the outer end of the ridge at the first corner."""
    c = corners(f); off = VERT[np.abs(VERT @ F[f] - 1) > 1e-9]; far = off[off @ F[f] < 0]
    obj = list(c)
    for i in range(5):
        obj.append(off[np.argmax(off @ c[i])]); obj.append(far[np.argmax(far @ (c[i] + c[(i + 1) % 5]))])
    return np.array(obj), np.array(list(px) + list(outline), float)

P = 'dev-assets/dodeca9/aj-4x4-curvy-dinominx-1/photos/'
OUT = 'fit-out/curvydino4/'
PHOTOS = {  # file, the front face's corners, the silhouette's corners (both clockwise, pixels), face of src/megaminx/geometry.ts
  'white face': ('cubicle-2.jpg', [(637, 262), (725, 575), (470, 752), (217, 575), (307, 262)],
                 [(707.8, 155.0), (828.0, 364.5), (846.9, 610.7), (683.6, 806.4), (456.5, 896.6), (219.6, 804.6), (65.5, 610.7), (76.2, 357.5), (218.8, 147.9), (453.8, 84.4)], 0),
  'grey face': ('cubicle-4.jpg', [(508, 212), (798, 405), (693, 742), (338, 745), (235, 405)],
                [(503.7, 47.2), (752.8, 141.2), (933.5, 353.6), (915.7, 628.6), (772.8, 862.1), (501.0, 934.6), (239.9, 869.7), (82.5, 638.4), (71.9, 373.2), (235.8, 144.6)], 6),
  'orange face': ('cubicle-6.jpg', [(685, 262), (775, 568), (508, 752), (243, 572), (342, 262)],
                  [(743.4, 152.0), (878.7, 370.9), (898.5, 617.8), (730.6, 824.4), (501.3, 909.2), (259.5, 820.6), (104.0, 619.1), (116.6, 364.7), (257.7, 154.4), (496.5, 93.0)], 10),
  'blue face': ('cubicle-7.jpg', [(660, 248), (742, 545), (490, 728), (238, 552), (325, 252)],
                [(722.8, 164.4), (864.5, 382.8), (878.4, 614.9), (726.6, 833.4), (495.4, 905.3), (260.6, 833.7), (102.3, 626.1), (114.1, 393.6), (247.9, 171.4), (488.1, 119.5)], 3),
}

def sticker_mask(im):
    v = im.max(2).astype(np.float32); return np.clip((v - 88) / 45, 0, 1)

def rays(q, xx, yy, c0):
    rot = cv2.Rodrigues(q[:3])[0]; t = np.array([q[3], q[4], np.exp(q[5])]); f = np.exp(q[6])
    ox, oy = (q[7] * 1000, q[8] * 1000) if len(q) > 7 else (0, 0)
    d = np.stack([(xx - c0[0] - ox) / f, (yy - c0[1] - oy) / f, np.ones_like(xx, float)], -1) @ rot
    return -rot.T @ t, d

def edge_dist(p, f, fam, a, b):
    """Unsigned distance along the face to the nearest line of the cut (a, b), over all 20 axes."""
    best = np.full(f.shape, 9.0)
    for ax in AX:
        if fam == 'sphere':
            h = (a * ax @ F.T - 1)[f]; rr = b * b - h * h
            foot = a * ax - h[..., None] * F[f]
            d = np.where(rr > 0, np.abs(np.linalg.norm(p - foot, axis=-1) - np.sqrt(np.maximum(rr, 0))), 9)
        else:
            v = p - a * ax; al = v @ ax; rad = np.sqrt(np.maximum((v * v).sum(-1) - al ** 2, 1e-12))
            g = al * np.sin(b) - rad * np.cos(b)
            grad = np.sin(b) * ax - np.cos(b) * (v - al[..., None] * ax) / rad[..., None]
            n = F[f]; grad = grad - (grad * n).sum(-1)[..., None] * n
            d = np.where(al > 0, np.abs(g) / np.maximum(np.linalg.norm(grad, axis=-1), 1e-3), 9)
        best = np.minimum(best, d)
    return best

def model(q, xx, yy, c0, cut, fam='sphere', m=1.3 * MM, k=.006, w=.006):
    """(soft sticker mask, silhouette) of the solved puzzle through a camera."""
    o, d = rays(q, xx, yy, c0); den = d @ F.T; num = 1 - F @ o
    with np.errstate(divide='ignore', invalid='ignore'): s = num / den
    inn = np.where(den < 0, s, -np.inf); out = np.where(den > 0, s, np.inf)
    f = inn.argmax(-1); near = inn.max(-1); hit = near < out.min(-1)
    p = o + np.where(hit, near, 0)[..., None] * d
    cosfg = F[f] @ F.T; gap = 1 - p @ F.T; sin = np.sqrt(np.maximum(1 - cosfg ** 2, 1e-9))
    ds = np.array([np.where((cosfg > .4) & (cosfg < .9), gap / sin, 9).min(-1),
                   edge_dist(p, f, fam, cut[0], cut[1]), edge_dist(p, f, fam, cut[2], cut[3])]) - m
    lo = ds.min(0); soft = lo - k * np.log(np.exp(-np.minimum((ds - lo) / k, 60)).sum(0))
    return np.where(hit, 1 / (1 + np.exp(-np.clip(soft / w, -40, 40))), 0), hit

def start_camera(name, shape):
    """Camera from the corners alone: rotation, shift, log distance, log focal length, principal point / 1000."""
    fn, px, outline, face = PHOTOS[name]; H, W = shape; obj, img = face_points(px, outline, face); best = None
    def res(q):
        R = cv2.Rodrigues(q[:3])[0]; c = obj @ R.T + [q[3], q[4], np.exp(q[5])]
        uv = np.exp(q[6]) * c[:, :2] / c[:, 2:] + [W / 2 + 1000 * q[7], H / 2 + 1000 * q[8]]
        return np.r_[(uv - img).ravel(), q[7:9] / .03]
    for f0 in (1500., 2500., 4500.):
        K = np.array([[f0, 0, W / 2], [0, f0, H / 2], [0, 0, 1.]])
        _, rv, tv = cv2.solvePnP(obj, img, K, None, flags=cv2.SOLVEPNP_SQPNP); rv, tv = rv.ravel(), tv.ravel()
        s = least_squares(res, np.r_[rv, tv[:2], np.log(tv[2]), np.log(f0), 0, 0], x_scale=[.01, .01, .01, .01, .01, .02, .02, .01, .01], loss='soft_l1', f_scale=3)
        if best is None or s.cost < best.cost: best = s
    return best.x, np.sqrt((res(best.x)[:-2] ** 2).mean() * 2)
