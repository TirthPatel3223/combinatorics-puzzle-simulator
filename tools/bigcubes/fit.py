"""Fits the shape of the big cubes (10x10x10 to 21x21x21) to product photographs of checkered cubes.

A photograph is described by a perspective camera and the shape by two numbers, in units of one inner layer:
  t   thickness of the outer layers
  q   pillow: corner coordinate / half width at the middle of a face (1 = flat). Every face is a piece of a sphere.
Points of the front face are projected into the photograph; the cell they lie in says whether they are light or dark. The
front and right faces are fitted. The top face is a check: how well the same camera and shape predict its pattern.

    python tools/bigcubes/fit.py [name ...]        photographs in dev-assets/bigcubes/photos (not in git)
"""
import json, os, sys
from pathlib import Path
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets/bigcubes/photos"
OUT = ROOT / "fit-out/bigcubes"

# photo: (order, pillowed, crop as fractions, corners in the crop scaled to fit 700x620: front TL TR BR BL, back TR, back BR; None: unseen)
VIEWS = {
    "mfjs-meilong-10x10-0": (10, False, (.5, .28, .95, .9), [(35, 90), (432, 180), (382, 582), (30, 432), (578, 78), (505, 418)]),
    "yuxin-huanglong-13x13-0": (13, False, (.5, .18, .96, .85), [(38, 116), (402, 198), (342, 552), (36, 424), (530, 108), (472, 420)]),
    "yuxin-huanglong-14x14-0": (14, False, (.38, .22, .9, .95), [(48, 56), (528, 70), (514, 604), (46, 548), (620, 66), None]),
    "yuxin-huanglong-17x17-0": (17, True, (.5, .18, 1, .85), [(92, 122), (392, 172), (400, 575), (90, 505), (623, 145), (628, 512)]),
    "sengso-19x19-0": (19, True, (.58, .3, 1, .86), [(52, 92), (503, 145), (452, 595), (52, 460), (597, 75), (550, 450)]),
    "moyu-21x21-0": (21, True, (.55, .45, .9, .98), [(90, 122), (505, 135), (495, 580), (90, 510), (560, 118), None]),
    # checked only, never fitted
    "mfjs-meilong-11x11-0": (11, False, (.5, .26, .95, .9), [(18, 107), (367, 187), (331, 590), (15, 467), (569, 99), (531, 455)]),
    "mfjs-meilong-12x12-0": (12, False, (.5, .28, .98, .94), [(25, 89), (378, 168), (337, 600), (16, 455), None, (533, 463)]),
    "qiyi-10x10-0": (10, False, (.5, .24, .98, .96), [(25, 84), (400, 131), (377, 587), (15, 497), (602, 85), (579, 487)]),
    "qiyi-11x11-0": (11, False, (.46, .24, .98, .94), [(15, 71), (451, 100), (433, 591), (15, 512), (600, 61), (579, 470)]),
    "yuxin-huanglong-10x10-0": (10, False, (.5, .38, .98, .98), [(90, 108), (407, 143), (407, 547), (93, 493), (627, 95), (625, 472)]),
    "yuxin-huanglong-11x11-0": (11, False, (.5, .44, .98, .98), [(87, 79), (363, 119), (355, 522), (89, 452), (630, 79), (625, 459)]),
    "yuxin-huanglong-12x12-0": (12, False, (.45, .2, .99, .84), [(99, 107), (421, 203), (387, 592), (99, 455), (654, 104), (606, 455)]),
    "yuxin-huanglong-15x15-0": (15, False, (.5, .28, .96, .92), [(20, 59), (475, 61), (481, 579), (23, 548), (643, 50), (637, 507)]),
    "yuxin-huanglong-16x16-0": (16, False, (.42, .18, 1, 1), [(65, 87), (487, 83), (483, 579), (65, 512), (615, 93), (602, 470)]),
    "moyu-15x15-0": (15, True, (.58, .44, .94, .92), [(80, 153), (450, 200), (427, 617), (80, 520), (601, 143), (563, 497)]),
}


# Where the outermost cuts cross, read off the same crops: front TL TR BR BL, then right face TL BL. They fix which cell is which.
CROSSINGS = {
    "mfjs-meilong-10x10-0": [(88, 167), (341, 236), (313, 495), (83, 398)],
    "yuxin-huanglong-13x13-0": [(85, 193), (318, 250), (282, 479), (77, 396)],
    "yuxin-huanglong-14x14-0": [(111, 153), (440, 155), (427, 512), (111, 473)],
    "yuxin-huanglong-17x17-0": [(105, 175), (335, 227), (347, 523), (113, 471), (443, 220), (450, 517)],
    "sengso-19x19-0": [(80, 152), (423, 201), (390, 543), (69, 443)],
    "moyu-21x21-0": [(132, 180), (441, 195), (437, 517), (132, 470)],
    "mfjs-meilong-11x11-0": [(67, 189), (297, 245), (277, 496), (63, 407)],
    "mfjs-meilong-12x12-0": [(72, 169), (305, 230), (279, 505), (61, 412)],
    "qiyi-10x10-0": [(81, 169), (325, 203), (311, 494), (73, 441)],
    "qiyi-11x11-0": [(83, 158), (365, 181), (353, 492), (82, 447)],
    "yuxin-huanglong-10x10-0": [(141, 185), (348, 212), (348, 470), (141, 430)],
    "yuxin-huanglong-11x11-0": [(128, 152), (308, 180), (303, 438), (128, 393)],
    "yuxin-huanglong-12x12-0": [(140, 187), (355, 255), (335, 505), (138, 417)],
    "yuxin-huanglong-15x15-0": [(81, 138), (398, 140), (403, 495), (83, 471)],
    "yuxin-huanglong-16x16-0": [(113, 156), (408, 159), (405, 501), (111, 455)],
    "moyu-15x15-0": [(105, 208), (390, 250), (375, 567), (105, 485)],
}


# Middles of the edges, read off the same crops: x of the front's left and right edges, y of its top and bottom, x of the far edge of the
# right face. A rounded edge is read at its 45 degree line.
RIMS = {
    "mfjs-meilong-10x10-0": (32, 411, 125, 503, 545),
    "yuxin-huanglong-13x13-0": (40, 370, 157, 490, 500),
    "yuxin-huanglong-14x14-0": (50, 520, 72, 575, 620),
    "yuxin-huanglong-17x17-0": (59, 398, 125, 563, 663),
    "sengso-19x19-0": (19, 499, 100, 555, 590),
    "moyu-21x21-0": (72, 519, 117, 565, 569),
    "mfjs-meilong-11x11-0": (15, 349, 147, 528, 550),
    "mfjs-meilong-12x12-0": (20, 358, 128, 527, None),
    "qiyi-10x10-0": (20, 389, 107, 543, 591),
    "qiyi-11x11-0": (15, 442, 85, 550, 590),
    "yuxin-huanglong-10x10-0": (92, 408, 125, 520, 627),
    "yuxin-huanglong-11x11-0": (87, 359, 97, 488, 628),
    "yuxin-huanglong-12x12-0": (101, 404, 153, 523, 630),
    "yuxin-huanglong-15x15-0": (21, 478, 60, 561, 642),
    "yuxin-huanglong-16x16-0": (65, 485, 87, 552, 610),
    "moyu-15x15-0": (55, 447, 161, 587, 610),
}


FITTED = ("mfjs-meilong-10x10-0", "yuxin-huanglong-13x13-0", "yuxin-huanglong-14x14-0", "yuxin-huanglong-17x17-0", "sengso-19x19-0", "moyu-21x21-0")
# checkered, but the top is a sliver, or of colours that do not tell apart
NO_TOP = ("yuxin-huanglong-10x10-0", "yuxin-huanglong-11x11-0", "yuxin-huanglong-14x14-0")
PLAIN = ("qiyi-11x11-0", "yuxin-huanglong-15x15-0", "yuxin-huanglong-16x16-0")   # solved, so without a pattern to lock on to


def load(name, crop):
    im = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    h, w = im.shape[:2]
    x0, y0, x1, y1 = crop
    c = im[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
    s = min(620 / c.shape[0], 700 / c.shape[1])
    return cv2.resize(c, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)


def height(u, v, H, q):
    if q > .9995:
        return np.full_like(u, H)
    k = q * H
    D = (3 * k * k - H * H) / (2 * (H - k))
    return np.sqrt(np.maximum((H + D) ** 2 - u * u - v * v, 0)) - D


def rot(r):
    return cv2.Rodrigues(np.asarray(r, float))[0]


FACES = {"front": lambda u, v, h: (u, v, h), "right": lambda u, v, h: (h, v, -u), "top": lambda u, v, h: (u, h, -v)}


def middle(name, crop):
    """Where the middle of the whole photograph is, in pixels of the scaled crop."""
    h, w = cv2.imread(str(PHOTOS / f"{name}.jpg")).shape[:2]
    x0, y0, x1, y1 = crop
    s = min(620 / (int(y1 * h) - int(y0 * h)), 700 / (int(x1 * w) - int(x0 * w)))
    return (h / 2 - int(y0 * h)) * s, (w / 2 - int(x0 * w)) * s


def project(cam, xyz, size):
    """``size``: the optical centre in pixels, (row, column)."""
    r, tx, ty, d, f = cam[:3], cam[3], cam[4], np.exp(cam[5]), np.exp(cam[6])
    p = np.stack(xyz, -1) @ rot(r).T
    z = d - p[..., 2]
    # shops crop their photographs, so the optical centre may be off the middle: the last two numbers, in hundreds of pixels
    cx, cy = cam[9:11] if len(cam) > 9 else (0., 0.)
    return np.stack([size[1] + 100 * cx + f * 700 * (p[..., 0] + tx * d) / z, size[0] + 100 * cy - f * 700 * (p[..., 1] + ty * d) / z], -1)


def edge(v, H, q):
    """Where two pillowed faces meet, at height v along the edge."""
    if q > .9995:
        return np.full_like(v, H)
    k = q * H
    D = (3 * k * k - H * H) / (2 * (H - k))
    return (-D + np.sqrt(np.maximum(D * D - 2 * (D * D + v * v - (H + D) ** 2), 0))) / 2


def grid(n, t, q, m=5, rim=.12):
    """m x m sample points in every cell, clear of its borders: (u, v, i, j)."""
    c = n / 2 - 1
    H = c + t
    a = (np.arange(m) + .5) / m * .64 + .18
    inner = -c + np.arange(n - 2)[:, None] + a
    line = np.concatenate([(-c - t * a[::-1] * 1.0)[None], inner, (c + t * a)[None]])
    i, j = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    u = np.repeat(line[:, None, :, None], n, 1) + np.zeros((1, n, 1, m))
    v = np.repeat(line[None, :, None, :], n, 0) + np.zeros((n, 1, m, 1))
    # on a pillow the rim cells are cut short: squeeze the outer layer between the cut and the edge
    if q < .9995:
        for _ in range(3):
            eu, ev = edge(v, H, q), edge(u, H, q)
            u0, v0 = u.copy(), v.copy()
            lu, lv = np.repeat(line[:, None, :, None], n, 1) + np.zeros((1, n, 1, m)), np.repeat(line[None, :, None, :], n, 0) + np.zeros((n, 1, m, 1))
            u = np.where(np.abs(lu) > c, np.sign(lu) * (c + (np.abs(lu) - c) / t * (eu - c)), lu)
            v = np.where(np.abs(lv) > c, np.sign(lv) * (c + (np.abs(lv) - c) / t * (ev - c)), lv)
    return u, v, H


def sample(img, p):
    return cv2.remap(img, p[..., 0].astype(np.float32).reshape(-1, 1), p[..., 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REPLICATE).reshape(p.shape[:-1])


def signal(im, face):
    """A channel in which the two colours of a face differ: blue for white/yellow, green for red/orange, blue - green on top."""
    f = cv2.GaussianBlur(im, (0, 0), 1.0).astype(np.float32)
    return {"front": f[..., 0], "right": f[..., 1] - .3 * f[..., 2], "top": f[..., 0] - f[..., 1]}[face]


def pattern(means):
    """The checker as flags a_i xor b_j, from the means of the cells (columns i, rows j)."""
    x = means - np.median(means)
    x = means - (means.max() + means.min()) / 2
    a, b = np.ones(x.shape[0]), np.sign(x[x.shape[0] // 2] + 1e-9)
    for _ in range(20):
        a = np.sign(x @ b + 1e-9)
        b = np.sign(a @ x + 1e-9)
    return np.outer(a, b)


# How far the focal length (as a logarithm) and the optical centre (hundreds of pixels) are likely to be from the usual: shops
# paste a photograph of the cube next to one of its box.
LOOSE = (.3, .8)


def fit(name, shape=None, checker=None):
    """``shape``: (t, q) to hold fixed, so that only the camera is found; the result is then the camera and the checker of the front.

    The cubes are photographed after the same turns in all directions, so then the other faces are taken to have that checker too,
    or its opposite. ``checker``: that pattern, if it is known already.
    """

    n, pillow, crop, corners = VIEWS[name]
    im = load(name, crop)
    size = middle(name, crop)
    sig = signal(im, "front")
    seen = [i for i, c in enumerate(corners) if c]
    corners = np.array([corners[i] for i in seen], float)
    signs = np.array([(-1, 1, 1), (1, 1, 1), (1, -1, 1), (-1, -1, 1), (1, 1, -1), (1, -1, -1)], float)[seen]
    c = n / 2 - 1

    marks = np.array(CROSSINGS[name], float)

    def off(x):
        """Pixels from the clicked crossings (counted in full) and from the corners (rounded on the real cube, so a fifth)."""
        rim = (project(x, tuple((signs * (c + x[7]) * x[8]).T), size) - corners).ravel()
        h = height(np.array([c]), np.array([c]), c + x[7], x[8])[0]
        at = np.array([(-c, c, h), (c, c, h), (c, -c, h), (-c, -c, h), (h, c, c), (h, -c, c)])[:len(marks)]
        e = edge(np.zeros(1), c + x[7], x[8])[0]
        mid = project(x, tuple(np.array([(-e, 0, e), (e, 0, e), (0, e, e), (0, -e, e), (e, 0, -e)]).T), size)
        far = np.array([mid[0, 0], mid[1, 0], mid[2, 1], mid[3, 1], mid[4, 0]]) - np.array([mid[4, 0] if r is None else r for r in RIMS[name]])
        return np.r_[(project(x, tuple(at.T), size) - marks).ravel() * 2, rim / 5, far * (2 if pillow or n < 13 else 1)]

    def cells(x, face="front", m=5):
        u, v, H = grid(n, x[7], x[8], m)
        return project(x, FACES[face](u, v, height(u, v, H, x[8])), size)

    SIDES = ("front", "right", "top") if shape and name not in NO_TOP else ("front", "right")

    def levels(x, sigs, m):
        out = []
        for face in SIDES:
            val = sample(sigs[face], cells(x, face, m))
            want = pattern(val.mean((2, 3)))
            if shape and checker is not None:
                # out goes the uneven light: a plane
                a = np.stack([np.ones(n * n), *(g.ravel() for g in np.meshgrid(np.arange(n), np.arange(n), indexing="ij"))], 1)
                y = val.mean((2, 3)).ravel()
                y = y - a @ np.linalg.lstsq(a, y, rcond=None)[0]
                want = checker if (y * checker.ravel()).sum() > 0 else -checker
            if not ((want < 0).any() and (want > 0).any()):
                return None
            out.append((want, np.median(val[want < 0]), np.median(val[want > 0])))
        return out

    def agreement(x, sigs, lv, m=5):
        return [float(((sample(sigs[f], cells(x, f, m)) - (lo + hi) / 2) * want[:, :, None, None] > 0).mean()) for f, (want, lo, hi) in zip(SIDES, lv)]

    def fits(x, lv, sigs, m, hold):
        out = []
        for face, (want, lo, hi), weight in zip(SIDES, lv, (1, .6, .6)):
            e = (sample(sigs[face], cells(x, face, m)) - lo) / (hi - lo + 1e-6) * 2 - 1 - want[:, :, None, None]
            e = np.clip(e, -1.5, 1.5).ravel()
            out.append(weight * np.sign(e) * np.sqrt(.18 * (np.sqrt(1 + (e / .3) ** 2) - 1)))
        k = n * m / 5
        return np.r_[(*out, hold * k * off(x) / 4, .05 * k * (x[6] - np.log(2.5)) / LOOSE[0], .05 * k * x[9:11] / LOOSE[1], 1e3 * (x[7:9] - shape) if shape else 0 if pillow else 1e3 * (x[8] - 1))]

    scale = np.r_[[.02] * 3, .01, .01, .05, .05, .2, .02, .1, .1]
    blurred = {b: {f: signal(cv2.GaussianBlur(im, (0, 0), b) if b > 1 else im, f) for f in SIDES} for b in (4, 2, 1)}

    def climb(x, stages):
        s = None
        for blur, m, hold, steps in stages:
            lv = levels(x, blurred[blur], m)
            if lv is None:
                break
            s = least_squares(fits, x, args=(lv, blurred[blur], m, hold), x_scale=scale, max_nfev=steps, diff_step=1e-4)
            x = s.x
        return x, s

    best = None
    free = np.r_[np.arange(7), 9, 10] if shape else np.arange(11) if pillow else np.r_[np.arange(8), 9, 10]
    for yaw in (-.7, -.45, -.2):                                        # the pose, t and q from the clicked points alone
        for pitch in (.15, .4):
            t0 = .41421 * c + .5
            dist, focal = np.log(2.5 * 700 * 2 * (c + t0) / 430), np.log(2.5)
            aim = (np.mean(marks[:4], 0) - np.array(size[::-1])) / 700 / 2.5 * [1, -1]
            x0 = np.r_[pitch, yaw, 0, aim, dist, focal, t0, .84 if pillow else 1., 0, 0]

            if shape:
                x0[7:9] = shape

            def full(y):
                x = x0.copy()
                x[free] = y
                return x

            s = least_squares(lambda y: np.r_[off(full(y)), (y[6] - np.log(2.5)) / LOOSE[0], full(y)[9:11] / LOOSE[1]], x0[free], x_scale=scale[free], loss="soft_l1", f_scale=4)
            if best is None or s.cost < best[0]:
                best = s.cost, full(s.x)
    x = best[1]
    if shape and name in PLAIN:
        return x, None
    both, SIDES = SIDES, SIDES[:1]
    x, _ = climb(x, ((2, 3, 1, 15),))
    if shape:
        if checker is None:
            checker = levels(x, blurred[1], 5)[0][0]
        SIDES = both
        # A side seen at a slant is easily taken a tile off, so from several focal lengths, and the best is kept.
        tries = [climb(x + step * np.array([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0]), ((4, 3, .7, 12), (2, 3, .5, 12), (1, 5, .3, 20))) for step in (-.35, 0, .35)]
        return min(tries, key=lambda r: r[1].cost)[0], checker
    SIDES = both
    x, s = climb(x, ((2, 3, .7, 15), (1, 5, .3, 30)))
    lv = levels(x, blurred[1], 5)
    agree, right = agreement(x, blurred[1], lv)
    # uncertainty from the fit itself
    J = s.jac
    cov = np.linalg.pinv(J.T @ J) * 2 * s.cost / max(1, len(s.fun) - len(x))
    out = {"n": n, "t": x[7], "t_sd": float(np.sqrt(cov[7, 7])), "q": x[8], "q_sd": float(np.sqrt(cov[8, 8])), "front": float(agree), "rim": float(np.abs(off(x)[-5:]).max() / (2 if pillow or n < 13 else 1)), "off": float(np.abs(off(x)[:2 * len(marks)]).max() / 2), "cam": x.tolist()}
    # the sides, never fitted: same flags along the shared edge are not assumed, only that the pattern is a checker
    out["right"] = right
    for face in ("top",):
        g = signal(im, face)
        val = sample(g, cells(x, face))
        w = pattern(val.mean((2, 3)))
        mid = (np.median(val[w < 0]) + np.median(val[w > 0])) / 2 if (w < 0).any() and (w > 0).any() else val.mean()
        out[face] = float(((val - mid) * w[:, :, None, None] > 0).mean())
    draw(name, im, x, n, size)
    return out


def draw(name, im, x, n, size):
    big = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    c, t, q = n / 2 - 1, x[7], x[8]
    H = c + t
    for face in FACES:
        for w in range(n + 1):
            for flip in (0, 1):
                s = np.linspace(-1, 1, 80)
                if w in (0, n):
                    # the rim itself
                    v = s * H * q
                    a = edge(v, H, q) * (-1 if w == 0 else 1)
                else:
                    a = np.full(80, -c + w - 1.)
                    v = s * edge(a, H, q)
                u, v2 = (a, v) if not flip else (v, a)
                p = project(x, FACES[face](u, v2, height(u, v2, H, q)), size) * 2
                cv2.polylines(big, [np.round(p * 8).astype(np.int32)], False, (255, 0, 255) if face == "front" else (0, 0, 0), 1, cv2.LINE_AA, 3)
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / f"fit-{name}.jpg"), big)


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    names = sys.argv[1:] or list(FITTED)
    with ProcessPoolExecutor(6) as ex:
        res = dict(zip(names, ex.map(fit, names)))
    for k, r in res.items():
        print(f"{k:28s} t={r['t']:.3f}+-{r['t_sd']:.3f} q={r['q']:.4f}+-{r['q_sd']:.4f} front={r['front']:.3f} right={r['right']:.3f} top={r['top']:.3f} clicks<{r['off']:.1f}px rims<{r['rim']:.1f}px formula t={0.41421 * (r['n'] / 2 - 1) + .5:.2f}")
    (OUT / "fit.json").write_text(json.dumps(res, indent=1))
