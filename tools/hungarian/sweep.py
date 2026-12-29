"""Fits the sizes of the plastic that the ball centres say nothing about, by laying changed copies of the mesh over the photos.

    python tools/hungarian/sweep.py        (after mesh.gen.ts and fit.py)

Vertices of the plastic are moved as the size in question would move them, so nothing is cut again. Coordinate descent on the
mean, over the three photos, of the Dice scores of the plastic and of the whole silhouette, at half size. The best found so far
is printed and kept in fit-out/hungarian-rings/sweep.json, from which a new run goes on.
"""
import json
import os

import cv2
import numpy as np

from layover import CLASSES, OUT, dice, model, render, segment
from picks import COLOURS, PHOTOS, PLACES

SAVE = f'{OUT}/sweep.json'
# How much is added to what render/hungarian.ts has now, in ring radii, and the first step.
STEPS = {'outside': 0.02, 'thick': 0.04, 'lip': 0.02, 'wall': 0.02, 'ball': 0.004}


def changed(parts, plastic, ball, delta):
    out = []
    for k, (p, tris) in enumerate(parts):
        p = p.copy()
        if k < len(PLACES):
            middle = p.mean(axis=0)
            p = middle + (p - middle) * (1 + delta['ball'] / ball)
        else:
            gap = np.sqrt(2) / 2
            near = np.stack([np.clip(p[:, 0], -gap, gap), np.zeros(len(p))], axis=1)
            from_axis = p[:, :2] - near
            d = np.linalg.norm(from_axis, axis=1)
            rings = np.minimum(np.linalg.norm(p[:, :2] - [-gap, 0], axis=1), np.linalg.norm(p[:, :2] - [gap, 0], axis=1))
            outer = (d > 1 + plastic['groove'] + 0.03) & (rings > 1 + plastic['groove'] + 0.03)
            p[outer, :2] += from_axis[outer] / d[outer, None] * delta['outside']
            # The inner side of a wall, towards the middle of its ring.
            for x in (-gap, gap):
                v = p[:, :2] - [x, 0]
                r = np.linalg.norm(v, axis=1)
                inner = np.abs(r - (1 - plastic['groove'] - plastic['wall'])) < 0.02
                p[inner, :2] -= v[inner] / r[inner, None] * delta['wall']
            top = p[:, 2] > plastic['lip'] - 0.04
            bottom = p[:, 2] < plastic['lip'] - plastic['thick'] + 0.06
            p[top, 2] += delta['lip']
            p[bottom, 2] -= delta['thick']
        out.append((p, tris))
    return out


def main():
    with open(f'{OUT}/mesh.json') as f:
        mesh = json.load(f)
    with open(f'{OUT}/cameras.json') as f:
        cameras = json.load(f)
    plastic = mesh['plastic']
    parts = model(mesh, False)
    photos = []
    for photo, camera in cameras.items():
        img = cv2.imread(f'{PHOTOS}/{photo}')
        colours = set(COLOURS[photo].values())
        scale = 0.5 if img.shape[1] > 600 else 2
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
        classes = [CLASSES.index(COLOURS[photo][p]) for p in PLACES] + [CLASSES.index('plastic')]
        photos.append((segment(img, colours), classes, camera, scale))

    def score(delta):
        moved = changed(parts, plastic, mesh['ball'], delta)
        out = []
        for truth, classes, camera, scale in photos:
            label, _ = render(moved, classes, camera, scale)
            out.append((dice(truth == 1, label == 1) + dice(truth > 0, label > 0)) / 2)
        return float(np.mean(out))

    best, at, step = None, {k: 0.0 for k in STEPS}, dict(STEPS)
    if os.path.exists(SAVE):
        with open(SAVE) as f:
            saved = json.load(f)
        at, step = saved['delta'], saved['step']
    best = score(at)
    print(f'start {best:.4f} {at}', flush=True)
    for _ in range(12):
        improved = False
        for key in STEPS:
            for sign in (1, -1):
                trial = dict(at, **{key: at[key] + sign * step[key]})
                # A ball any larger would be run into.
                if key == 'ball' and mesh['ball'] + trial['ball'] > 0.1532:
                    continue
                s = score(trial)
                if s > best + 2e-4:
                    best, at, improved = s, trial, True
                    print(f'{best:.4f} {key} {at[key]:+.3f}', flush=True)
                    break
            with open(SAVE, 'w') as f:
                json.dump({'score': best, 'delta': at, 'step': step}, f)
        if not improved:
            step = {k: v / 2 for k, v in step.items()}
            print(f'halved steps, best {best:.4f}', flush=True)
            if step['outside'] < 0.004:
                break
    print('best', best, {k: round(v, 4) for k, v in at.items()})


if __name__ == '__main__':
    main()
