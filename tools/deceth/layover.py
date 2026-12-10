"""
Lay the app's real DeCETH meshes over photos of the real puzzle.

    DECETH_MESH_OUT=OUT_DIR/mesh.json npx vitest run --config tools/deceth/vitest.config.ts
    python -I tools/deceth/fit_photos.py PHOTO_DIR OUT_DIR
    python -I tools/deceth/layover.py PHOTO_DIR OUT_DIR

Writes two sheets into OUT_DIR:

* layover_face.png  - per photo: rectified real face | mesh render, face-on | 50/50 | mesh sticker
  outlines on the photo. Scores: Dice per photo and per piece type, and the sticker count.
* layover_cube.png  - the same columns on the whole photo: one perspective camera (9 numbers: pose,
  focal length and lens centre, since the photos are cropped) is fitted to each photo, first to the
  cube's silhouette and then to silhouette and stickers together, so all three visible faces are
  checked at once.

The photos and sheets are not part of the repository.
"""
import json
import pathlib
import sys
from itertools import permutations, product

import cv2
import numpy as np

SIZE = 600  # rectified face, pixels (as in fit_photos.py)
SUPER = 4
FACES = 'UDFBRL'
NORMALS = {'U': (0, 1, 0), 'D': (0, -1, 0), 'F': (0, 0, 1), 'B': (0, 0, -1), 'R': (1, 0, 0), 'L': (-1, 0, 0)}
KINDS = ('corner', 'edge', 'centre', 'inner', 'chiral')


def hex_bgr(h):
    return (int(h[5:7], 16), int(h[3:5], 16), int(h[1:3], 16))


def outline(tri):
    """Boundary loop of one sticker mesh (edges used by a single triangle)."""
    pts = np.array(tri).reshape(-1, 3)
    keys = [tuple(k) for k in np.round(pts, 5)]
    index = {}
    for k, p in zip(keys, pts):
        index.setdefault(k, (len(index), p))
    ids = [index[k][0] for k in keys]
    verts = np.array([p for _, p in sorted(index.values(), key=lambda v: v[0])])
    count, directed = {}, []
    for t in range(0, len(ids), 3):
        a, b, c = ids[t : t + 3]
        if len({a, b, c}) < 3:
            continue
        for e in ((a, b), (b, c), (c, a)):
            count[frozenset(e)] = count.get(frozenset(e), 0) + 1
            directed.append(e)
    step = {a: b for a, b in directed if count[frozenset((a, b))] == 1}
    start = next(iter(step))
    loop, at = [start], step[start]
    while at != start:
        loop.append(at)
        at = step[at]
    assert len(loop) == len(step), 'sticker outline is not a single loop'
    return verts[loop]


def fill(img, pts, value):
    cv2.fillPoly(img, [np.round(pts * 16).astype(np.int32)], value, cv2.LINE_8, 4)


def down(img, w, h):
    return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)


def dice(a, b):
    return float(2 * np.minimum(a, b).sum() / (a.sum() + b.sum() + 1e-9))


def sticker_pixels(photo, threshold):
    value = cv2.cvtColor(photo, cv2.COLOR_BGR2HSV)[..., 2].astype(np.float32)
    return np.clip((value - threshold) / 30 + 0.5, 0, 1)


def object_mask(photo):
    """The cube against its white backdrop: everything not reachable from the border over near-white."""
    white = (photo.min(axis=2) > 236).astype(np.uint8)
    padded = cv2.copyMakeBorder(white, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(padded, None, (0, 0), 2)
    obj = (padded[1:-1, 1:-1] != 2).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(obj)
    return (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.float32)


def components(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats((mask > 0.5).astype(np.uint8), connectivity=4)
    return int((stats[1:, cv2.CC_STAT_AREA] > 150).sum())


def label(img, text):
    cv2.rectangle(img, (0, 0), (img.shape[1], 26), (255, 255, 255), -1)
    cv2.putText(img, text, (6, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1, cv2.LINE_AA)
    return img


def sheet_row(photo, render, mask_region, outlines, titles):
    blend = photo.copy()
    mix = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    blend[mask_region] = mix[mask_region]
    lined = photo.copy()
    cv2.polylines(lined, outlines, True, (255, 0, 255), 1, cv2.LINE_AA)
    return np.hstack([label(p.copy(), t) for p, t in zip((photo, render, blend, lined), titles)])


# ------------------------------------------------------------------ face-on sheet


def face_to_px(p):
    return np.column_stack([(p[:, 0] + 1) * SIZE / 2, (1 - p[:, 1]) * SIZE / 2])


def face_layover(photo_dir, entry, bodies, stickers, colour):
    photo = cv2.imread(str(photo_dir / entry['file']))
    dst = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])
    h = cv2.getPerspectiveTransform(np.float32(entry['corners']).reshape(4, 2), dst)
    rect = cv2.warpPerspective(photo, h, (SIZE, SIZE), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
    mask = cv2.warpPerspective(sticker_pixels(photo, entry['threshold']), h, (SIZE, SIZE))
    yy, xx = (np.mgrid[0:SIZE, 0:SIZE] + 0.5) / (SIZE / 2) - 1
    r = 0.07
    window = (np.hypot(np.maximum(np.abs(xx) - (1 - r), 0), np.maximum(np.abs(yy) - (1 - r), 0)) <= r) & (
        np.abs(xx) < 0.985
    ) & (np.abs(yy) < 0.985)
    mask = mask * window

    big = SIZE * SUPER
    # Dark behind the pieces: the core shows through the gaps between them, as in the app.
    render = np.full((big, big, 3), (13, 11, 11), np.uint8)
    for tris in bodies:
        for t in tris:
            n = np.cross(t[1] - t[0], t[2] - t[0])
            if n[2] > 1e-9 and t[:, 2].min() > 0.9:
                fill(render, face_to_px(t) * SUPER, (22, 20, 20))
    families = {k: np.zeros((big, big), np.uint8) for k in KINDS}
    total = np.zeros((big, big), np.uint8)
    lines = []
    median = np.median(rect[(mask > 0.9)], axis=0)
    for s in stickers:
        if s['face'] != 'F':
            continue
        px = face_to_px(s['outline'])
        fill(render, px * SUPER, [int(v) for v in median])
        fill(families[s['kind']], px * SUPER, 255)
        fill(total, px * SUPER, 255)
        lines.append(np.round(px).astype(np.int32))
    render = down(render, SIZE, SIZE)
    pred = down(total, SIZE, SIZE).astype(np.float32) / 255 * window
    near = np.ones((11, 11), np.uint8)
    per_kind = {}
    for k, img in families.items():
        m = down(img, SIZE, SIZE).astype(np.float32) / 255 * window
        region = cv2.dilate((m > 0.5).astype(np.uint8), near)
        per_kind[k] = dice(m * region, mask * region)
    score = dice(pred, mask)
    stats = {'dice': score, 'kinds': per_kind, 'photo_stickers': components(mask), 'mesh_stickers': components(pred)}
    row = sheet_row(rect, render, window, lines, (entry['file'], '3D mesh, face-on', f'50/50  Dice {score:.3f}', 'mesh outlines on photo'))
    return row, stats


# ------------------------------------------------------------------ whole-cube sheet


class Camera:
    """p = [rotation vector, translation, log focal length, lens centre x, lens centre y]."""

    def __init__(self, shape):
        self.h, self.w = shape[:2]

    def project(self, p, pts):
        rot = cv2.Rodrigues(p[:3])[0]
        c = pts @ rot.T + p[3:6]
        return np.exp(p[6]) * c[:, :2] / c[:, 2:3] + p[7:9]

    def eye(self, p):
        return -cv2.Rodrigues(p[:3])[0].T @ p[3:6]


def front_facing(cam, p, stickers):
    eye = cam.eye(p)
    return [s for s in stickers if np.dot(NORMALS[s['face']], eye - s['outline'].mean(axis=0)) > 0]


def sticker_render(cam, p, stickers, scale=2):
    img = np.zeros((cam.h * scale, cam.w * scale), np.uint8)
    for s in front_facing(cam, p, stickers):
        fill(img, cam.project(p, s['outline']) * scale, 255)
    return down(img, cam.w, cam.h).astype(np.float32) / 255


def start_poses(cam, corners):
    obj = np.array([(-1, 1, 1), (1, 1, 1), (1, -1, 1), (-1, -1, 1)], float)
    img = np.array(corners, float).reshape(4, 2)
    for mult in (1.5, 2, 3, 4, 6, 9):
        f = mult * max(cam.w, cam.h)
        k = np.array([[f, 0, cam.w / 2], [0, f, cam.h / 2], [0, 0, 1]], float)
        ok, rvec, tvec = cv2.solvePnP(obj, img, k, None, flags=cv2.SOLVEPNP_ITERATIVE)
        yield np.concatenate([rvec.ravel(), tvec.ravel(), [np.log(f), cam.w / 2, cam.h / 2]])


CUBE_CORNERS = np.array(list(product((-1.0, 1.0), repeat=3)))


def climb(p, score, steps):
    """Coordinate descent on the nine camera numbers."""
    best = score(p)
    for size in (4.0, 2.0, 1.0, 0.5, 0.25, 0.12, 0.06):
        moved = True
        while moved:
            moved = False
            for i, step in enumerate(steps(p) * size):
                for sign in (1, -1):
                    q = p.copy()
                    q[i] += sign * step
                    if i == 6:  # move the camera back as the focal length grows, keeping the size
                        q[5] *= np.exp(sign * step)
                    v = score(q)
                    if v > best + 1e-6:
                        p, best, moved = q, v, True
                        break
    return p, best


def fit_camera(cam, corners, stickers, target, obj):
    half = cv2.resize(obj, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)

    def silhouette(q):
        """Overlap of the whole cube's outline with the photo's: this pins down the focal length."""
        img = np.zeros(half.shape, np.uint8)
        hull = cv2.convexHull((cam.project(q, CUBE_CORNERS) * 0.5 * 16).astype(np.float32))
        cv2.fillConvexPoly(img, np.round(hull).astype(np.int32), 255, cv2.LINE_8, 4)
        return dice(img.astype(np.float32) / 255, half)

    def steps(q):
        return np.array([0.02, 0.02, 0.02, 0.01, 0.01, 0.01 * q[5], 0.04, 4.0, 4.0])

    fits = [climb(p, silhouette, steps) for p in start_poses(cam, corners)]
    p = max(fits, key=lambda r: r[1])[0]
    p, _ = climb(p, lambda q: dice(sticker_render(cam, q, stickers), target) + 4 * silhouette(q), lambda q: steps(q) / 3)
    return p, dice(sticker_render(cam, p, stickers), target), silhouette(p)


def classify(bgr):
    h, s, v = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2HSV)[0, 0].astype(float)
    h *= 2
    if s < 40:
        return 'U'  # white
    if h < 9 or h > 330:
        return 'R'  # red
    if h < 40:
        return 'L'  # orange
    if h < 90:
        return 'D'  # yellow (lime on the real cube)
    if h < 170:
        return 'F'  # green
    return 'B'


def rotations():
    for perm in permutations(range(3)):
        for signs in product((1, -1), repeat=3):
            m = np.zeros((3, 3))
            for i, (j, s) in enumerate(zip(perm, signs)):
                m[i, j] = s
            if np.linalg.det(m) > 0:
                yield m


def cube_layover(photo_dir, entry, bodies, stickers, colours):
    photo = cv2.imread(str(photo_dir / entry['file']))
    zoom = max(1.0, 625 / photo.shape[0])
    photo = cv2.resize(photo, None, fx=zoom, fy=zoom, interpolation=cv2.INTER_CUBIC)
    corners = np.array(entry['corners']) * zoom
    cam = Camera(photo.shape)
    obj = object_mask(photo)
    target = sticker_pixels(photo, entry['threshold']) * obj
    p, score, outline_score = fit_camera(cam, corners, stickers, target, obj)

    # Which face colour does each visible side of the posed cube show in the photo?
    samples = {}
    for s in front_facing(cam, p, stickers):
        px = cam.project(p, s['outline'])
        core = px.mean(axis=0) + (px - px.mean(axis=0)) * 0.6
        m = np.zeros(photo.shape[:2], np.uint8)
        fill(m, core, 1)
        if m.sum() > 20:
            samples.setdefault(s['face'], []).append(classify(np.median(photo[m > 0], axis=0)))
    seen = {g: max(set(v), key=v.count) for g, v in samples.items() if len(v) >= 3}
    agree = {g: samples[g].count(c) / len(samples[g]) for g, c in seen.items()}
    turn = None
    for m in rotations():
        names = {g: next(n for n, v in NORMALS.items() if np.allclose(v, m @ NORMALS[g])) for g in seen}
        if names == seen:
            turn = m
    paint = {
        g: g if turn is None else next(n for n, v in NORMALS.items() if np.allclose(v, turn @ NORMALS[g])) for g in FACES
    }

    scale = 3
    render = np.full((cam.h * scale, cam.w * scale, 3), 255, np.uint8)
    eye = cam.eye(p)
    tris = np.concatenate(bodies)
    normal = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    visible = np.einsum('ij,ij->i', normal, eye - tris[:, 0]) > 0
    depth = np.linalg.norm(tris.mean(axis=1) - eye, axis=1)
    order = np.argsort(-depth)
    order = order[visible[order]]
    flat = cam.project(p, tris.reshape(-1, 3)).reshape(-1, 3, 2) * scale
    for i in order:
        fill(render, flat[i], (22, 20, 20))
    lines = []
    for s in front_facing(cam, p, stickers):
        px = cam.project(p, s['outline'])
        fill(render, px * scale, colours[paint[s['face']]])
        lines.append(np.round(px).astype(np.int32))
    render = down(render, cam.w, cam.h)

    stats = {
        'dice': score,
        'faces': {seen[g]: round(agree[g], 2) for g in seen},
        'colour_scheme_matches': turn is not None,
        'silhouette_dice': round(outline_score, 4),
    }
    # Crop every panel to the cube.
    ys, xs = np.nonzero(obj > 0.5)
    y0, y1, x0, x1 = max(ys.min() - 30, 0), min(ys.max() + 10, cam.h), max(xs.min() - 10, 0), min(xs.max() + 10, cam.w)
    region = (obj > 0.5) | (cv2.cvtColor(render, cv2.COLOR_BGR2GRAY) < 250)
    row = sheet_row(photo, render, region, lines, ('', '', '', ''))
    panels = [row[:, i * cam.w : (i + 1) * cam.w][y0:y1, x0:x1].copy() for i in range(4)]
    titles = (entry['file'], '3D mesh, fitted camera', f'50/50  Dice {score:.3f}', 'mesh outlines on photo')
    panels = [label(cv2.resize(a, (int(a.shape[1] * 520 / a.shape[0]), 520), interpolation=cv2.INTER_AREA), t) for a, t in zip(panels, titles)]
    return np.hstack(panels), stats


def stack(rows):
    width = max(r.shape[1] for r in rows)
    return np.vstack([cv2.copyMakeBorder(r, 0, 6, 0, width - r.shape[1], cv2.BORDER_CONSTANT, value=(128, 128, 128)) for r in rows])


def main():
    photo_dir, out_dir = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    mesh = json.loads((out_dir / 'mesh.json').read_text())
    bodies = [np.array(b).reshape(-1, 3, 3) for b in mesh['bodies']]
    stickers = [{'face': s['face'], 'kind': s['kind'], 'outline': outline(s['tri'])} for s in mesh['stickers']]
    colours = {k: hex_bgr(v) for k, v in mesh['colors'].items()}
    entries = json.loads((out_dir / 'fit.json').read_text())
    for name, run, extra in (('face', face_layover, None), ('cube', cube_layover, colours)):
        rows = []
        for entry in entries:
            row, stats = run(photo_dir, entry, bodies, stickers, extra)
            rows.append(row)
            print(name, entry['file'], json.dumps(stats, default=float))
        cv2.imwrite(str(out_dir / f'layover_{name}.png'), stack(rows))


if __name__ == '__main__':
    main()
