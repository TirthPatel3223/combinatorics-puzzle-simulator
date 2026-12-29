"""The Gear Orbit and the City Cube over photos that show three faces, as halves_layover.py does for the bandaged ones: python orbit_layover.py [lift] [photo ...]   (after halvesmesh.gen.ts)
`lift` measures how far the faces stand from the middle, by the pattern on them (1 = as in the model), with the spread over 60 random draws of the stickers.
The border at the edge of the cube is fitted as well: a wrong one moves the middles of the outer stickers and would pass for a wrong size.
The towers hide much of the face they stand on: only the corners of that face are used for the camera, and it is left out of the scores."""
import os, re, sys, cv2, numpy as np
from scipy.optimize import least_squares
import halves_layover as H
from halves_layover import X, x_, Y, Z, y_, z_, dice, proj
P = os.path.join(H.ROOT, 'dev-assets', 'orbit-old'); W = lambda f: os.path.join(P, 'web', f); C = lambda f: os.path.join(P, 'photos', f'sam-gear-orbit-{f}.jpg'); same = lambda p: p
ORBIT, CITY = 'sam-gear-orbit-cube', 'sam-gear-orbit-city-cube'
PH = {
 'orbit-kostek': (ORBIT, 'solved', W('sk32278.jpg'), (X, Z, y_), same, [(403, 189), (406, 726), (48, 133), (69, 600), (737, 128), (722, 584), (388, 79)]),
 'orbit-cubicle': (ORBIT, 'solved', C('cube-1'), (Y, Z, X), same, [(728, 191), (705, 559), (385, 166), (380, 506), (816, 161), (800, 483), (476, 145)]),
 'orbit-museum': (ORBIT, 'solved', W('tp05.jpg'), (z_, X, y_), same, [(173, 149), (172, 349), (9, 63), (40, 239), (341, 63), (317, 241), (177, 0)]),
 'city-kostek-a': (CITY, 'solved', W('sk36495.jpg'), (X, Z, y_), same, [(414, 232), (418, 735), (70, 169), (89, 621), (752, 162), (748, 612), (408, 101)]),
 'city-kostek-b': (CITY, 'solved', W('sk36494.jpg'), (Y, Z, X), same, [(435, 270), (438, 726), (113, 205), (115, 617), (728, 196), (720, 598), (407, 150)]),
 'city-kostek-c': (CITY, 'solved', W('sk36490.jpg'), (x_, Y, z_), same, [(452, 203), (450, 703), (70, 158), (87, 608), (735, 129), (735, 577), (368, 95)]),
 'city-cubicle-4': (CITY, 'solved', C('city-cube-1-2-turn-4'), (Y, Z, X), same, [(202, 136), (198, 332), (11, 99), (30, 272), (294, 69), (284, 242), (142, 37)]),
 'city-cubicle-5': (CITY, 'solved', C('city-cube-1-2-turn-5'), (Y, x_, Z), same, [(216, 143), (216, 332), (68, 85), (84, 251), (353, 81), (341, 249), (211, 32)]),
 'city-cubicle-6': (CITY, 'solved', C('city-cube-1-2-turn-6'), (Y, z_, x_), same, [(256, 128), (253, 322), (59, 109), (81, 270), (324, 66), (318, 222), (174, 43)]),
 'city-cubicle-11': (CITY, 'solved', C('city-cube-1-2-turn-11'), (z_, x_, Y), same, [(239, 158), (236, 333), (69, 111), (83, 282), (333, 87), (324, 251), (180, 53)]),
 'city-cubicle-12': (CITY, 'solved', C('city-cube-1-2-turn-12'), (x_, Z, Y), same, [(269, 130), (266, 324), (54, 98), (71, 283), (332, 51), (325, 220), (150, 21)]),
}
H.PH.update(PH)
def shot(key):
    s = H.Shot(key)
    # pale stickers: halves_layover.py takes them for white, which only its own photos allow
    h, S, v = [c.astype(int) for c in cv2.split(cv2.cvtColor(s.im, cv2.COLOR_BGR2HSV))]; pale = (s.cl == 'W') & (S > 32); s.cl[pale] = '-'
    for c, a, b in (('O', 3, 20), ('Y', 20, 38), ('G', 45, 95), ('B', 95, 130)): s.cl[pale & (h >= a) & (h < b)] = c
    s.m = np.uint8(s.cl != '-')
    if s.id == CITY: s.st = [q for q in s.st if q['n'][1] < .5 or q['part'] == 'corner']
    return s
K = np.r_[[.03] * 3, [.05] * 2, .3, .15]
def match(s, lab):
    """The stickers that are whole in the photo: where their middles are in the model and in the photo."""
    obj, img, nor, out = [], [], [], []
    for q in s.st:
        M = s.draw(s.x, [q]); n, L, st, mid = lab[H.HUE[q['c']]]; v, c = np.unique(L[M > 0], return_counts=True); c = c[v > 0]; v = v[v > 0]
        if not len(v) or M.sum() < 40: continue
        b = v[c.argmax()]
        if not .65 < st[b, 4] / M.sum() < 1.45 or c.max() < .5 * M.sum(): continue
        m = cv2.moments(M, True); c = q['p'].mean(0); a = np.abs(np.round(q['n'])); obj.append(c); nor.append(a); out.append((q['part'] in ('corner', 'edge')) * (1 - a) * np.sign(c) * (np.abs(c) > .3) / 2); img.append(mid[b] - (m['m10'] / m['m00'], m['m01'] / m['m00']) + proj(q['p'].mean(0)[None], s.x, s.c)[0])
    return np.array(obj), np.array(img), np.array(nor), np.array(out)
def model(s, obj, nor, out, d): return proj(obj * (1 + nor * d[9] * .1) + out * d[10] * .1, s.x + d[:7] * K, s.c + d[7:9] * 20)
def solve(s, obj, img, nor, out, w, d0=np.zeros(11)):
    f = lambda d: np.r_[(np.sqrt(w)[:, None] * (model(s, obj, nor, out, d) - img)).ravel(), .002 * d]
    return least_squares(f, d0, loss='soft_l1', f_scale=2 * s.k).x
# the border in specs.ts
EDGE = {k: float(e) for k, e in re.findall(r"'(sam-gear-orbit-[^']+)': \{.*?edge: ([\d.]+)", open(os.path.join(H.ROOT, 'src', 'gearworks', 'specs.ts'), encoding='utf8').read(), re.S)}
def lift(s, rng=np.random.default_rng(1)):
    """Camera and distance of the faces together; the model that is laid over the photo is lifted as well, so that no sticker drops out."""
    lab = {c: cv2.connectedComponentsWithStats(cv2.erode(np.uint8(s.cl == c), np.ones((3, 3))), connectivity=4) for c in 'WYORBG'}; total = 1.
    for i in range(8):
        obj, img, nor, out = match(s, lab); d = solve(s, obj, img, nor, out, np.ones(len(obj)))
        if i == 7: break
        s.x = s.x + d[:7] * K; s.c = s.c + d[7:9] * 20; g = 1 + .1 * d[9]; total *= g
        for q in s.st: q['p'] = q['p'] * (1 + np.abs(np.round(q['n'])) * (g - 1))
    def both(d): g = total * (1 + .1 * d[9]); return g, 1 - (1 - EDGE[s.id] + .1 * d[10]) / g
    boot = np.array([both(solve(s, obj, img, nor, out, np.bincount(rng.integers(0, len(obj), len(obj)), minlength=len(obj)).astype(float), d)) for _ in range(60)])
    return *both(d), *boot.std(0), len(obj), np.linalg.norm(model(s, obj, nor, out, d) - img, axis=1).mean() / s.k
def quad(s, a, g):
    """A visible face, a little inside its edges."""
    i, j = [k for k in range(3) if k != a]; p = np.zeros((4, 3)); p[:, a] = g; p[:, i] = np.array([-1, 1, 1, -1]) * .985; p[:, j] = np.array([-1, -1, 1, 1]) * .985
    M = np.zeros(s.m.shape, np.uint8); cv2.fillConvexPoly(M, np.int32(proj(p, s.x, s.c)), 1); return M
if __name__ == '__main__':
    far = sys.argv[1:2] == ['lift']
    for key in sys.argv[1 + far:] or PH:
        s = shot(key); s.fit()
        if far: a = s.off; g, e, dg, de, n, off = lift(s); print(f'{key:16s} faces at {g:.4f} ± {dg:.4f} of the pattern, border {e:.3f} ± {de:.3f}; middles off {a:.2f} -> {off:.2f} px ({n} stickers)', flush=True); continue
        faces = [f for f in H.PH[key][3] if s.id != CITY or f != Y]; w = np.maximum.reduce([quad(s, *f) for f in faces]); st = [q for q in s.st if s.id != CITY or q['n'][1] < .5]
        disc = s.discs(lambda q: q['part'] == 'quarter') & w; M, T = s.draw(s.x, st), s.draw(s.x, H.turned(st, 'faces'))
        ok = n = 0; miss = []
        for q in st:
            one = cv2.erode(s.draw(s.x, [q]), np.ones((5, 5))) > 0
            if one.sum() < 12: continue
            v, c = np.unique(s.cl[one], return_counts=True); n += 1; got = v[c.argmax()]; want = H.HUE[q['c']]; ok += got == want
            if got not in (want, '-'): miss.append(f"{q['part']} {want}>{got}")
        print(f'{key:16s} {s.used} middles off {s.off:.2f} px  all {dice(M, s.m, w):.3f}  cubies {dice(M, s.m, w & (1 - disc)):.3f}  quarters {dice(M, s.m, disc):.3f}  | faces turned: all {dice(T, s.m, w):.3f}  | colours {ok}/{n}, wrong', *miss, flush=True)
        L = s.im.copy(); cv2.drawContours(L, cv2.findContours(M, 1, 1)[0], -1, (255, 0, 255), 1)
        p = proj(s.obj, s.x, s.c); x0, y0 = np.maximum(p.min(0) - 12, 0).astype(int); x1, y1 = (p.max(0) + 12).astype(int); cv2.imwrite(os.path.join(H.OUT, f'orbit-{key}{os.environ.get("TAG", "")}.png'), np.hstack([s.im[y0:y1, x0:x1], L[y0:y1, x0:x1]]))
