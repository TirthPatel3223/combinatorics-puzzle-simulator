"""python tools/twisted/fit_penrose.py   the Penrose Mirror 4x4: a cube with the edges (y, -z), (z, -x) and (x, -y) rounded with one radius"""
from edgefit import *; from marks import MARKS
E = np.eye(3); OTHER = np.array([[0, -1, 0], [-1, 0, 0], [0, 0, -1]], float)
def model(t):
    """t: three cuts for each axis, the radius, borders at cuts and at sharp edges, how far the body reaches down each axis (up: 1)"""
    lo = t[12:15]; L = [np.r_[-lo[k], np.sort(t[3 * k:3 * k + 3]), 1] for k in range(3)]; w, v = t[10:12]; rs = [t[9]] * 3 if len(t) < 16 else [t[15], t[16], t[9]]; out = []   # radii of the edges along x, y, z
    for k in range(3):
        for sg in (1, -1):
            # +k runs over to -(k+1) ... y to -z, z to -x, x to -y; the bend along k joins +(k+1) and -(k+2)
            n = sg * E[k]; i, j = (k + 1) % 3, (k + 2) % 3; long = -E[(k + 1) % 3] if sg > 0 else E[(k + 2) % 3]; e1, e2 = E[(k + 1) % 3], -E[(k + 2) % 3]
            a, b = (k + 1) % 3, (k + 2) % 3; d = 1 if sg > 0 else lo[k]; r = rs[k]; over = rs[b] if sg > 0 else rs[a]
            for p in range(4):
                for q in range(4):
                    lines = [(E[i], L[i][p + 1], p == 3), (-E[i], -L[i][p], p == 0), (E[j], L[j][q + 1], q == 3), (-E[j], -L[j][q], q == 0)]
                    parts = [('line', a, b, v if rim else w) for a, b, rim in lines if not (rim and np.allclose(a, long))]
                    parts += [('cut', long, (lo[a] if sg > 0 else 1) - over, 0), ((e1, e2), (1 - r) * e1 + (lo[b] - r) * e2, r, v)]; out.append(patch(n, d, parts, corner=.06))
    return out
if __name__ == '__main__':
    P = [Photo(f'penrose/20221009_{k}.jpg', MARKS[f'penrose/20221009_{k}.jpg'], turn=T) for k, T in (('212804', None), ('212824', None), ('212949', OTHER))]
    t0 = np.array([-.5609, -.2113, .1323, -.2173, .129, .457, -.1855, .1645, .5083, .6, .04, .05, .95, .93, .93]); draw(P, model(t0), 'penrose-start.jpg', 900)
    t, V = fit(P, model, t0, reach=(.03, .02, .012, .008, .005), rounds=8, hold=[0] * 10 + [30, 30, 1, 1, 1], soft=.5)
    print('x', t[:3].round(4), 'y', t[3:6].round(4), 'z', t[6:9].round(4), 'radius', t[9].round(4), 'borders', t[10:12].round(4), 'reach down', t[12:].round(4)); draw(P, model(t), 'penrose.jpg', 900)
    json.dump({'t': t.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'penrose.json', 'w'))
