"""Kanyon Ghost Square-1: a Square-1 mechanism, tilted and shifted in a cube, whose left half is turned about the slice's axis."""
import sys, json; sys.path.insert(0, 'tools/shapemods')
from trace import *; from square import *
E = lambda f: -1 - f
# x, y, face, wall. Walls: 0 the slice; right half 1, 2 levels, 3-5 spokes at 30, 90, 120 from the slice; left half 6-10 alike.
A = [(312, 175, 4, 0), (270, 470, 4, 0), (228, 745, 4, 0), (322, 167, 2, 0), (620, 77, 2, 0), (518, 205, 4, 3), (490, 335, 4, 3), (400, 600, 4, 3), (362, 765, 4, 3), (815, 165, 0, 4), (790, 395, 0, 4), (875, 135, 0, 5), (850, 390, 0, 5),
     (755, 650, 0, 4), (825, 630, 0, 5), (818, 740, 0, 5), (300, 308, 4, 1), (430, 340, 4, 1), (650, 402, 4, 1), (700, 405, 0, 1), (890, 393, 0, 1), (270, 535, 4, 2), (400, 580, 4, 2), (630, 652, 4, 2), (690, 645, 0, 2), (880, 605, 0, 2),
     (35, 372, 4, 6), (265, 432, 4, 6), (30, 602, 4, 7), (235, 655, 4, 7), (185, 92, 2, 9), (110, 118, 2, 10), (440, 55, 2, 8), (30, 450, 4, E(1)), (668, 520, 4, E(0)), (893, 450, 0, E(5)), (185, 86, 2, E(1)), (400, 46, 2, E(5)), (760, 88, 2, E(5))]
B = [(395, 290, 4, 0), (430, 570, 4, 0), (487, 945, 4, 0), (400, 283, 2, 0), (609, 72, 2, 0), (660, 325, 4, 3), (657, 385, 4, 3), (642, 680, 4, 3), (636, 965, 4, 3), (555, 145, 2, 3), (400, 400, 4, 1), (840, 405, 4, 1), (430, 645, 4, 2), (820, 652, 4, 2),
     (70, 572, 4, 6), (420, 570, 4, 6), (95, 782, 4, 7), (445, 787, 4, 7), (115, 202, 2, 10), (195, 137, 2, 9), (443, 65, 2, 8), (880, 185, 2, 4), (890, 122, 2, 5), (68, 560, 4, E(1)), (843, 500, 4, E(0)), (200, 918, 4, E(3)), (600, 975, 4, E(3)), (898, 130, 2, E(0)), (760, 82, 2, E(5))]
# The second photo shows the cube from behind: marked as if it were the front, then renamed.
FACE = {4: 5, 5: 4, 0: 1, 1: 0, 2: 2, 3: 3}; WALL = {0: 0, 1: 6, 2: 7, 3: 8, 4: 9, 5: 10, 6: 1, 7: 2, 8: 3, 9: 4, 10: 5}
B = [(x, y, FACE[f], WALL[w] if w >= 0 else E(FACE[-1 - w])) for x, y, f, w in B]
NAMES = 'rx ry rz cx cy cz h twist'.split()
def geometry(x):
    rx, ry, rz, cx, cy, cz, h, phi = x[:8]; R = Rot.from_rotvec([rx, ry, rz]).as_matrix(); c = np.array([cx, cy, cz]); L = R @ Rot.from_rotvec([phi, 0, 0]).as_matrix()
    def pl(M, n, d=0.): n = M @ np.array(n, float); return ('plane', tuple(n), float(n @ c + d))
    w = [pl(R, (1, 0, 0))]
    for M, s, o in ((R, 1, 1), (L, -1, 6)):
        w += [(pl(M, (0, 1, 0), h), [(0, s)]), (pl(M, (0, 1, 0), -h), [(0, s)])]
        w += [(pl(M, (np.cos(g * D), 0, -np.sin(g * D))), [(0, s), ('out', o)]) for g in (30, 90, 120)]
    return box(1, 1, 1, 1, 1, 1), w
if __name__ == '__main__':
    def view(m, corners, k, crop, size, f0):
        m = [(x * k, y * k, f, w) for x, y, f, w in m]; c = ((size[0] / 2 - crop[0]), (size[1] / 2 - crop[1]))
        cam, e = pose_from(np.array(list(corners.values())) * k, list(corners), size, f0, centre=c); print('pose', round(e, 1)); return dict(marks=m, cam=cam, size=size, centre=c, f0=f0)
    a = view(A, {(-1, 1, 1): (25, 140), (1, 1, 1): (690, 215), (-1, 1, -1): (335, 38), (1, 1, -1): (908, 100), (-1, -1, 1): (28, 830), (1, -1, 1): (650, 890)}, 1 / 2.4, (400, 130), (800, 600), 1500)
    b = view(B, {(1, 1, -1): (45, 262), (-1, 1, -1): (850, 325), (1, 1, 1): (285, 45), (-1, 1, 1): (905, 90), (1, -1, -1): (98, 895), (-1, -1, -1): (795, 1000)}, 1 / 1.15, (180, 160), (1206, 1206), 1500)
    best = None
    for phi in (.4, -.4):
        for ry in (0, .2, -.2):
            v = [dict(a, cam=a['cam'].copy()), dict(b, cam=b['cam'].copy())]; x, r = fit_marks(geometry, [0, ry, 0, 0, 0, 0, .33, phi], v); c = np.mean(np.minimum(abs(np.concatenate(r)), 100))
            if best is None or c < best[0]: best = (c, x, r, v)
    c, x, r, v = best; print('mean miss (thousandths)', c); print(dict(zip(NAMES, np.round(x, 4).tolist())))
    for q, m in zip(r, (A, B)): print([(int(e), f, w) for e, (_, _, f, w) in zip(q, m)])
    json.dump(dict(x=dict(zip(NAMES, x.tolist())), cams=[p['cam'].tolist() for p in v]), open('fit-out/shapemods/kanyon.json', 'w'))
    import cv2
    from PIL import Image
    ims = [cv2.imread('dev-assets/shapemods15/kanyon-ghost-sq-1-54mm-00.jpg')[130:450, 400:790], np.array(Image.open('dev-assets/shapemods15/kanyon-ghost-sq-1-54mm-01.webp').convert('RGB'))[160:1050, 180:1000]]
    out = []
    for p, im in zip(v, ims):
        vw = View(p['cam'], p['size'], 1, p['centre']); H, W = im.shape[:2]; xs, ys = np.meshgrid(np.arange(W), np.arange(H)); dc = np.stack([(xs - vw.c[0]) / vw.f, (ys - vw.c[1]) / vw.f, np.ones_like(xs, float)], -1).reshape(-1, 3)
        d = dc @ vw.R; body, walls = geometry(x); t = np.stack([enter(s, vw.o, d)[0] for s in body]); lo = np.nanmax(np.where(np.isfinite(t), t, -9e9), 0); q = vw.o + lo[:, None] * d
        ins = np.all([q @ np.array(s[1]) - s[2] < 1e-6 for s in body], 0); val = np.stack([q @ np.array((w[0] if isinstance(w[0], tuple) else w)[1]) - (w[0] if isinstance(w[0], tuple) else w)[2] for w in walls])
        on = abs(val[0]) < .012
        for s, o in ((1, 1), (-1, 6)):
            side = val[0] * s > 0; mid = (val[o] < 0) & (val[o + 1] > 0); on |= side & ((abs(val[o]) < .012) | (abs(val[o + 1]) < .012)); on |= side & ~mid & np.any(abs(val[o + 2:o + 5]) < .012, 0)
        g = np.clip(im.astype(float) * 1.8, 0, 255); g[(on & ins).reshape(H, W)] = (0, 0, 255); s = 900 / H; out.append(cv2.resize(g.astype(np.uint8), (int(W * s), 900)))
    cv2.imwrite('fit-out/shapemods/kanyon.png', np.hstack(out))
