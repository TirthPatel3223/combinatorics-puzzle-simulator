"""Lays the stickers of the final Bandaged Gear Orbits over photos that show three faces: python halves_layover.py   (after halvesmesh.gen.ts)
Only the camera (turn, place, focal length, middle of the picture) is fitted, by the middles of the stickers. Prints Dice per kind of piece, and for two models that are wrong on purpose:
the half discs turned by a quarter, and all stickers of a face turned by 7.5° about its middle."""
import json, os, cv2, numpy as np
from scipy.optimize import least_squares, minimize
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
A = os.path.join(ROOT, 'dev-assets', 'bandaged-orbit', 'photos'); OUT = os.path.join(ROOT, 'fit-out', 'gearworks'); CUT = .398 / 1.03
TWO, FOUR = 'sam-gear-orbit-bandaged-2', 'sam-gear-orbit-bandaged-4'
# corners in the order: near top, near bottom, left top, left bottom, right top, right bottom, far top
def corners(up, left, right):
    """The three visible faces, as axis and sign, give the seven corners that can be seen."""
    u, l, r = (np.eye(3)[a] * s for a, s in (up, left, right)); return np.array([u + l + r, l + r - u, u + l - r, l - u - r, u + r - l, r - u - l, u - l - r])
X, x_, Y, y_, Z, z_ = (0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)
SK = lambda dx: (lambda p: ((p[0] - dx) * 800 / 900, p[1] * 800 / 900)); LM = lambda p: (p[0] / 2.0161, p[1] / 2.0161 + 160); TP = lambda dx: (lambda p: ((p[0] - dx) * 1.087 / 2, p[1] * 1.087 / 2))
PH = {
 'two-kostek-a': (TWO, 'solved', 'sk2a.jpg', (X, Z, y_), SK(0), [(460, 235), (475, 820), (38, 150), (60, 660), (822, 125), (803, 635), (415, 52)]),
 'two-kostek-b': (TWO, 'solved', 'sk2b.jpg', (x_, Y, z_), SK(900), [(1360, 245), (1365, 828), (960, 165), (988, 675), (1740, 155), (1722, 662), (1345, 80)]),
 'two-mundos-a': (TWO, 'solved', 'lm4967.jpg', (Y, x_, Z), LM, [(365, 385), (370, 930), (38, 230), (65, 715), (818, 262), (797, 765), (480, 132)]),
 'two-mundos-b': (TWO, 'solved', 'lm4968.jpg', (y_, z_, X), LM, [(455, 435), (465, 972), (72, 275), (80, 770), (852, 290), (832, 790), (465, 163)]),
 'two-museum': (TWO, 'solved', 'tp11.jpg', (Y, X, z_), TP(0), [(335, 280), (340, 642), (22, 130), (70, 475), (622, 120), (592, 420), (312, 0)]),
 'two-pattern': (TWO, 'pattern', 'lm4969.jpg', (Y, X, z_), LM, [(315, 385), (330, 935), (48, 210), (62, 700), (820, 275), (800, 780), (520, 127)]),
 'four-kostek': (FOUR, 'solved', 'sk4a.jpg', (X, Z, y_), SK(0), [(452, 258), (450, 832), (68, 195), (92, 700), (806, 190), (800, 705), (430, 143)]),
 'four-mundos-a': (FOUR, 'solved', 'lm4967.jpg', (Y, x_, Z), LM, [(1232, 345), (1185, 855), (828, 200), (812, 665), (1573, 238), (1503, 705), (1172, 105)]),
 'four-mundos-b': (FOUR, 'solved', 'lm4968.jpg', (y_, z_, X), LM, [(1315, 365), (1258, 870), (848, 245), (845, 700), (1557, 228), (1498, 690), (1120, 122)]),
 'four-museum': (FOUR, 'solved', 'tp13.jpg', (y_, Z, x_), TP(1288), [(1632, 290), (1635, 642), (1310, 140), (1365, 455), (1912, 125), (1885, 425), (1602, 0)]),
 'four-pattern': (FOUR, 'pattern', 'lm4969.jpg', (y_, X, Z), LM, [(1230, 350), (1185, 880), (808, 200), (815, 710), (1568, 235), (1518, 730), (1180, 112)]),
}
HUE = {0xf3f5f7: 'W', 0xf7d31c: 'Y', 0xf4711f: 'O', 0xd0202c: 'R', 0x1758c9: 'B', 0x13a04c: 'G'}
def classes(im):
    h, s, v = [c.astype(int) for c in cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))]; c = np.full(h.shape, '-'); on = (s > 80) & (v > 65)
    c[(v > 140) & (s < 70)] = 'W'; c[on & (h >= 20) & (h < 38)] = 'Y'; c[on & (h >= 7) & (h < 20)] = 'O'; c[on & ((h < 7) | (h > 165))] = 'R'; c[on & (h >= 95) & (h < 130)] = 'B'; c[on & (h >= 50) & (h < 95)] = 'G'
    c[(s > 40) & (v > 120) & (h >= 95) & (h < 130)] = 'B'   # the pale blue of a lit top face
    return c
def proj(p, x, c):
    q = np.asarray(p) @ cv2.Rodrigues(x[:3])[0].T + x[3:6]; return np.stack([q[:, 0] / q[:, 2] * x[6] * 1000 + c[0], q[:, 1] / q[:, 2] * x[6] * 1000 + c[1]], 1)
def turned(st, kind):
    """The stickers of a model that is wrong on purpose."""
    out = []
    for s in st:
        a = int(np.argmax(np.abs(s['n']))); p = s['p']
        if kind == 'slits' and s['part'] == 'half': c = np.array([np.sign(p.mean(0)[i]) * CUT if i != a else p[0, a] for i in range(3)]); t = np.pi / 2
        elif kind == 'faces': c = np.eye(3)[a] * p[0, a]; t = np.radians(7.5)
        else: out.append(s); continue
        out.append({**s, 'p': c + (p - c) @ cv2.Rodrigues(np.eye(3)[a] * t)[0].T})
    return out
class Shot:
    def __init__(s, key):
        s.id, state, f, faces, fix, px = PH[key]; s.key = key; im = cv2.imread(os.path.join(A, f)); obj = corners(*faces); px = np.float64([fix(p) for p in px])
        s.k = k = 3 if im.shape[0] < 400 else 2; s.im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); px = px * k; s.c = np.float64((s.im.shape[1] / 2, s.im.shape[0] / 2)); s.obj = obj
        s.st = [{**q, 'p': np.float64(q['p']).reshape(-1, 3), 't': np.reshape(q['t'], (-1, 3))} for q in json.load(open(os.path.join(OUT, f'{s.id}-{state}.json')))]
        s.st = [q for q in s.st if any(np.dot(q['n'], np.eye(3)[a] * g) > .5 for a, g in faces)]
        s.cl = classes(s.im); s.m = np.uint8(s.cl != '-'); best = None
        for f0 in (1500, 2500, 4000, 7000):
            cam = np.float64([[f0, 0, s.c[0]], [0, f0, s.c[1]], [0, 0, 1]]); ok, r, t = cv2.solvePnP(obj, px, cam, None, flags=cv2.SOLVEPNP_EPNP); r, t = cv2.solvePnPRefineLM(obj, px, cam, None, r, t); e = np.abs(cv2.projectPoints(obj, r, t, cam, None)[0][:, 0] - px).mean()
            if best is None or e < best[0]: best = (e, np.r_[r[:, 0], t[:, 0], f0 / 1000])
        s.e0, s.x = best[0] / k, best[1]
    def draw(s, x, st, test=lambda q: True):
        M = np.zeros(s.m.shape, np.uint8)
        for q in st:
            if test(q):
                u = proj(q['p'], x, s.c)
                for t in q['t']: cv2.fillConvexPoly(M, np.int32(np.round(u[t] * 8)), 1, shift=3)
        return M
    def hull(s, x): M = np.zeros(s.m.shape, np.uint8); cv2.fillConvexPoly(M, cv2.convexHull(np.int32(proj(s.obj * .985, x, s.c))), 1); return M
    def cost(s, x, soft):
        W = s.hull(x); a = cv2.GaussianBlur(np.float32(s.draw(x, s.st)), (0, 0), soft); b = cv2.GaussianBlur(np.float32(s.m * W), (0, 0), soft); return -2 * (a * b).sum() / ((a * a).sum() + (b * b).sum())
    def fit(s, lift=False):
        """With `lift`, also how far the faces stand from the middle, measured by the pattern on them (1 = as in the model)."""
        k = np.r_[[.03] * 3, [.05] * 2, .3, .15]
        s.x = s.x + k * minimize(lambda d: s.cost(s.x + d * k, 7), np.zeros(7), method='Powell', options=dict(maxiter=2, xtol=.02, ftol=1e-4)).x
        lab = {c: cv2.connectedComponentsWithStats(cv2.erode(np.uint8(s.cl == c), np.ones((3, 3))), connectivity=4) for c in 'WYORBG'}
        for _ in range(6):
            obj, img, nor = [], [], []
            for q in s.st:
                M = s.draw(s.x, [q]); n, L, st, mid = lab[HUE[q['c']]]; v, c = np.unique(L[M > 0], return_counts=True); c = c[v > 0]; v = v[v > 0]
                if not len(v) or M.sum() < 40: continue
                b = v[c.argmax()]
                # a logo or a glint splits a sticker, a missing cut joins two: only whole ones count
                if not .65 < st[b, 4] / M.sum() < 1.45 or c.max() < .5 * M.sum(): continue
                m = cv2.moments(M, True); obj.append(q['p']); nor.append(np.abs(q['n'])); img.append(mid[b] - (m['m10'] / m['m00'], m['m01'] / m['m00']) + proj(q['p'].mean(0)[None], s.x, s.c)[0])
            obj = np.array([o.mean(0) for o in obj]); img = np.array(img); nor = np.round(nor); up = lambda d: obj * (1 + nor * d[9] * .1 * lift)
            f = lambda d: np.r_[(proj(up(d), s.x + d[:7] * k, s.c + d[7:9] * 20) - img).ravel(), .02 * d]
            d = least_squares(f, np.zeros(10), loss='soft_l1', f_scale=2 * s.k).x; s.x = s.x + d[:7] * k; s.c = s.c + d[7:9] * 20
        s.lift = 1 + .1 * d[9] * lift; s.used, s.off = len(obj), np.linalg.norm(proj(up(d), s.x, s.c) - img, axis=1).mean() / s.k
    def discs(s, test):
        """The round places of the discs, a little larger than the discs themselves."""
        M = np.zeros(s.m.shape, np.uint8); a = np.linspace(0, 2 * np.pi, 48)
        for q in s.st:
            if not test(q): continue
            i = int(np.argmax(np.abs(q['n']))); c = [np.sign(q['p'].mean(0)[j]) * CUT for j in range(3)]; c[i] = q['p'][0, i]; p = np.tile(c, (48, 1)); p[:, (i + 1) % 3] += .235 * np.cos(a); p[:, (i + 2) % 3] += .235 * np.sin(a)
            cv2.fillConvexPoly(M, np.int32(proj(p, s.x, s.c)), 1)
        return M
def dice(a, b, w): a, b = a * w, b * w; return 2 * (a & b).sum() / max(1, a.sum() + b.sum())
if __name__ == '__main__':
    import sys
    if sys.argv[1:2] == ['lift']:
        for key in PH:
            s = Shot(key); s.fit(); a = s.off; s.fit(True); print(f'{key:14s} faces at {s.lift:.4f} of the pattern; middles off {a:.2f} -> {s.off:.2f} px ({s.used})', flush=True)
        sys.exit()
    for key in sys.argv[1:] or PH:
        s = Shot(key); s.fit(); W = s.hull(s.x); half = s.discs(lambda q: q['part'] == 'half'); disc = s.discs(lambda q: q['part'] in ('half', 'quarter')); quarter = disc & (1 - half); rest = W & (1 - disc); M = s.draw(s.x, s.st)
        slits, faces = (s.draw(s.x, turned(s.st, k)) for k in ('slits', 'faces')); r = lambda a, w: f'{dice(a, s.m, w):.3f}' if w.any() else '  -  '
        print(f'{key:14s} {s.used} middles off {s.off:.2f} px  all {r(M, W)}  cubies {r(M, rest)}  quarters {r(M, quarter)}  halves {r(M, half)}   | wrong slits: halves {r(slits, half)}  | faces turned: all {r(faces, W)}', end='')
        # the colour in the middle of every sticker
        ok = n = 0; miss = []
        for q in s.st:
            one = cv2.erode(s.draw(s.x, [q]), np.ones((5, 5))) > 0
            if one.sum() < 12: continue
            v, c = np.unique(s.cl[one], return_counts=True); n += 1; got = v[c.argmax()]; want = HUE[q['c']]; ok += got == want
            if got != want: miss.append(f"{q['part']} {want}>{got}")
        print(f'  | colours {ok}/{n}, not seen {sum(m[-1] == "-" for m in miss)}, wrong', *[m for m in miss if m[-1] != '-'], flush=True)
        L = s.im.copy(); cv2.drawContours(L, cv2.findContours(M, 1, 1)[0], -1, (255, 0, 255), 1); R = s.im * 0
        for q in s.st: R[s.draw(s.x, [q]) > 0] = [(q['c'] >> b) & 255 for b in (0, 8, 16)]
        p = proj(s.obj, s.x, s.c); p = np.clip(p, 0, (s.im.shape[1], s.im.shape[0])); x0, y0 = np.maximum(p.min(0) - 12, 0).astype(int); x1, y1 = (p.max(0) + 12).astype(int); cv2.imwrite(os.path.join(OUT, f'halves-{key}.png'), np.hstack([i[y0:y1, x0:x1] for i in (s.im, R, cv2.addWeighted(s.im, .5, R, .5, 0), L)]))
