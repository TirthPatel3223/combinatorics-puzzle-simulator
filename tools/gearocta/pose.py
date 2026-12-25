"""Camera poses for the photos: a pinhole camera per photo from hand-picked octahedron corners.
Unit: the corner of the octahedron is at distance 1 from the centre. Run: python tools/gearocta/pose.py"""
import json, os, sys
import numpy as np, cv2
from scipy.optimize import least_squares

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
PH = os.path.join(ROOT, 'dev-assets/octa6/timur/photos')
OUT = os.path.join(ROOT, 'fit-out/timur')
V = {'x': (1, 0, 0), 'X': (-1, 0, 0), 'y': (0, 1, 0), 'Y': (0, -1, 0), 'z': (0, 0, 1), 'Z': (0, 0, -1)}
# upper case = negative axis. JR photos use a free frame (their colour scheme is not the one we build).
PICKS = {
    'GearOctahedronPhoto': dict(z=(6, 253), y=(708, 8), x=(690, 582), Z=(905, 716), Y=(233, 992)),
    'jaap': dict(z=(81, 5), x=(251, 76), Y=(78, 145), Z=(187, 251), X=(22, 173)),
    'jr272': dict(x=(367, 1), y=(227, 614), z=(840, 452), Z=(30, 412)),
    'jr194': dict(x=(521, 5), y=(121, 290), z=(678, 503)),
    'jr320': dict(x=(413, 78), y=(134, 640), z=(723, 630), Y=(873, 340)),
    'jr216': dict(x=(282, 77), y=(92, 652), z=(780, 502)),
}
def proj(p, X):
    """p = rvec(3) t(3) f ; principal point is added by the caller."""
    R = cv2.Rodrigues(np.asarray(p[:3], float))[0]
    Y = X @ R.T + p[3:6]
    a = p[7] if len(p) > 7 else 1.0      # pixel aspect: some photos were stretched when they were resized
    return p[6] * Y[:, :2] / Y[:, 2:3] * np.array([1, a])
def pp(name, shape):
    # principal point: photo centre; JR crops keep the video centre
    if name.startswith('jr'):
        cx, cy, cw = {'jr194': (.2, .05, .75)}.get(name, None) or {'jr272': (.2, .05, .65), 'jr216': (.05, .05, .65), 'jr186': (.15, .05, .65), 'jr320': (.15, .05, .65), 'jr324': (.2, .05, .65), 'jr174': (.2, .05, .65)}[name]
        s = 1130 / cw
        return np.array([(0.5 - cx) * s, (0.5 - cy) * s * 9 / 16])
    return np.array([shape[1] / 2, shape[0] / 2])
def solve(name, prior_f=None):
    im = cv2.imread(f'{PH}/{name}.jpg'); c = pp(name, im.shape)
    P = PICKS[name]; X = np.array([V[k] for k in P], float); U = np.array(list(P.values()), float) - c
    size = np.ptp(U, 0).max(); best = None
    rng = np.random.default_rng(1)
    for _ in range(60):
        f = prior_f or size * 4
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * np.arccos(q[0]); rv = q[1:] / np.linalg.norm(q[1:]) * a
        d = f * 2 / size
        def res(p):
            r = (proj(p, X) - U).ravel()
            R = cv2.Rodrigues(p[:3])[0]
            vis = (X @ R.T + p[3:6])[:, 2] - p[5]   # picked corners should not be far behind
            return np.r_[r, [2 * np.log(p[6] / f) * (30 if prior_f else 1)], 50 * np.maximum(0, vis - 0.75)]
        try: s = least_squares(res, np.r_[rv, 0, 0, d, f], x_scale=np.r_[1, 1, 1, 1, 1, d, f], max_nfev=200)
        except Exception: continue
        if s.x[5] < 1.5 or s.x[6] < 0: continue
        if best is None or s.cost < best.cost: best = s
    r = (proj(best.x, X) - U)
    print(name, 'rms px', np.sqrt((r ** 2).sum(1).mean()).round(2), 'f', best.x[6].round(), 'd', best.x[5].round(2), 'f/size', (best.x[6] / size).round(2))
    return best.x, c
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); poses = {}
    vf = None
    for n in ['GearOctahedronPhoto', 'jaap', 'jr272', 'jr320', 'jr194', 'jr216']:
        pf = None
        if n in ('jr194', 'jr216'): pf = np.mean([poses[k]['p'][6] * {'jr272': .65, 'jr320': .65}[k] for k in ('jr272', 'jr320')]) / {'jr194': .75}.get(n, .65)
        p, c = solve(n, pf); poses[n] = dict(p=list(p), c=list(c))
        im = cv2.imread(f'{PH}/{n}.jpg')
        for a in 'xXyYzZ':
            for b in 'xXyYzZ':
                if a < b and a.lower() != b.lower():
                    q = proj(p, np.array([V[a], V[b]], float)) + c
                    cv2.line(im, tuple(int(v) for v in q[0]), tuple(int(v) for v in q[1]), (255, 0, 255), 1)
        cv2.imwrite(f'{OUT}/pose_{n}.png', im)
    json.dump(poses, open(f'{OUT}/poses0.json', 'w'), indent=1)
