"""Lays the app's own meshes over product photographs of the big cubes.

The shape is the app's and is not changed: only the camera is found for each photograph (fit.py), then the meshes written by
mesh.gen.ts are drawn through it. Scored: Dice of the two colours of tiles, averaged, where the cube is checkered, and of whole faces
where it is solved. The pattern itself is read off the photograph; where the tiles lie is the model's. Sheets: photo | render | blend | outlines.

    npx vitest run --config tools/bigcubes/vitest.config.ts && python tools/bigcubes/layover.py
"""
import os, sys
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from fit import FITTED, OUT, PLAIN, VIEWS, fit, load, middle, project, signal

cv2.setNumThreads(1)
STICKERED = ("yuxin-huanglong-10x10-0", "yuxin-huanglong-11x11-0")
# where the signal of fit.py is high, and low
COLOURS = {0: ((245, 245, 245), (40, 225, 250)), 1: ((30, 130, 250), (40, 40, 215)), 2: ((215, 140, 30), (60, 190, 60))}


def mesh(name):
    return np.fromfile(OUT / f"mesh-{name}.bin", np.float32).reshape(-1, 13)


def shape_of(name):
    """(t, q) of a mesh, read off its middle column: the front face's farthest point and its corner."""
    m = mesh(name)
    m = m[(m[:, 12] == 0) & (m[:, 9] == 0)]
    n = int(m[:, 10].max()) + 1
    gap = .011                                                      # half the gap between two bodies is taken off the outside
    H = m[:, [2, 5, 8]].max() + gap
    d = m[(m[:, 10] == n - 1) & (m[:, 11] == n - 1)][:, :9].reshape(-1, 3)
    return n, H - (n / 2 - 1), d


def draw(m, cam, size, dims, sticker):
    """Cell drawn at every pixel, as face * 10000 + column * 100 + row + 1, by painting from back to front."""
    m = m[m[:, 12] == (1 if sticker else 0)]
    pts = project(cam, tuple(m[:, :9].reshape(-1, 3).T), size).reshape(-1, 3, 2)
    a, b = pts[:, 1] - pts[:, 0], pts[:, 2] - pts[:, 0]
    keep = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] < 0                  # rows count downwards, so the front is clockwise
    m, pts = m[keep], pts[keep]
    out = np.zeros(dims, np.int32)
    ids = (m[:, 9] * 10000 + m[:, 10] * 100 + m[:, 11] + 1).astype(int)
    for p, i in zip(np.round(pts * 16).astype(np.int32), ids):        # the cube is convex: what faces the camera hides nothing else
        cv2.fillConvexPoly(out, p, int(i), cv2.LINE_8, 4)
    return out


def tiles(im):
    """Masks of the colours of the photograph."""
    h, s, v = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))
    yellow = (h > 18) & (h < 36) & (s > 110) & (v > 90)
    white = (s < 60) & (v > 135)
    orange = (h >= 7) & (h <= 18) & (s > 110)
    red = ((h < 7) | (h > 168)) & (s > 110)
    green = (h >= 36) & (h < 80) & (s > 60)
    blue = (h >= 80) & (h < 130) & (s > 60)
    return dict(yellow=yellow, white=white, orange=orange, red=red, green=green, blue=blue)


def two(im, here, face, col, row, n, checker):
    """Tells the two colours of a checkered face apart: (first, second, the checker by cells, share of cells of the right colour).

    ``checker`` is the pattern of the front: the cubes are photographed after the same turns in all directions, so the other faces
    have it too, or its opposite. The light falls unevenly, so the level between the colours is a plane over the face.
    """
    val = signal(im, face)
    b, g, r = (c.astype(np.float32) for c in cv2.split(im))
    top, low = np.maximum(np.maximum(b, g), r), np.minimum(np.minimum(b, g), r)
    lit = top > (110 if face == "front" else 60)                         # not a groove, black plastic or the box behind
    if face != "front":
        lit &= top - low > .3 * top                                     # not the white background
    use = here & lit
    order = np.lexsort((val[use], col[use] * n + row[use]))
    cells, v = (col[use] * n + row[use])[order], val[use][order]
    first, last = np.searchsorted(cells, np.arange(n * n)), np.searchsorted(cells, np.arange(n * n), "right")
    seen = last - first > 3
    means = np.where(seen, v[np.minimum((first + last) // 2, len(v) - 1)], np.median(v))
    ci, ri = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    A = np.stack([np.ones(n * n), ci.ravel(), ri.ravel()], 1)
    x = means - A @ np.linalg.lstsq(A[seen], means[seen], rcond=None)[0]
    flags = checker if (x[seen] * np.where(checker, 1, -1).ravel()[seen]).sum() > 0 else ~checker
    level = sum(A @ np.linalg.lstsq(A[k & seen], means[k & seen], rcond=None)[0] for k in (flags.ravel(), ~flags.ravel())) / 2
    right = float(((means > level) == flags.ravel())[seen].mean())
    # around the face the level of the nearest cell is used
    _, near = cv2.distanceTransformWithLabels((~here).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(near.max() + 1, np.float32)
    table[near[here]] = level.reshape(n, n)[col[here], row[here]]
    mid = table[near]
    return (val > mid) & lit, (val <= mid) & lit, flags, right


def whole(got):
    """The cells with the gaps between them shared out. The app draws a black border around every tile, as on its other cubes; a
    stickerless cube has none, so against a stickerless cube the cells are compared and not the border."""
    out = got.copy()
    for f in range(3):
        on = (got > 0) & (got // 10000 == f)
        if not on.any():
            continue
        fill = (cv2.morphologyEx(on.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0) & (got == 0)
        _, near = cv2.distanceTransformWithLabels((~on).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        table = np.zeros(near.max() + 1, np.int32)
        table[near[on]] = got[on]
        out[fill] = table[near[fill]]
    return out


def dice(a, b):
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def score(name, variant="", checker=None):
    n, pillow, crop, _ = VIEWS[name]
    key = ("15-pillow" if n == 15 and pillow else str(n)) + variant
    im = load(name, crop)
    size = middle(name, crop)
    _, t, _ = shape_of(key)
    q = SHAPES[key]
    cam, checker = fit(name, (t, q), checker)
    sticker = name in STICKERED
    got = draw(mesh(key), cam, size, im.shape[:2], sticker)
    if not sticker:
        got = whole(got)
    photo = tiles(im)
    face, cell = got // 10000, np.maximum(got % 10000 - 1, 0)
    col, row = cell // 100, cell % 100
    on = got > 0
    res, painted = {}, np.full_like(im, 255)
    # only look near the cube: the box behind it has colours too
    near = cv2.dilate(on.astype(np.uint8), np.ones((9, 9))) > 0
    if sticker:
        near = cv2.morphologyEx(on.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25))) > 0
    names = [("front", 0), ("right", 1)] + ([("top", 2)] if name not in PLAIN and not sticker else [])
    if checker is not None:
        assert (checker == checker[::-1]).all() and (checker == checker[:, ::-1]).all(), name
        flags0 = checker > 0
    for label, f in names:
        here = on & (face == f)
        if name in PLAIN:
            want = {"front": photo["white"], "right": photo["orange"]}[label] & near
            if label == "front":                                       # white is also the background: count only what is inside the outline
                want = want & on
            res[label] = dice(cv2.morphologyEx(want.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0, here)
            painted[here] = (245, 245, 245) if f == 0 else (30, 130, 250)
            continue
        # The checker is read off the photograph; the shape of its cells is the model's.
        one, other, flags, right = two(im, here, label, col, row, n, flags0)
        model = here & flags[np.minimum(col, n - 1), np.minimum(row, n - 1)]
        close = near & (cv2.dilate(here.astype(np.uint8), np.ones((7, 7))) > 0)
        # Both colours count: a face painted all in one of them gets no more than half.
        res[label] = (dice(one & close, model) + dice(other & close, here & ~model)) / 2
        res[label + " tiles"] = right                                  # tile by tile: is the middle of each the right colour?
        if f == 0:
            one0, other0 = one, other
            rim = np.isin(col, (0, n - 1)).astype(int) + np.isin(row, (0, n - 1))
            _, lab = cv2.distanceTransformWithLabels((~here).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            table = np.zeros(lab.max() + 1, int)
            table[lab[here]] = rim[here]
            kind = table[lab]
            for k, family in enumerate(("centres", "edges", "corners")):
                m = kind == k
                parts = [dice(a & close & m, b & m) for a, b in ((one, model), (other, here & ~model)) if (b & m).any()]
                res[family] = float(np.mean(parts))
            # what being one pixel off to the side and one up costs: the finer the checker, the more
            off = [np.roll(b, (1, 1), (0, 1)) for b in (model, here & ~model)]
            res["1px off"] = (dice(off[0], model) + dice(off[1], here & ~model)) / 2
        painted[here & model] = COLOURS[f][0]
        painted[here & ~model] = COLOURS[f][1]
    if sticker:
        body = draw(mesh(key), cam, size, im.shape[:2], False) > 0
        painted[body & ~on] = (25, 25, 25)
        res["all stickers"] = dice((one0 | other0) & near & (cv2.dilate((face == 0).astype(np.uint8) * on, np.ones((9, 9))) > 0), on & (face == 0))
    if not variant:
        edges = np.zeros(im.shape[:2], np.uint8)
        for dx, dy in ((1, 0), (0, 1)):
            edges |= (got != np.roll(got, (dy, dx), (0, 1))).astype(np.uint8)
        lines = im.copy()
        lines[edges > 0] = (255, 0, 255)
        sheet = np.hstack([im, painted, cv2.addWeighted(im, .5, painted, .5, 0), lines])
        for i, w in enumerate(("photo", "app's mesh", "blend", "outlines")):
            cv2.putText(sheet, w, (8 + i * im.shape[1], 18), 0, .55, (0, 0, 0), 1, cv2.LINE_AA)
        cv2.imwrite(str(OUT / f"layover-{name}.jpg"), sheet)
    return name, variant, res, checker


# corner / half width of every mesh, as in src/cuboids/proportions.ts
SHAPES = {}
for n in range(10, 22):
    q = .806 if n >= 17 else 1.
    for v in ("", "-even", "-thin"):
        SHAPES[f"{n}{v}"] = q
    SHAPES[f"{n}-flat"] = 1.
SHAPES.update({"15-pillow": .806, "15-pillow-thin": .806, "15-pillow-flat": 1., "15-pillow-even": .95})

if __name__ == "__main__":
    names = sys.argv[1:] or list(VIEWS)
    with ProcessPoolExecutor(6) as ex:
        done = list(ex.map(score, names))                               # the app's own shape first: it gives the checker
        jobs = [(k, v, c) for k, (_, _, _, c) in zip(names, done) for v in ("-thin", "-even", "-flat") if v != "-flat" or VIEWS[k][1]]
        done += ex.map(score, *zip(*jobs))
    for k in names:
        print(k + ("" if k in FITTED else "  (not used in the fit)"))
        for a, v, r, _ in done:
            if a == k:
                print(f"   {v or 'app':7s}", "  ".join(f"{x} {y:.3f}" for x, y in r.items()))
