"""How much room is there for a pointer? Map of the free directions around the line from a face's centre to a corner,
in the tangent plane of the face (u along the line, v across), over every turn that passes it. Prints for each u the
half width free of all gears, less a clearance."""
import json, sys, numpy as np
from matplotlib.path import Path
from pose import OUT
from joint import unpack
import shape
from mesh_proto import rot, cone, s2
p = unpack(json.load(open(f'{OUT}/shape2.json'))['x'])
n = np.ones(3) / 3 ** .5; x = np.eye(3)[0]
t = x - n / 3 ** .5; t /= np.linalg.norm(t); w = np.cross(n, t)
u, v = np.meshgrid(np.arange(.16, .62, .004), np.arange(0, .16, .002), indexing='ij')
D = n + u[..., None] * t + v[..., None] * w; D /= np.linalg.norm(D, axis=-1)[..., None]
deg = lambda ax: np.degrees(np.arccos(np.clip(D @ ax, -1, 1)))
room = np.minimum(deg(x) - np.degrees(np.arctan(p['v'][1])), np.minimum(*[deg(np.array(a) * s2) - np.degrees(np.arctan(p['e'][1])) for a in ((1, 0, 1), (1, 1, 0))]))
free = room > 0
ge = shape.gear(*p['e'], 0); P = np.array(ge.exterior.coords)
Z = np.eye(3)[2]; uf = np.array([1, 0, 1]) * s2; X = np.array([0, 1, 0.]); 
# Both neighbours turn past; mirror symmetry of the outline means the other one is this one mirrored, so test +v and -v.
for a in np.arange(-90, 90.01, .5):
    L = rot(Z, a) @ rot(uf, -225 * a / 90); e = L @ uf; ax = L @ X; ay = np.cross(e, ax)
    path = Path(P)
    for sg in (1, -1):
        d = D if sg == 1 else D - 2 * (D @ w)[..., None] * w
        z = d @ e; ok = z > .3
        q = np.stack([d @ ax / z, d @ ay / z], -1); free &= ~(ok & path.contains_points(q.reshape(-1, 2)).reshape(u.shape))
for i in range(0, len(u), 3): 
    f = free[i]; k = np.argmin(f) if not f.all() else len(f); print('%.3f' % u[i, 0], '%.3f' % v[i, max(k - 1, 0)] if k else 'none', '  disc room', round(room[i, 0], 1))
