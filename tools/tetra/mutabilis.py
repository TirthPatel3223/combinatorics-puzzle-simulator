"""At which angle the three planes of the 3-Axis Mutabilis Pyraminx stand to the edge they cross: from points read off two photos."""
import math, numpy as np
from scipy.optimize import least_squares
from gemini import V, A, B, rays, shown
axis = (V[0] + V[2]) / np.linalg.norm(V[0] + V[2]); along = (V[0] - V[2]) / np.linalg.norm(V[0] - V[2]); side = np.cross(axis, along)
# corners U, L, R, B, then the outer ends of the grooves: three on the left face, three on the right one
PHOTOS = {'black': ([(358, 15), (15, 412), (395, 900), (618, 378)], [(A, (155, 272)), (A, (90, 497)), (A, (290, 755)), (B, (445, 140)), (B, (578, 335)), (B, (525, 595))], [2, 1, 0, 0, 1, 2]),
          'blue': ([(325, 15), (8, 420), (452, 868), (585, 325)], [(A, (140, 270)), (A, (96, 490)), (A, (341, 745)), (B, (411, 125)), (B, (556, 290)), (B, (536, 545))], [2, 1, 0, 0, 1, 2])}
def misfit(x, photo, parts=False):
    corners, ends, which = photo; c = x[:9]; a = (shown(c, 3 * V) - np.array(corners)).ravel() / 100; out = []
    for (f, px), k in zip(ends, which):
        o, d = rays(c, [px]); P = (o + d * ((1 - o @ f) / (d @ f))[:, None])[0]; g = math.atan2(P @ side, P @ along); out.append((g - x[9] - k * x[10] + math.pi / 2) % math.pi - math.pi / 2)
    return (a, np.degrees(out)) if parts else np.r_[a * .6, np.array(out) * 1.2, x[7:9] * .02]
for name, photo in PHOTOS.items():
    for free in (True, False):   # the planes' distance from each other free, or 60 degrees
        best = None
        for sign in (1, -1):
            for s in range(14):
                r0 = np.random.default_rng(s); x0 = np.r_[r0.normal(size=3) * .7, 4, 4.5, 1.9, .06, 0, 0, r0.uniform(-1.5, 1.5), sign * math.pi / 3]; w = .5 if free else 1e-6
                r = least_squares(misfit, x0, args=(photo,), loss='soft_l1', f_scale=.1, max_nfev=300, bounds=([-7] * 3 + [-9, -9, .5, 0, -.6, -.6, -4, sign * math.pi / 3 - w], [7] * 3 + [20, 20, 5, .25, .6, .6, 4, sign * math.pi / 3 + w]))
                if best is None or r.cost < best.cost: best = r
        a, b = misfit(best.x, photo, True); print(name, 'planes at', np.round((np.degrees(best.x[9] + np.arange(3) * best.x[10])) % 180, 1), 'to the edge; corners off by', round(np.abs(a).max() * 100, 1), 'px, grooves by', np.round(b, 1).tolist(), 'deg')
