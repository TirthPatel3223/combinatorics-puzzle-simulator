"""Where the level axes of the Lee cube run, from corner points of one photo (tribox, photo 2): python tools/camouflage/lee_axis.py
The right half is swung round; the caps of both halves are where they belong in it. Points read off by eye, about 4 px. The camera sees the left cap;
the swing of the right cap (angle, height and depth of its axis) is left free. Heights are counted from the lowest cut that
shows, depths from the middle one, one is a layer of the core. Result: height 1 (the middle cut), depth -1 (the last cut), so the thick layer at the back is the one
that hides a cut. The bottom layer says the same: made a quarter turn, it is split in three thin columns and a thick one."""
import numpy as np, cv2
from scipy.optimize import least_squares
E = dict(R=1.64, L=1.39, F=1.1, B=1.93, U=1.25, D=1.78); X0, X1 = -1 - E['L'], 1 + E['R']; T = 2 + E['U']; F, B = 1 + E['F'], -1 - E['B']
LEFT = [((X0, T, F), (188, 194)), ((X0, 2, F), (167, 322)), ((0, 2, F), (399, 369)), ((0, T, F), (410, 240)), ((-1, T, F), (319, 223)), ((-1, 2, F), (303, 351)), ((X0, T, B), (417, 135))]
RIGHT = [((0, T, F), (360, 443)), ((X1, T, F), (603, 490)), ((X1, 2, F), (613, 583)), ((0, 2, F), (377, 537)), ((1, T, F), (457, 460)), ((1, 2, F), (465, 547)), ((X1, T, B), (830, 181)), ((1, T, B), (677, 152)), ((0, T, B), (587, 135)),
         ((X1, T, 1), (667, 405)), ((X1, T, 0), (703, 350)), ((X1, T, -1), (745, 293)), ((0, T, 1), (403, 371)), ((0, T, 0), (457, 308)), ((0, T, -1), (503, 248))]
P = np.array([p for p, _ in LEFT + RIGHT], float) * [1, -1, -1]; Q = np.array([q for _, q in LEFT + RIGHT], float); n = len(LEFT)
def view(p, P):
    f = np.exp(p[0]) * 1000; K = np.array([[f, 0, 500], [0, f, 500], [0, 0, 1.]]); return cv2.projectPoints(P, p[1:4], p[4:7], K, None)[0][:, 0]
def swing(P, a, y, z):
    o = np.array([0, -y, -z]); return (P - o) @ cv2.Rodrigues(np.array([a, 0, 0.]))[0].T + o
def fit(axis=None, keep=slice(None), Q=Q):
    best = None
    for f in (1.5, 3, 6):
        K = np.array([[f * 1000, 0, 500], [0, f * 1000, 500], [0, 0, 1.]]); _, r, t = cv2.solvePnP(P[:n], Q[:n], K, None, flags=cv2.SOLVEPNP_EPNP)
        for a in (-.7, -.4, .4, .7):
            full = lambda x: np.r_[x, axis] if axis is not None else x
            def res(x): x = full(x); return np.r_[((np.vstack([view(x, P[:n]), view(x, swing(P[n:], *x[7:10]))]) - Q)[keep]).ravel(), 3 * (x[0] - 1)]
            g = least_squares(res, np.r_[np.log(f), r.ravel(), t.ravel(), a, [] if axis is not None else [0, 0]], loss='soft_l1', f_scale=5)
            if best is None or g.cost < best[0]: best = (g.cost, full(g.x), np.sqrt(np.mean(res(g.x) ** 2) * 2))
    return best
if __name__ == '__main__':
    c, x, rms = fit(); print('free: angle %.1f, height %.2f, depth %.2f, camera %.1f, rms %.1f px' % (np.degrees(x[7]), x[8], x[9], np.exp(x[0]), rms))
    rng = np.random.default_rng(1); S = np.array([fit(Q=Q + rng.normal(0, 4, Q.shape))[1][8:10] for _ in range(12)]); print('with 4 px of noise: height %.2f ± %.2f, depth %.2f ± %.2f' % (S[:, 0].mean(), S[:, 0].std(), S[:, 1].mean(), S[:, 1].std()))
    for h in (0, 1, 2): print('axis held at height %d and depth -1, 0, 1: rms' % h, ' '.join('%.1f px' % fit((h, z))[2] for z in (-1, 0, 1)))
    im = cv2.imread('dev-assets/camo/photos/tlee4x4x4camouflagemirrorcu-2.jpg')
    for q, p in zip(np.vstack([view(x, P[:n]), view(x, swing(P[n:], *x[7:10]))]), Q): cv2.circle(im, tuple(int(v) for v in p), 6, (255, 120, 0), 2); cv2.circle(im, tuple(int(v) for v in q), 3, (0, 0, 255), -1)
    cv2.imwrite('fit-out/camouflage/layover/lee-axis.png', im)
