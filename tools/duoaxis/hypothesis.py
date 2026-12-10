"""Draw the full predicted line pattern (3x3 cuts at 1/3, splits at 2/3) over each face.

Run from the repo root: python -I tools/duoaxis/hypothesis.py
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import FACES, clip_to_square, face_line, world  # noqa: E402
from refine import A, SIZE  # noqa: E402
from splits import M, cells  # noqa: E402

B = 2 / 3
MIDDLE = {(0, -1, -1): 2, (0, -1, 1): 1, (0, 1, -1): 1, (0, 1, 1): 2}


def split_axis(cell):
    """The mechanism axis a cell is split across, or None."""
    if sum(map(abs, cell)) == 1:
        return 0 if cell[0] else None
    return 0 if cell[0] else MIDDLE[cell]


def runs(face, ab, c, keep_fn):
    seg = clip_to_square(ab, c)
    if seg is None:
        return []
    p0, p1 = seg
    uv = p0 + (p1 - p0) * np.linspace(0, 1, 2000)[:, None]
    keep = keep_fn(world(face, uv) @ M.T)
    idx = np.flatnonzero(keep)
    return [(uv[idx[0]], uv[idx[-1]])] if len(idx) > 4 else []


def lines(face):
    out = []
    for i in range(3):
        for s in (-1, 1):
            ab, c = face_line(face, M[i], s * A)
            seg = clip_to_square(ab, c)
            if seg is not None:
                out.append(("cut", seg))
    for cell in cells():
        j = split_axis(cell)
        if j is None:
            continue
        ab, c = face_line(face, M[j], cell[j] * B)

        def keep(q, cell=cell, j=j):
            k = np.ones(len(q), bool)
            for i in range(3):
                if i == j:
                    continue
                k &= (np.abs(q[:, i]) < A) if cell[i] == 0 else (q[:, i] * cell[i] > A)
            return k

        out += [("split", s) for s in runs(face, ab, c, keep)]
    return out


def main():
    tiles = []
    for face in "UDFBRL":
        img = cv2.imread("fit-out/duoaxis/mean_%s.png" % face)
        for kind, (p0, p1) in lines(face):
            q = [(int((p[0] + 1) / 2 * (SIZE - 1)), int((1 - p[1]) / 2 * (SIZE - 1))) for p in (p0, p1)]
            cv2.line(img, q[0], q[1], (255, 0, 255) if kind == "cut" else (0, 0, 0), 1, cv2.LINE_AA)
            if kind == "split":
                cv2.line(img, q[0], q[1], (0, 255, 255) if face != "D" else (255, 0, 0), 2, cv2.LINE_AA)
        cv2.putText(img, face, (14, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (255, 0, 255), 3)
        tiles.append(cv2.resize(img, (500, 500), interpolation=cv2.INTER_AREA))
    gap = np.full((500, 8, 3), 128, np.uint8)
    row = lambda r: np.hstack([r[0], gap, r[1], gap, r[2]])
    sheet = np.vstack([row(tiles[:3]), np.full((8, 1516, 3), 128, np.uint8), row(tiles[3:])])
    cv2.imwrite("fit-out/duoaxis/hypothesis.png", sheet)


if __name__ == "__main__":
    main()
