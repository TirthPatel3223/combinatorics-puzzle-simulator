"""Reads the axes of the Sloppy Cube off two photos of opposite corners (CubeIn 539 and 540, pixels at 1600 x 1600).

Every crossing of two grooves on a side is the point where two cut planes meet it. Camera and cuts are fitted together:
first with six free rays and depths, then with the symmetries that make all six sides alike.
"""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

X, Y, Z = 0, 1, 2
# (side: axis, sign), the two other axes' signs, pixel
P1 = [((Y, 1), {X: 1, Z: 1}, (832, 580)), ((Y, 1), {X: -1, Z: 1}, (607, 430)), ((Y, 1), {X: 1, Z: -1}, (1075, 365)), ((Y, 1), {X: -1, Z: -1}, (862, 268)),
      ((Z, 1), {X: -1, Y: 1}, (368, 862)), ((Z, 1), {X: 1, Y: 1}, (648, 1050)), ((Z, 1), {X: -1, Y: -1}, (382, 1040)), ((Z, 1), {X: 1, Y: -1}, (655, 1220)),
      ((X, 1), {Z: 1, Y: 1}, (1092, 1025)), ((X, 1), {Z: -1, Y: 1}, (1325, 785)), ((X, 1), {Z: 1, Y: -1}, (1072, 1185)), ((X, 1), {Z: -1, Y: -1}, (1265, 1000))]
K1 = [((-1, 1, 1), (100, 440)), ((1, 1, -1), (1515, 395)), ((-1, 1, -1), (785, 48)), ((1, -1, 1), (860, 1545)), ((-1, -1, 1), (262, 1085)), ((1, -1, -1), (1365, 1045))]
P2 = [((Y, -1), {X: -1, Z: -1}, (755, 540)), ((Y, -1), {X: -1, Z: 1}, (560, 418)), ((Y, -1), {X: 1, Z: -1}, (1027, 385)), ((Y, -1), {X: 1, Z: 1}, (832, 252)),
      ((X, -1), {Z: 1, Y: -1}, (365, 795)), ((X, -1), {Z: -1, Y: -1}, (540, 922)), ((X, -1), {Z: 1, Y: 1}, (395, 1042)), ((X, -1), {Z: -1, Y: 1}, (580, 1215)),
      ((Z, -1), {X: -1, Y: -1}, (1067, 965)), ((Z, -1), {X: 1, Y: -1}, (1250, 820)), ((Z, -1), {X: -1, Y: 1}, (1047, 1205)), ((Z, -1), {X: 1, Y: 1}, (1203, 1080))]
K2 = [((-1, -1, 1), (100, 395)), ((1, -1, -1), (1492, 425)), ((1, -1, 1), (810, 68)), ((-1, 1, -1), (800, 1538)), ((-1, 1, 1), (240, 1070)), ((1, 1, -1), (1345, 1095))]

def cam(c, p):
    q = R.from_rotvec(c[:3]).apply(np.atleast_2d(p)) + [c[3], c[4], np.exp(c[5])]
    f = np.exp(c[6]) * 1000
    return np.stack([800 + f * q[:, 0] / q[:, 2], 800 + f * q[:, 1] / q[:, 2]], 1)

def cross(axes, d, side, signs):
    e = np.zeros(3); e[side[0]] = 1
    A = [e]; b = [side[1]]
    for k, s in signs.items():
        A.append(axes[(k, s)]); b.append(d[(k, s)])
    return np.linalg.solve(np.array(A), np.array(b))

def start(eye_dir, up):
    z = -np.array(eye_dir, float); z /= np.linalg.norm(z)
    x = np.cross(z, up); x /= np.linalg.norm(x)
    y = np.cross(z, x)
    return list(R.from_matrix(np.array([x, y, z])).as_rotvec()) + [0, 0, np.log(7), np.log(2.6)]

def res(v, model, per=False):
    axes, d = model(v[14:])
    out = []
    for c, P, K in ((v[:7], P1, K1), (v[7:14], P2, K2)):
        out += [cam(c, np.array([cross(axes, d, s, g) for s, g, _ in P])) - [q for *_, q in P]]
        # The corners are rounded, so they only weigh a little: 3 % in from the ideal ones.
        if not per: out += [0.15 * (cam(c, 0.975 * np.array([k for k, _ in K])) - [q for _, q in K])]
    return np.concatenate(out).ravel()

unit = lambda a: np.array(a, float) / np.linalg.norm(a)
RAYS = [(k, s) for s in (1, -1) for k in (X, Y, Z)]
def free(p):
    axes, d = {}, {}
    for i, (k, s) in enumerate(RAYS):
        v = np.zeros(3); v[k] = s; v[(k + 1) % 3] = p[3 * i]; v[(k + 2) % 3] = p[3 * i + 1]
        axes[(k, s)] = unit(v); d[(k, s)] = p[3 * i + 2]
    return axes, d
def d3(p):
    """Turns by 120 degrees about (1, 1, 1) and half turns about the likes of (1, -1, 0)."""
    a, b, h = p
    axes = {(X, 1): (1, a, b), (Y, 1): (b, 1, a), (Z, 1): (a, b, 1), (Y, -1): (-a, -1, -b), (Z, -1): (-b, -a, -1), (X, -1): (-1, -b, -a)}
    return {k: unit(v) for k, v in axes.items()}, {k: h for k in axes}
def turned(p):
    """The same about the diagonal (1, -1, -1), the one the free fit shows: half a turn about X carries it there."""
    axes, d = d3(p)
    flip = lambda v: np.array([v[0], -v[1], -v[2]])
    return {(k, s if k == X else -s): flip(v) for (k, s), v in axes.items()}, d
def exact(angle=87):
    """The two leans that put nine of the twelve pairs of neighbours 87 degrees apart."""
    def off(p):
        axes, _ = d3([*p, 0])
        c = np.cos(np.radians(angle))
        return [axes[(X, 1)] @ axes[(Y, 1)] - c, axes[(X, 1)] @ axes[(Y, -1)] - c, 0]
    out = []
    for g in ([.1, 0], [-.1, 0], [0, .1], [0, -.1], [.1, -.1], [-.1, .1]):
        r = least_squares(off, g, xtol=1e-15, ftol=1e-15, gtol=1e-15)
        if r.cost < 1e-20 and not any(np.allclose(r.x, o, atol=1e-6) for o in out): out.append(r.x)
    return out

if __name__ == '__main__':
    print('leans for 87 degrees:', exact())
    c0 = start((1, .8, 1), (0, 1, 0)) + start((-1, -.8, -1), (0, -1, 0))
    for name, model, p0 in (('six free rays', free, [0, 0, .33] * 6), ('D3 about (1, 1, 1)', d3, [0, 0, .33]), ('D3 about (1, -1, -1)', turned, [0, 0, .33]), *[('exactly %g' % a, lambda p, q=q: turned([*q, *p]), [.33]) for a in (86, 86.5, 87, 87.5, 88) for q in exact(a)]):
        r = least_squares(res, c0 + p0, args=(model,), x_scale='jac', max_nfev=4000)
        axes, d = model(r.x[14:])
        e = res(r.x, model, True).reshape(-1, 2)
        print(name, 'rms px %.2f' % np.sqrt((e ** 2).sum(1).mean()), 'f', np.round(np.exp(r.x[[6, 13]]), 2), 'dist', np.round(np.exp(r.x[[5, 12]]), 2))
        for k in RAYS: print('  ', 'XYZ'[k[0]] + '+-'[k[1] < 0], np.round(axes[k] / abs(axes[k][k[0]]), 4), round(d[k], 4))
        if model is not free and model is not d3: print('   leans and depth', r.x[14:])
        ks = RAYS
        print('   angles', {('XYZ'[a[0]] + '+-'[a[1] < 0], 'XYZ'[b[0]] + '+-'[b[1] < 0]): round(float(np.degrees(np.arccos(np.clip(axes[a] @ axes[b], -1, 1)))), 1) for i, a in enumerate(ks) for b in ks[i + 1:]})
