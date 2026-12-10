"""Refine each view's face corners against the 3x3 cut lines (a = 1/3), then overlay them.

Writes fit-out/duoaxis/corners.json, overlay.png (3x3 cuts in magenta on every view)
and mean_<face>.png (average of the refined rectified views of a face).

Run from the repo root: python -I tools/duoaxis/refine.py
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import PALE_GROOVES, VIEWS  # noqa: E402
from model import clip_to_square, face_line, frame  # noqa: E402
from rectify import N, PHOTOS, rectify  # noqa: E402
from search import groove_map, sample  # noqa: E402

M = frame((1, 1, -1))
A = 1 / 3
OUT = "fit-out/duoaxis"
SIZE = 720
GOOD = 0.88  # groove score below which a view is treated as misregistered


def segments(face):
    out = []
    for i in range(3):
        for s in (-1, 1):
            ab, c = face_line(face, M[i], s * A)
            seg = clip_to_square(ab, c)
            if seg is not None:
                out.append(seg)
    return out


def dark_map(img, pale=False):
    """1 on grooves. pale: white-bodied cube, whose grooves are colourless, not dark."""
    if pale:
        sat = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[:, :, 1].astype(np.float32)
        return np.clip((140.0 - sat) / 60.0, 0, 1)
    v = img.max(axis=2).astype(np.float32)
    return np.clip((110.0 - v) / 50.0, 0, 1)


def refine(img, corners, face, pale=False):
    """Optimise the eight corner coordinates, coarse blur first."""
    c0 = np.array(corners, np.float32)
    segs = segments(face)
    dm = dark_map(img, pale)
    blurred = {s: cv2.GaussianBlur(dm, (0, 0), s) for s in (4.0, 2.0, 0.9)}

    def loss(p, sigma):
        r = rectify(blurred[sigma], np.float32(c0 + p.reshape(4, 2)))
        vals = np.concatenate([sample(r, *s, k=160) for s in segs])
        return -vals.mean() + 2e-5 * float((p ** 2).sum())

    def descend(p, sigma, step):
        res = minimize(loss, p, args=(sigma,), method="Powell",
                       options={"maxiter": 40, "xtol": 0.05, "ftol": 1e-6, "direc": np.eye(8) * step})
        return res.x, res.fun

    # Rough picks can sit in a neighbouring groove's basin, so try jittered starts.
    rng = np.random.default_rng(1)
    starts = [np.zeros(8)] + [rng.uniform(-14, 14, 8) for _ in range(24)]
    best = sorted((descend(p, 4.0, 5.0) for p in starts), key=lambda r: r[1])[:3]
    done = []
    for p, _ in best:
        p, _ = descend(p, 2.0, 2.0)
        done.append(descend(p, 0.9, 1.0))
    x, f = min(done, key=lambda r: r[1])
    return (c0 + x.reshape(4, 2)).tolist(), float(-f), float(np.abs(x).max())


def main():
    out = {}
    tiles = {}
    means = {}
    for face, tag, name, corners in VIEWS:
        if (face, tag) == ("D", "E"):
            continue
        img = cv2.imread(os.path.join(PHOTOS, name))
        quad, sc, moved = refine(img, corners, face, face + tag in PALE_GROOVES)
        print(face, tag, "score %.3f moved %.1f px" % (sc, moved))
        r = rectify(img, quad, SIZE)
        # Only well-registered views enter the consensus.
        if sc >= GOOD:
            out[face + tag] = quad
            if face + tag not in PALE_GROOVES:
                means.setdefault(face, []).append(r.astype(np.float32))
        o = r.copy()
        for p0, p1 in segments(face):
            q = [(int((p[0] + 1) / 2 * (SIZE - 1)), int((1 - p[1]) / 2 * (SIZE - 1))) for p in (p0, p1)]
            cv2.line(o, q[0], q[1], (255, 0, 255), 2, cv2.LINE_AA)
        cv2.putText(o, face + " " + tag, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 0), 2)
        tiles.setdefault(face, []).append(cv2.resize(o, (N, N), interpolation=cv2.INTER_AREA))
    with open(os.path.join(OUT, "corners.json"), "w") as f:
        json.dump(out, f)
    cols = max(len(v) for v in tiles.values())
    sheet = np.full((6 * (N + 8), cols * (N + 8), 3), 128, np.uint8)
    for i, face in enumerate("UDFBRL"):
        for j, t in enumerate(tiles.get(face, [])):
            sheet[i * (N + 8): i * (N + 8) + N, j * (N + 8): j * (N + 8) + N] = t
        cv2.imwrite(os.path.join(OUT, "mean_%s.png" % face), np.mean(means[face], axis=0).astype(np.uint8))
    cv2.imwrite(os.path.join(OUT, "overlay.png"), sheet)


if __name__ == "__main__":
    main()
