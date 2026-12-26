"""Camera and unknown sizes of a puzzle from marked points:  python tools/gridmods/marks.py [name ...]
Each job: the picture the marks were read from as (photo, x0, y0 as fractions, pixels of the picture per pixel of the photo),
first guesses of the sizes, and marks [x, y, point as a function of the sizes]."""
import sys, os, numpy as np
from PIL import Image
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); PH = HERE + '/../../dev-assets/nxn46/photos/'
rim = lambda R: (R * R - .25) ** .5
JOBS = {
 # Radius and half thickness in units of the middle square.
 'pie': (('lefun-3x3x2-pie-1.jpg', .5, .3, 1000 / 450), [1.6, .8], [
   (388, 425, lambda p: (-.5, .5, p[1])), (250, 510, lambda p: (-.5, -.5, p[1])), (352, 690, lambda p: (.5, -.5, p[1])), (490, 608, lambda p: (.5, .5, p[1])),
   (552, 333, lambda p: (-.5, rim(p[0]), p[1])), (107, 600, lambda p: (-.5, -rim(p[0]), p[1])), (665, 527, lambda p: (.5, rim(p[0]), p[1])), (205, 775, lambda p: (.5, -rim(p[0]), p[1])),
   (270, 222, lambda p: (-rim(p[0]), .5, p[1])), (135, 320, lambda p: (-rim(p[0]), -.5, p[1])),
   (652, 281, lambda p: (-.5, rim(p[0]), 0)), (770, 465, lambda p: (.5, rim(p[0]), 0)), (760, 230, lambda p: (-.5, rim(p[0]), -p[1])), (868, 405, lambda p: (.5, rim(p[0]), -p[1]))]),
 # Outer cut in units of the inner one; the body is x+z = 2b, x+y+z = 2b+a. Orange looks along +x, yellow is +y, pink +z.
 'octic': (('zoneden-octic-2.jpg', .02, .05, 1000 / 432), [2.5], [
   (515, 350, lambda p: (2 * p[0] - 1, 1, -1)), (700, 290, lambda p: (2 * p[0] - 1, 1, 1)), (770, 470, lambda p: (2 * p[0] - 1, -1, 1)), (580, 540, lambda p: (2 * p[0] - 1, -1, -1)),
   (405, 222, lambda p: (p[0], p[0], -1)), (580, 160, lambda p: (p[0], p[0], 1)), (820, 290, lambda p: (p[0], 1, p[0])), (882, 462, lambda p: (p[0], -1, p[0])),
   (780, 690, lambda p: (p[0], -p[0], 1)), (600, 750, lambda p: (p[0], -p[0], -1)), (365, 632, lambda p: (p[0], -1, -p[0])), (300, 447, lambda p: (p[0], 1, -p[0]))]),
}
def dipyramid(swap):
    """Half height and radius of a double pyramid in units of a layer; its axis is the mechanism's diagonal."""
    def at(kind, k=0):
        def f(p):
            d = np.ones(3) / 3 ** .5
            if kind == 'apex': return tuple(d * p[0] * k)
            e = np.array([1, -1, 0]) / 2 ** .5 if swap else np.array([2, -1, -1]) / 6 ** .5
            return tuple(Rn.from_rotvec(d * np.pi / 3 * k).apply(e) * p[1])
        return f
    return at
for swap in (0, 1):
    A = dipyramid(swap)
    for flip in (0, 1):
        a, b = ((185, 92), (780, 790)), ((1012, 65), (55, 855))
        if flip: a, b = b, a
        JOBS[f'dipyramid{swap}{flip}'] = (('diansheng-4x4-hexagonal-dipyramid-1.jpg', .48, 0, 1100 / (845 * .52)), [3., 3.], [(385, 385, A('eq', 0)), (*a[0], A('apex', 1)), (*a[1], A('apex', -1)), (*b[0], A('eq', 1)), (*b[1], A('eq', -1))])
def slanted(d):
    """A cube with slanted faces: their normals are (1, a, b), (c, 1, d), (e, f, 1); then half the distances of the pairs, in layers."""
    def body(p):
        n = np.array([(1, p[0], p[1]), (p[2], 1, p[3]), (p[4], p[5], 1)]); return n / np.linalg.norm(n, axis=1, keepdims=True), np.array(p[6:9])
    def corner(x, y, z):
        def f(p): n, h = body(p); return tuple(np.linalg.solve(n, np.array([x, y, z]) * h))
        return f
    def on(k, a, b):
        def f(p):
            n, h = body(p); i, j = [q for q in range(3) if q != k]; v = np.zeros(3); v[i], v[j] = a, b; v[k] = (h[k] - n[k] @ v) / n[k][k]; return tuple(v)
        return f
    return corner, on
for i, d in enumerate([None]):
    c, o = slanted(d)
    JOBS[f'squished{i}'] = (('diansheng-galaxy-squished-4x4-1.png', .58, .42, 1400 / (.2 * Image.open(PH + 'diansheng-galaxy-squished-4x4-1.png').size[0])), [0, 0, 0, 0, 0, 0, 2., 2., 2.], [
        (680, 692, c(1, 1, 1)), (78, 115, c(-1, 1, 1)), (640, 5, c(-1, 1, -1)), (1262, 553, c(1, 1, -1)), (152, 803, c(-1, -1, 1)), (705, 1378, c(1, -1, 1)), (1232, 1232, c(1, -1, -1)),
        (437, 315, o(1, -1, 1)), (543, 267, o(1, -1, 0)), (650, 218, o(1, -1, -1)), (547, 445, o(1, 0, 1)), (655, 395, o(1, 0, 0)), (762, 346, o(1, 0, -1)), (665, 580, o(1, 1, 1)), (772, 528, o(1, 1, 0)), (880, 479, o(1, 1, -1)),
        (322, 512, o(2, -1, 1)), (445, 603, o(2, 0, 1)), (585, 712, o(2, 1, 1)), (313, 643, o(2, -1, 0)), (435, 748, o(2, 0, 0)), (568, 850, o(2, 1, 0)), (305, 772, o(2, -1, -1)), (430, 885, o(2, 0, -1)), (560, 985, o(2, 1, -1)),
        (765, 787, o(0, 1, 1)), (893, 779, o(0, 1, 0)), (1020, 773, o(0, 1, -1)), (783, 940, o(0, 0, 1)), (915, 933, o(0, 0, 0)), (1042, 928, o(0, 0, -1)), (810, 1085, o(0, -1, 1)), (935, 1078, o(0, -1, 0)), (1062, 1066, o(0, -1, -1))])
def solve(name):
    (photo, x0, y0, k), first, marks = JOBS[name]; W, H = Image.open(PH + photo).size; S = max(W, H); n = len(first)
    q = np.array([m[:2] for m in marks], float) / k + [x0 * W, y0 * H]; m = np.stack([q[:, 0] * 2 / S - W / S, H / S - q[:, 1] * 2 / S], 1)
    def res(c):
        P = np.array([f(c[7:]) for _, _, f in marks]); p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; z = np.minimum(p[:, 2], -.3)
        return np.r_[(p[:, :2] / -z[:, None] * np.exp(c[6]) - m).ravel(), .01 * (c[6] - 1.8), .3 * np.maximum(0, 4 - c[5])]
    sols = []
    for i in range(60):
        r = least_squares(res, np.r_[Rn.random(random_state=i).as_rotvec(), 0, 0, 15., 1.9, first], max_nfev=300); sols.append((r.cost, r.x))
    sols.sort(key=lambda s: s[0]); c, x = sols[0]
    e = np.linalg.norm(res(x)[:2 * len(marks)].reshape(-1, 2), axis=1) * S / 2 * k
    print(name, 'off by', e.round(1), 'px; sizes', x[7:].round(4), 'camera', x[:7].round(4).tolist()); return x
if __name__ == '__main__':
    for a in sys.argv[1:] or JOBS: solve(a)
