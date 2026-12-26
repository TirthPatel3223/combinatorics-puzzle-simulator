"""Checks the shape of two joined puzzles from points read off a photo: a camera is solved from the points alone, then once more with
the depth of the joint free. Points are in pixels of the photo scaled to 1500 wide."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
def solve(make, B, R0, free=None, W=(750, 500)):
    B = np.array(B, float); best = None
    def proj(c, A): q = A @ Rot.from_rotvec(c[:3]).as_matrix().T; z = np.exp(c[5]) - q[:, 2]; f = np.exp(c[6]); return np.stack([c[3] + f * q[:, 0] / z, c[4] - f * q[:, 1] / z], 1)
    for r in R0:
        for f in (1500, 4000):
            c = np.r_[r.as_rotvec(), W[0], W[1], np.log(f * 6 / 1200), np.log(f)]
            fn = lambda v: (proj(v[:7], make(*v[7:])) - B).ravel()
            s = least_squares(fn, np.r_[c, free or []], x_scale='jac', loss='soft_l1', f_scale=8, max_nfev=400)
            if best is None or s.cost < best[0]: best = (s.cost, s.x, proj(s.x[:7], make(*s.x[7:])) - B)
    return best
def show(t, b): e = np.hypot(*b[2].T); print(t, 'rms', round(float(np.sqrt((e ** 2).mean())), 1), 'max', round(float(e.max()), 1), 'focal', round(float(np.exp(b[1][6]))), 'free', b[1][7:].round(3), 'err', e.round(0).astype(int).tolist())
X, Y, Z = np.eye(3)
def look(right, up): r = np.array(right, float); u = np.array(up, float); r /= np.linalg.norm(r); u -= r * (u @ r); u /= np.linalg.norm(u); return Rot.from_matrix(np.stack([r, u, np.cross(r, u)]))

# Octagon and cube: stickers of the white side, then blue ones of the cube
W = {(3.5, 3.5): (875, 535), (4.5, 4.5): (1120, 520), (2.5, 4.5): (848, 270), (4.5, 2.5): (897, 785), (2.5, 3.5): (740, 407), (3.5, 4.5): (980, 395), (3.5, 2.5): (768, 660), (4.5, 3.5): (1010, 660), (2.5, 2.5): (640, 540),
     (1.5, 1.5): (412, 550), (.5, 1.5): (293, 425), (1.5, 2.5): (512, 420), (2.5, 1.5): (532, 680), (1.5, .5): (318, 680)}
U = {(2.5, 2.5): (925, 195), (3.5, 2.5): (1070, 310), (4.5, 2.5): (1210, 440), (2.5, .5): (1065, 170), (3.5, .5): (1190, 285), (4.5, .5): (1315, 395)}
def octo(dz=0.): return np.array([(x, y, 3 + (dz if x + y < 5 else 0)) for x, y in W] + [(x, 5, z) for x, z in U]) - (2.5, 2.5, 1.5)
R0 = [look((1, 1, a), (-1, 1, b)) for a in (-.5, .5) for b in (-.3, .3)]
show('octagon-cube', solve(octo, [*W.values(), *U.values()], R0)); show(' octagon set back', solve(octo, [*W.values(), *U.values()], R0, [0.]))

H = ['white', 'grey', 'yellow', 'beige', 'purple', 'pink', 'green', 'lime', 'red', 'orange', 'blue', 'sky']; N = dict(grey=X, white=-X)
for k, h in enumerate(['pink', 'beige', 'sky', 'orange', 'lime']): a = 2 * np.pi * k / 5; N[h] = np.array([1, 2 * np.cos(a), 2 * np.sin(a)]) / 5 ** .5; N[H[H.index(h) ^ 1]] = -N[h]
def frame(p, q): z = np.cross(p, q); z /= np.linalg.norm(z); return np.stack([p, np.cross(z, p), z], 1)
T = frame(-X, N['sky'] * (-1, 1, 1)) @ frame(X, N['sky']).T
def pt(b, names, d): M = np.array([N[h] for h in names]); p = M[0] if len(names) == 1 else np.linalg.solve(M, np.ones(3)); return p if b == 0 else T @ p + 2 * d * X
Q = [(0, ['red'], (320, 315)), (0, ['beige'], (553, 527)), (0, ['pink'], (643, 226)), (1, ['yellow'], (1018, 378)), (1, ['orange'], (712, 552)), (1, ['purple'], (1010, 750)),
     (0, ['beige', 'red', 'pink'], (480, 262)), (0, ['beige', 'red', 'green'], (283, 506)), (0, ['beige', 'green', 'sky'], (470, 745)), (1, ['yellow', 'orange', 'purple'], (868, 590)), (1, ['yellow', 'purple', 'white'], (1220, 565)), (1, ['yellow', 'orange', 'lime'], (755, 312))]
def minx(d=.68): return np.array([pt(b, n, d) for b, n, _ in Q]) - d * X
R0 = [look((1, 0, a), (b, np.cos(t), np.sin(t))) for t in np.linspace(0, 2 * np.pi, 12, False) for a in (-.4, .4) for b in (0,)]
show('double megaminx', solve(minx, [q[2] for q in Q], R0)); show(' joint free', solve(minx, [q[2] for q in Q], R0, [.68]))

# Many sticker centres of the double megaminx: (body, face, the one or two faces beside it, photo)
M = [(0, 'red', 'beige pink', 435, 293), (0, 'red', 'pink blue', 403, 163), (0, 'red', 'blue white', 272, 253), (0, 'red', 'white green', 200, 420), (0, 'red', 'green beige', 287, 450), (0, 'red', '', 320, 315),
     (0, 'beige', 'red pink', 503, 355), (0, 'beige', 'red green', 358, 512), (0, 'beige', 'green sky', 493, 680), (0, 'beige', '', 551, 525), (0, 'beige', 'red', 440, 442), (0, 'beige', 'green', 430, 592), (0, 'beige', 'pink', 597, 393), (0, 'beige', 'sky', 595, 657),
     (0, 'pink', 'red blue', 495, 143), (0, 'pink', 'blue lime', 663, 140), (0, 'pink', 'red beige', 535, 265), (0, 'pink', '', 643, 226),
     (1, 'yellow', 'lime blue', 995, 216), (1, 'yellow', 'blue white', 1195, 310), (1, 'yellow', 'white purple', 1155, 498), (1, 'yellow', 'purple orange', 935, 528), (1, 'yellow', 'orange lime', 830, 340), (1, 'yellow', '', 1018, 378),
     (1, 'purple', 'yellow orange', 925, 638), (1, 'purple', 'yellow white', 1145, 615), (1, 'purple', 'white green', 1160, 778), (1, 'purple', 'green sky', 970, 870), (1, 'purple', 'sky orange', 815, 785), (1, 'purple', '', 1010, 750),
     (1, 'orange', 'yellow lime', 735, 383), (1, 'orange', 'yellow purple', 830, 575), (1, 'orange', 'purple sky', 730, 725), (1, 'orange', 'yellow', 787, 483), (1, 'orange', 'purple', 780, 647), (1, 'orange', '', 712, 552)]
TURN = ((0, 'green'), (1, 'white'), (0, 'red'), (1, 'blue'))  # layers that may not be turned home in the photo
def many(list_):
    def make(f=.68, g=.75, d=.68, *turned):
        out = []
        for b, h, near, *_ in list_:
            q = near.split(); c = N[h]
            if len(q) == 2: v = np.linalg.solve(np.array([N[h], N[q[0]], N[q[1]]]), np.ones(3)); p = c + f * (v - c)
            elif q: u = N[q[0]] - c * (c @ N[q[0]]); u /= np.linalg.norm(u); p = c + g * .618 * u  # the middle of an edge is 1/phi from the middle of its face
            else: p = c
            for (tb, th), t in zip(TURN, turned):
                if tb == b and (th == h or th in q): p = Rot.from_rotvec(np.radians(t) * N[th]).apply(p)
            out.append(p if b == 0 else T @ p + 2 * d * X)
        return np.array(out) - .68 * X
    return make
at = lambda l: [m[3:] for m in l]
if __name__ == '__main__':
    for t, free in (('sticker centres', [.7, .68]), ('layers free', [.7, .68, .68, 0., 0.]), ('four layers', [.7, .68, .68, 0., 0., 0., 0.])): show(t, solve(many(M), at(M), R0[::3], free))
