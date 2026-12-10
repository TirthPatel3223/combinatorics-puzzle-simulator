"""Which mechanism cells are split, along which axis, and at what offset b?

For every cell of the 3x3x3 arrangement and every axis j the cell is off-centre
along, the candidate split is the plane m_j . p = s_j * b inside that cell.
Its score is how black the photos are along it, over every face that shows it.

Run from the repo root (after refine.py): python -I tools/duoaxis/splits.py
"""
import itertools
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import PALE_GROOVES, VIEWS  # noqa: E402
from model import FACES, clip_to_square, face_line, frame, world  # noqa: E402
from rectify import PHOTOS, rectify  # noqa: E402
from refine import A, SIZE, dark_map  # noqa: E402

M = frame((1, 1, -1))


def face_maps():
    quads = json.load(open("fit-out/duoaxis/corners.json"))
    maps = {}
    for face, tag, name, _ in VIEWS:
        if face + tag in quads:
            img = cv2.imread(os.path.join(PHOTOS, name))
            warped = rectify(img, quads[face + tag], SIZE)
            maps.setdefault(face, []).append(dark_map(warped, face + tag in PALE_GROOVES))
    return {f: cv2.GaussianBlur(np.median(np.stack(v), axis=0), (0, 0), 2.0) for f, v in maps.items()}


def candidate(maps, cell, j, b, faces=tuple(FACES)):
    """(mean darkness, sampled length) of the split of `cell` across axis j."""
    vals, length = [], 0.0
    for face in faces:
        ab, c = face_line(face, M[j], cell[j] * b)
        seg = clip_to_square(ab, c)
        if seg is None:
            continue
        p0, p1 = seg
        n = 600
        uv = p0 + (p1 - p0) * np.linspace(0, 1, n)[:, None]
        q = world(face, uv) @ M.T  # mechanism coordinates
        keep = (np.abs(uv) < 0.92).all(axis=1)
        for i in range(3):
            if i == j:
                continue
            if cell[i] == 0:
                keep &= np.abs(q[:, i]) < A - 0.05
            else:
                keep &= q[:, i] * cell[i] > A + 0.05
        uv = uv[keep]
        if len(uv) == 0:
            continue
        x = ((uv[:, 0] + 1) / 2 * (SIZE - 1)).astype(int)
        y = ((1 - uv[:, 1]) / 2 * (SIZE - 1)).astype(int)
        vals.append(maps[face][y, x])
        length += np.linalg.norm(p1 - p0) * len(uv) / n
    if not vals:
        return 0.0, 0.0
    return float(np.concatenate(vals).mean()), float(length)


def cells():
    return [s for s in itertools.product((-1, 0, 1), repeat=3) if s != (0, 0, 0)]


def main():
    maps = face_maps()
    sweep = []
    for b in np.arange(0.45, 0.90, 0.01):
        total = 0.0
        for cell in cells():
            best = [candidate(maps, cell, j, b) for j in range(3) if cell[j]]
            s, length = max(best)
            if s > 0.5:
                total += (s - 0.5) * length
        sweep.append((total, b))
    sweep.sort(reverse=True)
    print("best b:", [(round(float(t), 2), round(float(b), 3)) for t, b in sweep[:6]])
    b = float(sweep[0][1])
    for cell in cells():
        res = []
        for j in range(3):
            if cell[j]:
                s, length = candidate(maps, cell, j, b)
                res.append("m%d: %.2f (len %.2f)" % (j + 1, s, length))
        kind = {1: "center", 2: "edge", 3: "corner"}[sum(map(abs, cell))]
        print("%-6s %-12s %s" % (kind, cell, "   ".join(res)))


if __name__ == "__main__":
    main()
