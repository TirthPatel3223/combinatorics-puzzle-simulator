"""A small perspective z-buffer for the triangles written by dump.gen.ts."""
import numpy as np
from numba import njit

OUT = 'fit-out/super-cuboids'


def load(name):
    t = np.fromfile(f'{OUT}/{name}.bin', np.float32).reshape(-1, 15).astype(np.float64)
    return t


@njit(cache=True, fastmath=True)
def _fill(P, Z, w, h):
    """P (n,3,2) image points, Z (n,3) inverse depths: index of the nearest triangle at every pixel."""
    zb = np.zeros((h, w)); ib = np.full((h, w), -1, np.int32)
    for i in range(len(P)):
        x0, y0 = P[i, 0]; x1, y1 = P[i, 1]; x2, y2 = P[i, 2]
        area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(area) < 1e-12 or Z[i].min() <= 0: continue
        xa = max(0, int(np.floor(min(x0, x1, x2) - .5))); xb = min(w - 1, int(np.ceil(max(x0, x1, x2) + .5)))
        ya = max(0, int(np.floor(min(y0, y1, y2) - .5))); yb = min(h - 1, int(np.ceil(max(y0, y1, y2) + .5)))
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                px = x + .5; py = y + .5
                a = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area
                b = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area
                c = 1 - a - b
                if a < -1e-9 or b < -1e-9 or c < -1e-9: continue
                z = a * Z[i, 0] + b * Z[i, 1] + c * Z[i, 2]
                if z > zb[y, x]: zb[y, x] = z; ib[y, x] = i
    return ib


def rot(v):
    t = np.linalg.norm(v)
    if t < 1e-12: return np.eye(3)
    k = v / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def project(cam, X, size):
    """cam: rotation vector, x, y, distance, focal length / image width. Camera looks along -z, image y runs down."""
    w, h = size
    Y = X @ rot(cam[:3]).T
    d = cam[5] - Y[..., 2]
    f = cam[6] * w
    return np.stack([w / 2 + f * (Y[..., 0] + cam[3]) / d, h / 2 - f * (Y[..., 1] + cam[4]) / d], -1), 1 / d


def render(tris, cam, size, shade=True):
    """Colour image, kind (−1 none, 0 plastic, 1 sticker) and triangle index."""
    V = tris[:, :9].reshape(-1, 3, 3)
    P, Z = project(cam, V, size)
    # Everything is closed and outward, so what faces away is hidden. Image y runs down.
    e, g = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
    front = np.nonzero(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0] < 0)[0]
    ib = _fill(P[front], Z[front], size[0], size[1]); ib = np.where(ib >= 0, front[ib], -1)
    if shade is None: return ib
    n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]) @ rot(cam[:3]).T
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    l = np.array([.35, .55, .76]); s = .62 + .38 * np.abs(n @ l) if shade else np.ones(len(n))
    col = np.clip(tris[:, 10:13] * s[:, None], 0, 1)
    img = np.ones((size[1], size[0], 3)); m = ib >= 0
    img[m] = col[ib[m]]
    kind = np.full(ib.shape, -1, np.int8); kind[m] = tris[ib[m], 9]
    return (img[..., ::-1] * 255).astype(np.uint8), kind, ib


def view(az, el, dist=16., f=2.2):
    a, e = np.radians(az), np.radians(el)
    Ry = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]])
    import cv2
    return np.r_[cv2.Rodrigues(Rx @ Ry)[0].ravel(), 0, 0, dist, f]


if __name__ == '__main__':
    import sys, cv2
    out, cols, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
    ts = []
    for a in names:
        nm, *r = a.split(':'); az, el = (float(r[0]), float(r[1])) if r else (35, 28)
        im = render(load(nm), view(az, el), (560, 560))[0].copy(); cv2.putText(im, a, (6, 16), 0, .5, (0, 0, 200), 1); ts.append(im)
    while len(ts) % cols: ts.append(np.full_like(ts[0], 255))
    cv2.imwrite(out, np.vstack([np.hstack(ts[i:i + cols]) for i in range(0, len(ts), cols)]))
