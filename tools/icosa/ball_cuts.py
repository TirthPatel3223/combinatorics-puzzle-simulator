"""Draws the cuts of a ball, and those of its neighbours carried along by a turn, over an unrolled photo (ball.py flat)."""
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ball
from geom import V, F, E, rot, unit
def draw(key, kind, carried, out, span=46, S=2):
    """carried: (axes of the turning caps, their degrees, angle, axes of the neighbours, their degrees, colour)."""
    a, u, v = ball.flat(key, kind); im = cv2.imread(f'{ball.OUT}/{key}-flat-{kind}.png'); im = cv2.resize(im, None, fx=S, fy=S); W = im.shape[0]
    def line(c, deg, col, ok, th=2):
        p = unit(np.cross(c, [.3, .5, .8])); q = np.cross(c, p); t = np.linspace(0, 2 * np.pi, 1440); r = np.radians(deg); P = np.cos(r) * c + np.sin(r) * (np.cos(t)[:, None] * p + np.sin(t)[:, None] * q); g = ok(P) & (P @ a > np.cos(np.radians(span * 1.3)))
        th0 = np.degrees(np.arccos(np.clip(P @ a, -1, 1))); f = np.arctan2(-(P @ v), P @ u); xy = np.stack([W / 2 + np.sin(-f) * th0 / span * W / 2 * -1, W / 2 - np.cos(f) * th0 / span * W / 2], 1)
        for i in range(len(t) - 1):
            if g[i] and g[i + 1]: cv2.line(im, tuple(int(x) for x in xy[i]), tuple(int(x) for x in xy[i + 1]), col, th, cv2.LINE_AA)
    cuts = ball.model_of(key)[1]
    for A, d in cuts:
        for c in A: line(c, d, (255, 255, 255), lambda P: np.ones(len(P), bool), 1)
    for T, dT, turn, A, d, col in carried:
        for c in T:
            R = rot(c, np.radians(turn))
            for n in A:
                if abs(n @ c) > .999 or np.degrees(np.arccos(n @ c)) > d + dT: continue
                line(R @ n, d, col, lambda P: P @ c > np.cos(np.radians(dT)))
    cv2.imwrite(out, im)
if __name__ == '__main__':
    J = np.degrees(np.arctan(2)); M, C, Y, G = (255, 0, 255), (255, 255, 0), (0, 255, 255), (0, 255, 0)
    draw('vp65-1', 'e', [(E, 24, s * J, A, d, c) for s in (1, -1) for A, d, c in ((E, 24, M), (V, 23, C))], 'fit-out/rhombic/c65.png')
    draw('vp85-0', 'e', [(E, 25.5, s * J, A, d, c) for s in (1, -1) for A, d, c in ((E, 25.5, M), (V, 15, C))], 'fit-out/rhombic/c85.png')
    draw('vp89-0', 'v', [(F, 27, 60, A, d, c) for A, d, c in ((F, 27, M), (V, 27.5, C))], 'fit-out/rhombic/c89.png')
