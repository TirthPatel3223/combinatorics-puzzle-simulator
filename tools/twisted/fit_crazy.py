"""python tools/twisted/fit_crazy.py ghost|mirror   the two Crazy 3x3x2s: where the mechanism sits in the body, its cut, circle and tilt.
Body frame of the ghost: green +x, white +y, orange +z. The upper half (white) and both circles stand together; the ring of the lower half is askew by alpha."""
from edgefit import *; from scipy.optimize import least_squares
E = np.eye(3); N9 = [(i, k) for i in (-1, 0, 1) for k in (-1, 0, 1)]
rot = lambda v: cv2.Rodrigues(np.asarray(v, float))[0]
def frames(t):
    R = rot(t[:3]); c, s = math.cos(t[8]), math.sin(t[8]); return R[:, 0], R[:, 1], R[:, 2], c * R[:, 0] - s * R[:, 2], s * R[:, 0] + c * R[:, 2]
def model(t, h=None, corner=.04):
    """t: tilt (3), middle (3), cut, radius, alpha, borders at cuts, circle and edges, half height, half depth"""
    X, Y, Z, X2, Z2 = frames(t); q, c, r = t[3:6], t[6], t[7]; w, wc, v = t[9:12]; h = (1, t[12], t[13]); out = []
    for a in range(3):
        for sg in (1, -1):
            n = sg * E[a]; rim = [('line', s2 * E[b], h[b], v) for b in range(3) if b != a for s2 in (1, -1)]
            for up in (1, -1):
                for core in (0, 1):
                    x, z = (X, Z) if up > 0 or core else (X2, Z2)
                    for i, k in N9:
                        if not core and (i, k) == (0, 0): continue
                        L = [(-up * Y, -up * Y @ q)]
                        for ax, j in ((x, i), (z, k)):
                            if j < 1: L.append((ax, ax @ q + (c if j == 0 else -c)))
                            if j > -1: L.append((-ax, -ax @ q + (c if j == 0 else -c)))
                        if len(polygon(n, h[a], [(m, e) for _, m, e, _ in rim] + L)[0]) < 3: out.append((np.zeros((0, 3)), np.zeros((0, 3)), n, [])); continue
                        out.append(patch(n, h[a], rim + [('line', m, e, w) for m, e in L] + [('cin' if core else 'cout', (q, Y), r, wc)], corner, K=7))
    return out
GHOST = {   # corners of the cube in the photos
 'g332/cubein-16.jpg': [((50,177),(1,1,-1)), ((405,300),(1,1,1)), ((400,62),(1,-1,-1)), ((734,168),(1,-1,1)), ((100,596),(-1,1,-1)), ((428,752),(-1,1,1)), ((723,573),(-1,-1,1))],
 'g332/cubein-1.jpg': [((48,176),(1,-1,1)), ((395,335),(1,-1,-1)), ((406,54),(1,1,1)), ((736,192),(1,1,-1)), ((78,592),(-1,-1,1)), ((408,762),(-1,-1,-1)), ((712,572),(-1,1,-1))],
 'g332/cubein-10.jpg': [((408,652),(1,-1,1)), ((30,280),(1,-1,-1)), ((400,32),(-1,-1,-1)), ((770,296),(-1,-1,1)), ((392,772),(1,1,1))],
 'g332/cubein-11.jpg': [((300,540),(1,1,1)), ((64,168),(-1,1,1)), ((472,42),(-1,1,-1)), ((762,316),(1,1,-1)), ((300,756),(1,-1,1))]}
MID = {'g332/cubein-16.jpg': [((692,188),2,1), ((568,668),2,1), ((276,104),0,1), ((697,172),0,1)], 'g332/cubein-1.jpg': [((108,152),0,1), ((552,260),0,1), ((552,264),2,-1), ((672,600),2,-1)]}
CROSS = {'g332/cubein-11.jpg': (1, [((310,336),-1,1), ((422,284),-1,-1), ((496,382),1,-1), ((382,456),1,1)]), 'g332/cubein-10.jpg': (-1, [((340,200),1,-1), ((430,132),-1,-1), ((514,200),-1,1), ((424,282),1,1)])}
RING = [((208,444),(300,296)), ((320,552),(424,352)), ((268,200),(536,308)), ((576,200),(720,256))]   # in photo 10, on yellow
def back(ph, q, a, sg):
    """The point of the side sg along axis a that is seen at a pixel."""
    f = lambda uv: ph.px(ph.cam, (sg * E[a] + uv[0] * E[(a + 1) % 3] + uv[1] * E[(a + 2) % 3])[None])[0] - q
    u = least_squares(f, [0, 0]).x; return sg * E[a] + u[0] * E[(a + 1) % 3] + u[1] * E[(a + 2) % 3]
def start(P):
    P = {p.name: p for p in P}; mid = [back(P[k], q, a, s) for k, L in MID.items() for q, a, s in L]; cr = [(back(P[k], q, 1, s), i, j) for k, (s, L) in CROSS.items() for q, i, j in L]
    ring = [[back(P['g332/cubein-10.jpg'], q, 1, -1) for q in l] for l in RING]
    def res(t):
        X, Y, Z, X2, Z2 = frames(np.r_[t[:3], t[3:6], t[6], 0, t[7]]); q, c = t[3:6], t[6]; e = [Y @ (p - q) for p in mid]
        for p, i, j in cr: e += [X @ (p - q) - i * c, Z @ (p - q) - j * c]
        for ax, two in ((X2, ring[:2]), (Z2, ring[2:])):
            for sgn, l in zip((1, -1), two): e += [min((ax @ (p - q) - s * c for s in (sgn, -sgn)), key=abs) for p in l]
        return e
    best = min((least_squares(res, [*np.random.default_rng(k).normal(0, .3, 3), 0, 0, 0, .3, a]) for k in range(6) for a in (-1, -.5, 0, .5, 1)), key=lambda b: b.cost)
    print('start', best.x.round(3), 'off by', np.abs(best.fun).max().round(3), 'askew by', np.degrees(best.x[7]).round(1)); return best.x
if __name__ == '__main__':
    job = sys.argv[1]; hold = [0] * 14
    if job == 'ghost':
        P = [Photo(k, marks=m) for k, m in GHOST.items()]; s = start(P); t0 = np.r_[s[:7], 2.4 * s[6], s[7], .035, .038, .058, .96, 1.04]; free = [*range(14)]
    else:
        # The solved photo: its near corner is (1, h, 1). The middle is where the cells of the top meet.
        P = [Photo('m332/cubein-2.jpg', marks=[((40,295),(-1,.68,1)), ((445,540),(1,.68,1)), ((382,55),(-1,.68,-1)), ((765,235),(1,.68,-1)), ((112,512),(-1,-.68,1)), ((448,755),(1,-.68,1)), ((728,460),(1,-.68,-1))])]
        t0 = np.array([0, 0, 0, .13, -.1, -.04, .25, .58, 0, .035, .035, .045, .68, 1.]); free = [3, 4, 5, 6, 7, 9, 10, 11, 12, 13]; hold[12], hold[4] = 30, 10
    draw(P, model(t0), f'crazy-{job}-start.jpg', 800)
    t, V = fit(P, model, t0, reach=(.025, .02, .012, .007, .005) if job == 'ghost' else (.012, .008, .006, .004), rounds=6, free=free, hold=hold, soft=.5)
    print('tilt', t[:3].round(4), 'middle', t[3:6].round(4), 'cut', t[6].round(4), 'radius', t[7].round(4), 'askew', np.degrees(t[8]).round(2), 'borders', t[9:12].round(4), 'half sizes', t[12:].round(4)); print('axes', rot(t[:3]).T.round(4).tolist())
    draw(P, model(t), f'crazy-{job}.jpg', 800); json.dump({'t': t.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + f'crazy-{job}.json', 'w'))
