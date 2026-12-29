"""Lays the app's final meshes over the three photos, through the cameras of fit.py, and scores how well the areas agree.

    npx vitest run --config tools/hungarian/vitest.config.ts     (writes the meshes)
    python tools/hungarian/fit.py                                (writes the cameras)
    python tools/hungarian/layover.py

Both the photo and the render are sorted pixel by pixel into background, plastic and the colours of the balls. Per class, Dice is
twice the shared area over the sum of the two (1 is a perfect match). "moved" is a wrong model for comparison: every ball 0.07
farther from the middle of its ring and the plastic 6% larger.
Writes fit-out/hungarian-rings/layover-<photo>.png: photo, render, half of each, photo with the render's outlines.
"""
import json

import cv2
import numpy as np

from picks import COLOURS, PHOTOS, PLACES

OUT = 'fit-out/hungarian-rings'
CLASSES = ['background', 'plastic', 'red', 'black', 'yellow', 'blue', 'green']
# As the app shows them (puzzles/hungarian.ts), plus the green of the third photo's set; BGR.
INKS = {'red': (66, 41, 187), 'black': (28, 25, 24), 'yellow': (38, 183, 244), 'blue': (189, 113, 31), 'green': (54, 143, 67), 'plastic': (182, 206, 217)}
GAP = np.sqrt(2)


def ring_of(place):
    return np.array([(-GAP if place[0] == 'L' else GAP) / 2, 0.0])


def model(mesh, moved):
    """Triangles of each part in the camera fit's frame: x right, y up on the face, z out of it from the balls' middles."""
    out = []
    for k, part in enumerate(mesh['parts']):
        p = np.array(part['p']).reshape(-1, 3)
        p = np.stack([p[:, 0], -p[:, 2], p[:, 1] - mesh['centre']], axis=1)
        if moved and k < len(PLACES):
            middle = p.mean(axis=0)[:2]
            away = middle - ring_of(PLACES[k])
            p[:, :2] += 0.07 * away / np.linalg.norm(away)
        elif moved:
            p[:, :2] *= 1.06
        out.append((p, np.array(part['i']).reshape(-1, 3)))
    return out


def render(parts, classes, camera, scale=1):
    """A z-buffer picture: the class of every pixel, and a shaded colour picture."""
    w, h = (int(v * scale) for v in camera['size'])
    f = camera['f'] * scale
    k = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1.0]])
    rot = cv2.Rodrigues(np.array(camera['rvec']))[0]
    tvec = np.array(camera['tvec'])
    depth = np.full((h, w), np.inf)
    label = np.zeros((h, w), np.uint8)
    picture = np.full((h, w, 3), 236, np.uint8)
    light = np.array([-0.3, 0.5, 0.8])
    light /= np.linalg.norm(light)
    for (p, tris), cls in zip(parts, classes):
        cam = p @ rot.T + tvec
        uv = cam @ k.T
        uv = uv[:, :2] / uv[:, 2:]
        normal = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
        normal /= np.linalg.norm(normal, axis=1, keepdims=True) + 1e-20
        shade = 0.55 + 0.45 * np.clip(normal @ light, 0, 1)
        ink = np.array(INKS[CLASSES[cls]], float)
        for t, tri in enumerate(tris):
            a, b, c = uv[tri]
            x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
            x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if x1 < x0 or y1 < y0 or abs(area) < 1e-12:
                continue
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            wa = ((b[0] - xs) * (c[1] - ys) - (b[1] - ys) * (c[0] - xs)) / area
            wb = ((c[0] - xs) * (a[1] - ys) - (c[1] - ys) * (a[0] - xs)) / area
            wc = 1 - wa - wb
            inside = (wa >= -1e-6) & (wb >= -1e-6) & (wc >= -1e-6)
            if not inside.any():
                continue
            z = 1 / (wa / cam[tri[0], 2] + wb / cam[tri[1], 2] + wc / cam[tri[2], 2])
            box = (slice(y0, y1 + 1), slice(x0, x1 + 1))
            near = inside & (z < depth[box])
            depth[box][near] = z[near]
            label[box][near] = cls
            picture[box][near] = np.clip(ink * shade[t], 0, 255).astype(np.uint8)
    return label, picture


def segment(img, colours):
    """The class of every pixel of a photo, by hue, saturation and brightness."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(int)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    out = np.zeros(h.shape, np.uint8)
    # Cream is yellower than the paper it lies on.
    out[(lab[..., 2] - 128 > 6) | (v < 200)] = CLASSES.index('plastic')
    out[v < 70] = CLASSES.index('black')
    vivid = (s > 115) & (v > 50)
    for name, lo, hi in (('red', 160, 180), ('red', 0, 8), ('yellow', 14, 34), ('green', 40, 85), ('blue', 90, 130)):
        if name in colours:
            out[vivid & (h >= lo) & (h <= hi)] = CLASSES.index(name)
    return cv2.medianBlur(out, 5)


def dice(a, b):
    total = a.sum() + b.sum()
    return 2 * (a & b).sum() / total if total else 1.0


def scores(truth, label):
    present = [c for c in range(1, len(CLASSES)) if (truth == c).sum() > 0.005 * truth.size]
    per = {CLASSES[c]: dice(truth == c, label == c) for c in present}
    iou = {n: d / (2 - d) for n, d in per.items()}
    per['all'] = dice(truth > 0, label > 0)
    return per, float(np.mean([per[n] for n in iou])), float(np.mean(list(iou.values())))


def islands(label, colours):
    """How many separate blobs of ball colours there are."""
    n = 0
    for name in colours:
        mask = (label == CLASSES.index(name)).astype(np.uint8)
        _, _, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
        n += int((stats[1:, cv2.CC_STAT_AREA] > 0.0002 * label.size).sum())
    return n


def main():
    with open(f'{OUT}/mesh.json') as f:
        mesh = json.load(f)
    with open(f'{OUT}/cameras.json') as f:
        cameras = json.load(f)
    right, wrong = model(mesh, False), model(mesh, True)
    for photo, camera in cameras.items():
        img = cv2.imread(f'{PHOTOS}/{photo}')
        colours = set(COLOURS[photo].values())
        truth = segment(img, colours)
        classes = [CLASSES.index(COLOURS[photo][p]) for p in PLACES] + [CLASSES.index('plastic')]
        scale = 1
        if img.shape[1] < 600:
            scale = 4
            img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            truth = segment(img, colours)
        label, picture = render(right, classes, camera, scale)
        per, mean, iou = scores(truth, label)
        _, moved, _ = scores(truth, render(wrong, classes, camera, scale)[0])
        print(f'{photo}: mean Dice {mean:.3f} (IoU {iou:.3f}), moved {moved:.3f}; ' + ', '.join(f'{n} {d:.3f}' for n, d in per.items()))
        print(f'  blobs of ball colour: photo {islands(truth, colours)}, render {islands(label, colours)}')
        edges = cv2.Canny(cv2.cvtColor(picture, cv2.COLOR_BGR2GRAY), 30, 90)
        over = img.copy()
        over[cv2.dilate(edges, np.ones((2, 2), np.uint8)) > 0] = (255, 0, 255)
        blend = cv2.addWeighted(img, 0.5, picture, 0.5, 0)
        sheet = np.vstack([np.hstack([img, picture]), np.hstack([blend, over])])
        stem = photo.split('.')[0]
        cv2.imwrite(f'{OUT}/layover-{stem}.png', sheet)
        palette = np.array([(236, 236, 236)] + [INKS[c] for c in CLASSES[1:]], np.uint8)
        cv2.imwrite(f'{OUT}/classes-{stem}.png', np.hstack([palette[truth], palette[label]]))


if __name__ == '__main__':
    main()
