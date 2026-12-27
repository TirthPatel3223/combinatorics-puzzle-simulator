"""Calvin's Crazy Pyraminx, measured on its flat yellow face in three photos at once: radius of the circle, where the arcs end on the sides, and the
black borders, with a free view (homography) of every photo. Lengths in units of the distance from the centre to a face.
Then starts for the cameras of tools/tetra/layover.py from the corners. Prints the fit; writes fit-out/tetra/layover/crazy?.json"""
import sys, os, json; os.environ.setdefault('OPENBLAS_NUM_THREADS', '1'); sys.path.insert(0, 'tools/tetra')
import numpy as np, cv2
from scipy.optimize import least_squares
import layover, curved
S = np.sqrt; U, R, L = np.array([0, 2 * S(2)]), np.array([S(6), -S(2)]), np.array([-S(6), -S(2)])
# top, left, right corner and middle of the yellow face; the other face's far corner. In pixels of the loaded crops.
HAND = {'crazy1': ([[362, 0], [18, 518], [632, 572], [329, 364]], None), 'crazy2': ([[165, 8], [58, 630], [402, 337], [232, 328]], ('B', [-40, 290])), 'crazy3': ([[279, 9], [8, 348], [386, 634], [206, 334]], ('B', [516, 262]))}
g = np.linspace(-2.45, 2.45, 111); X, Y = np.meshgrid(g, np.linspace(-1.42, 2.84, 97)); P = np.c_[X.ravel(), Y.ravel()]
out = np.array([[S(3) / 2, .5], [-S(3) / 2, .5], [0, -1]]); rim = S(2) - (P @ out.T).max(1); P = P[rim > .02]; rim = rim[rim > .02]
def dist_arc(p, foot, tilt):
    """Distance from the three pairs of arcs: from the middle, starting out at `tilt` from level, to the foot on the side."""
    e = U + (1 - foot) * (R - U); t = np.array([np.cos(tilt), np.sin(tilt)]); n = np.array([t[1], -t[0]]); r = (e @ e) / (2 * (e @ n)); c = r * n; best = np.full(len(p), 9.)
    for k in range(3):
        a = 2 * np.pi * k / 3; q = p @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
        for m in (1, -1): z = q * [m, 1]; d = np.abs(np.linalg.norm(z - c, axis=1) - abs(r)); on = z[:, 0] > -.05; best = np.where(on, np.minimum(best, d), best)
    return best
def mask(q, w=.03):
    c, foot, tilt, bi, bo, bc = q; r = np.linalg.norm(P, axis=1); d = np.minimum.reduce([dist_arc(P, foot, tilt) - bi, np.abs(r - c) - bc, rim - bo]); return 1 / (1 + np.exp(-d / w * 2))
def at(h, p): H = np.r_[h, 1].reshape(3, 3); z = np.c_[p, np.ones(len(p))] @ H.T; return z[:, :2] / z[:, 2:]
if __name__ == '__main__':
    pics = {}; BO = float(os.environ.get('BO', .085)); x = [1.23, .226, 0., .07, BO, .07]
    for k, (h, _) in HAND.items():
        im, lab, faces, _ = layover.load(k); y = (lab == 5).astype(np.float32); y = cv2.morphologyEx(y, cv2.MORPH_CLOSE, np.ones((3, 3))); pics[k] = cv2.GaussianBlur(y, (0, 0), 1.5); H = cv2.getPerspectiveTransform(np.float32([U, L, R, [0, 0]]), np.float32(h)); x += list((H / H[2, 2]).ravel()[:8])
    sample = lambda k, h: cv2.remap(pics[k], *np.float32(at(h, P)).T[:, :, None], cv2.INTER_LINEAR, borderValue=0).ravel(); Hs = lambda x: [x[6 + 8 * i:14 + 8 * i] for i in range(3)]; scale = np.r_[.05, .02, .05, .02, .02, .02, np.tile([5, 5, 5, 5, 5, 5, .01, .01], 3)]
    for w in (.12, .06, .03): x = least_squares(lambda x: np.concatenate([[x[4] - BO]] + [mask(np.r_[x[:4], BO, x[5]], w) - sample(k, h) for k, h in zip(HAND, Hs(x))]), x, x_scale=scale, loss='soft_l1', f_scale=.3, max_nfev=60).x
    x[4] = BO; print('circle %.3f foot %.3f tilt %.3f border: arcs %.3f sides %.3f circle %.3f' % tuple(x[:6]))
    for k, h in zip(HAND, Hs(x)): a, b = mask(x[:6]) > .5, sample(k, h) > .5; print(k, 'Dice of the flat face %.3f' % (2 * (a & b).sum() / (a.sum() + b.sum())))
    V3 = curved.V * 3; os.makedirs('fit-out/tetra/layover', exist_ok=True)
    for (k, (h, extra)), hh in zip(HAND.items(), Hs(x)):
        # Corners U L R of the front face as the fit has them, and the middle; the back corner by hand.
        m = layover.Mesh(k, 'right'); t = [V3[0], V3[1], V3[2], -V3[3] / 3]; q = list(at(hh, np.array([U, L, R, [0, 0]])))
        if extra: t.append(V3[3]); q.append(np.array(extra[1], float))
        t = np.array(t); q = np.array(q); best = None; rng = np.random.default_rng(1); w = np.array([1, 1, 1, 1, .4][:len(t)])[:, None]
        for _ in range(60):
            v = rng.normal(size=3) * 1.2; r = least_squares(lambda y: np.r_[((layover.camera(t, np.r_[y[:6], abs(y[6]), 0, 0])[:, :2] - q) * w).ravel(), 40 * (y[6] - .12)], np.r_[v, 300, 300, 110, .12], x_scale=[.1, .1, .1, 10, 10, 10, .03], max_nfev=80)
            if best is None or r.cost < best.cost: best = r
        y = np.r_[best.x, 0, 0]; print(k, 'camera off by', np.linalg.norm(layover.camera(t, y)[:, :2] - q, axis=1).round(1), 'mesh radius %.2f' % m.R); json.dump({'right': {'x': list(y)}, 'wrong': {'x': list(y)}}, open(f'fit-out/tetra/layover/{k}.json', 'w'))
