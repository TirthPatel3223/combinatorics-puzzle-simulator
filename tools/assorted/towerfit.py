"""The four cuts of the Crazy Tower, from the points where its grooves cross each other and the edges (read off the photos by eye).
Every photo is solved on its own; the names of the corners are the photo's, so the photos agree when their four numbers do in some order."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
V = {'A': np.array([0, 3, 0.]), 'F': np.array([6 ** .5, -1, 2 ** .5]), 'R': np.array([0, -1, -8 ** .5]), 'L': np.array([-6 ** .5, -1, 2 ** .5])}
N = {k: -v / 3 for k, v in V.items()}
def where(names, d):  # "fL cF cR": on the side facing away from L, cuts F and R
    q = names.split(); return np.linalg.solve(np.array([N[w[1]] for w in q]), np.array([1. if w[0] == 'f' else d['AFRL'.index(w[1])] for w in q]))
PHOTOS = {
 'tower-2': ({'A': (.408 * 496, .016 * 455), 'L': (.023 * 496, .88 * 455), 'F': (.197 * 496, .977 * 455), 'R': (.97 * 496, .887 * 455)}, 1.295, (0, 356),
   {'fL cF cR': (197, 513), 'fL cR cA': (171, 629), 'fL cF cA': (266, 623), 'fL fR cF': (133, 437), 'fL fA cF': (305, 681), 'fL fF cR': (212, 446), 'fL fA cR': (159, 692), 'fL fF cA': (337, 617), 'fR cF cL': (102, 505), 'fR cF cA': (47, 617), 'fR cL cA': (73, 630)}),
 'tower-1': ({'A': (262, 325), 'L': (28, 732), 'F': (190, 882), 'R': (572, 765)}, .75, (0, -240),
   {'fL cF cR': (452, 510), 'fL cR cA': (425, 753), 'fL cF cA': (588, 708), 'fL fR cF': (331, 349), 'fL fF cR': (471, 352), 'fL fF cA': (697, 682), 'fR cF cL': (258, 478), 'fR cF cA': (133, 688), 'fR cL cA': (215, 755), 'fR fF cL': (282, 310), 'fR fF cA': (90, 655)}),
}
def shot(c, X): Y = Rot.from_rotvec(c[:3]).apply(X); return np.c_[Y[:, 0] / (1 + Y[:, 2] / c[5]), -Y[:, 1] / (1 + Y[:, 2] / c[5])] * c[6] + c[3:5]
for name, (tips, s, o, pts) in PHOTOS.items():
    P = np.array([(np.array(p) - o) * s for p in pts.values()]); T = np.array(list(tips.values())); X = np.array([V[k] for k in tips]) * .97
    def r(v): return np.r_[(shot(v, np.array([where(k, v[7:]) for k in pts])) - P).ravel(), .3 * (shot(v, X) - T).ravel()]
    best = None
    for R in Rot.random(60, random_state=2):
        q = least_squares(r, np.r_[R.as_rotvec(), T.mean(0), 15, 80, .1, .1, .1, .1], x_scale=np.r_[.1, .1, .1, 9, 9, 5, 9, .1, .1, .1, .1], max_nfev=80, bounds=(np.r_[[-9] * 3, -999, -999, 6, 10, [-.6] * 4], np.r_[[9] * 3, 1999, 1999, 90, 400, [.9] * 4]))
        if best is None or q.cost < best.cost: best = q
    print(name, 'cuts A F R L', best.x[7:].round(3), 'mean', best.x[7:].mean().round(3), 'off', np.abs(r(best.x)[:2 * len(P)]).mean().round(2), 'px; away', best.x[5].round(1))
