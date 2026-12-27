"""A depth-buffer renderer for the meshes of mesh.gen.ts, compiled: these puzzles have up to half a million triangles."""
import base64, json, os
os.environ.setdefault('NUMBA_NUM_THREADS', '1')
import numpy as np, numba
from scipy.spatial.transform import Rotation as Rot
@numba.njit(cache=True)
def _fill(q, z, H, W):
    Z = np.full((H, W), np.inf); best = np.full((H, W), -1, np.int64)
    for t in range(len(q)):
        ax, ay = q[t, 0]; ex, ey = q[t, 1, 0] - ax, q[t, 1, 1] - ay; fx, fy = q[t, 2, 0] - ax, q[t, 2, 1] - ay; D = ex * fy - ey * fx
        if D > -1e-9: continue
        x0, x1 = max(0, int(np.ceil(q[t, :, 0].min()))), min(W - 1, int(np.floor(q[t, :, 0].max()))); y0, y1 = max(0, int(np.ceil(q[t, :, 1].min()))), min(H - 1, int(np.floor(q[t, :, 1].max()))); i0, i1, i2 = 1 / z[t, 0], 1 / z[t, 1], 1 / z[t, 2]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                m = ((x - ax) * fy - (y - ay) * fx) / D; n = ((y - ay) * ex - (x - ax) * ey) / D
                if m < -1e-6 or n < -1e-6 or m + n > 1 + 1e-6: continue
                d = 1 / (i0 + m * (i1 - i0) + n * (i2 - i0))
                if d < Z[y, x]: Z[y, x] = d; best[y, x] = t
    return best
def render(mesh, cam, size, k, turn):
    """Paint (-1 plastic, -2 beside the puzzle) and piece of every pixel at k times the photo's size."""
    w, h = size; f = np.exp(cam[6]) * w; polys, z, tag, who = [], [], [], []
    for num, b in enumerate(mesh):
        if not len(b['i']): continue
        Q = Rot.from_rotvec(cam[:3]).apply(turn(b['p'].reshape(-1, 3).astype(float))); d = np.exp(cam[5]) - Q[:, 2]; xy = np.c_[w / 2 + f * (Q[:, 0] / d + cam[3]), h / 2 - f * (Q[:, 1] / d + cam[4])]
        T = b['i'].reshape(-1, 3); c = b['c'][T[:, 0]]; polys.append(xy[T]); z.append(d[T] - .0015 * (c >= 0)[:, None]); tag.append(c); who.append(np.full(len(T), num))
    polys, z, tag, who = map(np.concatenate, (polys, z, tag, who)); best = _fill((polys + .5) * k - .5, z, h * k, w * k); on = best >= 0; return np.where(on, tag[best], -2), np.where(on, who[best], -1)
def mesh_of(id):
    """A file of mesh.gen.ts with its pieces unpacked."""
    M = json.load(open(f'fit-out/crazytetra/mesh/{id}.json')); un = lambda t, k: np.frombuffer(base64.b64decode(t), k)
    for kind in ('right', 'wrong'):
        for b in M[kind] or []: b['p'], b['i'], b['c'] = un(b['p'], np.float32), un(b['i'], np.uint32).astype(np.int64), un(b['c'], np.int16).astype(np.int64)
    return M
