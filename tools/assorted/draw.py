"""Draws the meshes of layover.gen.ts from a few sides: python tools/assorted/draw.py out.png id[:azimuth,elevation]..."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from scipy.spatial.transform import Rotation as Rot
def draw(arg, s=430, which='right', at=None):
    name, _, a = arg.partition(':'); az, el = (float(x) for x in (a or '28,24').split(','))
    M = json.load(open(f'fit-out/assorted/mesh/{name}.json')); R = (Rot.from_euler('x', el, degrees=True) * Rot.from_euler('y', -az, degrees=True)).as_matrix(); T, C, W = [], [], []
    pal = np.array([[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in M['colors']] + [[25, 24, 23]]) / 255.
    poses = M.get('poses', {}).get(at) if at else None
    for k, b in enumerate(M[which]):
        if not b['i']: continue
        p = np.array(b['p']).reshape(-1, 3)
        if poses: p = p @ np.array(poses[k]).reshape(3, 3).T
        t = np.array(b['i']).reshape(-1, 3); T.append(p[t] @ R.T); C.append(np.array(b['c'])[t[:, 0]]); W.append(np.full(len(t), k))
    T, C, W = np.concatenate(T), np.concatenate(C), np.concatenate(W); r = np.linalg.norm(T, axis=2).max(); d = 7 * r; z = d - T[..., 2]; q = np.stack([T[..., 0], -T[..., 1]], -1) / z[..., None] * d / r * s * .46 + s / 2
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(n, axis=1); ok = l > 1e-12; n[ok] /= l[ok, None]
    im = np.full((s, s, 3), 235, np.uint8); zb = np.full((s, s), np.inf); L = np.array([.3, .5, .81])
    e1, e2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; area = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; use = ok & (area < -1e-9)
    for i in np.where(use)[0]:
        x0, y0 = np.maximum(np.floor(q[i].min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(q[i].max(0)).astype(int) + 1, s)
        if x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); px, py = gx - q[i, 0, 0], gy - q[i, 0, 1]
        u = (px * e2[i, 1] - py * e2[i, 0]) / area[i]; v = (py * e1[i, 0] - px * e1[i, 1]) / area[i]; m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        if not m.any(): continue
        w = 1 / z[i]; zz = 1 / (w[0] + u * (w[1] - w[0]) + v * (w[2] - w[0])); near = m & (zz < zb[y0:y1, x0:x1])
        zb[y0:y1, x0:x1][near] = zz[near]; im[y0:y1, x0:x1][near] = np.clip(pal[C[i] if C[i] >= 0 else -1] * (.45 + .62 * max(0, n[i] @ L)) * 255, 0, 255)
    cv2.putText(im, arg[-40:], (4, 14), cv2.FONT_HERSHEY_SIMPLEX, .38, (0, 0, 200), 1); return im
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    out, *ids = sys.argv[1:]; n = min(5, len(ids))
    with ProcessPoolExecutor(6) as ex: I = list(ex.map(draw, ids))
    while len(I) % n: I.append(np.full_like(I[0], 255))
    cv2.imwrite(out, np.vstack([np.hstack(I[i:i + n]) for i in range(0, len(I), n)]))
