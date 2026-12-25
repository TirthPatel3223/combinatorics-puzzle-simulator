"""One camera per photo for the layover, all gears standing exactly in place: refits those of the outline fit, and adds
the one that took no part in it (jr194; at 216 s of the same video a layer is part way through a turn) and Storer's photo of a half made turn
(SampleMove: only the layers that stand still are used). Writes lay_poses.json with all of them for render.gen.ts."""
import json, sys, numpy as np, cv2
from scipy.optimize import least_squares
from pose import OUT, V, proj
from joint import Photo, unpack, SC, TINV
import joint, shape
J = json.load(open(f'{OUT}/shape2.json')); P0 = json.load(open(f'{OUT}/poses0.json')); St = shape.stickers(unpack(J['x']))
only = 'turned' in sys.argv      # python poses_more.py turned: just the last photo
poses = json.load(open(f'{OUT}/lay_poses.json')) if only else {k: dict(v, faces=f) for (k, v), f in zip(J['poses'].items(), (['xyz', 'xzY'], ['zYx', 'xYZ'], ['xyz'], ['xyz']))}
def other_tilt(p):
    """One face alone looks nearly the same tilted the other way: the camera with the face mirrored in depth."""
    R = cv2.Rodrigues(np.array(p[:3], float))[0]; n = np.ones(3) / 3 ** .5; m = np.ones(3) / 3
    R2 = np.diag([1, 1, -1]) @ R @ (np.eye(3) - 2 * np.outer(n, n))
    return np.r_[cv2.Rodrigues(R2)[0].ravel(), R @ m + p[3:6] - R2 @ m, p[6:]]
for n in () if only else ('jr194',):
    best = None
    for name, p in (('picked', np.array(P0[n]['p'], float)), ('other tilt', other_tilt(np.array(P0[n]['p'], float)))):
        q = Photo(n, ['xyz'], p, P0[n]['c']); q.fitpose(St, (6, 3, 1.5)); q.targets(); cost = q.fitpose(St, (2, 1.2)); q.targets()
        print(n, name, 'cost', round(float(cost), 1), 'outline dice', q.dice(St), 'corners x X y Y z Z', np.round(q.px(np.array([V[k] for k in 'xXyYzZ'], float))).astype(int).tolist(), flush=True)
        if best is None or cost < best[0]: best = (cost, q)
    q = best[1]; poses[n] = dict(p=list(q.p), c=list(q.c), faces=['xyz'])
if 'frame' in sys.argv:          # python poses_more.py frame: only that one, the other cameras stay
    old = json.load(open(f'{OUT}/lay_poses.json')); json.dump({k: poses[k] if k == 'jr194' else old[k] for k in old if k != 'jr216'}, open(f'{OUT}/lay_poses.json', 'w'), indent=1); sys.exit()
for n in () if only else ('GearOctahedronPhoto', 'jaap', 'jr272', 'jr320'):
    v = poses[n]; q = Photo(n, v['faces'], v['p'], v['c']); a = q.dice(St); q.fitpose(St, (2, 1.2)); q.targets(); print(n, 'outline dice', a, '->', q.dice(St), flush=True); poses[n] = dict(p=list(q.p), c=list(q.c), faces=v['faces'])
class Still(Photo):
    """Only the part of each face that belongs to the layers away from the corner x."""
    def targets(s):
        hsv = cv2.cvtColor(s.im, cv2.COLOR_BGR2HSV).astype(int); m = ((hsv[..., 1] > 110) & (hsv[..., 2] > 130)).astype(float); h, w = m.shape; s.T = []
        for f in s.faces:                                   # both faces are strongly coloured (red, yellow)
            tri = s.px(np.array([V[k] for k in f], float)); A = np.linalg.inv(np.vstack([tri.T, np.ones(3)]))
            y, x = np.mgrid[:h, :w]; b = np.stack([A[i, 0] * x + A[i, 1] * y + A[i, 2] for i in range(3)]); i = f.index('x')
            s.T.append((cv2.GaussianBlur(m, (0, 0), 1.5), (b.min(0) > .012) & (b[i] < .24), m))
SC['SampleMove'] = .6
pk = dict(z=(11, 326), y=(568, 4), Y=(307, 990), x=(767, 504)); X = np.array([V[k] for k in pk], float); c = np.array([426., 500.]); U = np.array(list(pk.values()), float) - c
s0 = np.array(J['poses']['GearOctahedronPhoto']['p'][:7])
r = least_squares(lambda p: np.r_[(proj(p, X) - U).ravel(), 40 * np.log(p[6] / s0[6])], s0, x_scale=np.r_[1, 1, 1, 1, 1, 10, 5000])
print('SampleMove picks', np.round(proj(r.x, X) - U, 1).tolist())
q = Still('SampleMove', ['xyz', 'xzY'], r.x, c)
def still():
    """Lens and picture centre as in his other photo; only the position is free, since the still part covers little of it."""
    x0 = q.p.copy(); sc = np.r_[.004, .004, .004, .004, .004, .02 * x0[5]]
    for bl in (5, 2):
        T = [cv2.GaussianBlur(m, (0, 0), bl)[reg][::3] for _, reg, m in q.T]
        def res(d):
            q.p = np.r_[x0[:6] + d * sc, x0[6:]]
            return np.r_[np.concatenate([cv2.GaussianBlur(q.render(St, f).astype(np.float32) / 255, (0, 0), bl)[reg][::3] - t for (f, (_, reg, _m), t) in zip(q.faces, q.T, T)]), d * .3]
        r = least_squares(res, np.zeros(6), jac=lambda d: np.stack([(res(d + e) - res(d - e)) / 1.4 for e in np.eye(6) * .7], 1), max_nfev=20); res(r.x); x0 = q.p.copy()
still(); q.targets(); print('SampleMove still part', q.dice(St))
poses['SampleMove'] = dict(p=list(q.p), c=list(q.c), faces=['xyz', 'xzY'])
json.dump(poses, open(f'{OUT}/lay_poses.json', 'w'), indent=1)
