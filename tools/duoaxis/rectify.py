"""Rectify every face view to a square using the rough corners; write a contact sheet.

Run from the repo root: python -I tools/duoaxis/rectify.py
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import VIEWS  # noqa: E402

PHOTOS = "dev-assets/duoaxis/photos"
OUT = "fit-out/duoaxis"
N = 360


def rectify(img, corners, n=N):
    src = np.float32(corners)
    dst = np.float32([[0, 0], [n, 0], [n, n], [0, n]])
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst), (n, n), flags=cv2.INTER_CUBIC)


def main():
    rows = {}
    for face, tag, name, corners in VIEWS:
        img = cv2.imread(os.path.join(PHOTOS, name))
        r = rectify(img, corners)
        cv2.putText(r, face + " " + tag, (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 0, 255), 2)
        rows.setdefault(face, []).append(r)
    cols = max(len(v) for v in rows.values())
    sheet = np.full((6 * (N + 8), cols * (N + 8), 3), 128, np.uint8)
    for i, face in enumerate("UDFBRL"):
        for j, r in enumerate(rows.get(face, [])):
            sheet[i * (N + 8) : i * (N + 8) + N, j * (N + 8) : j * (N + 8) + N] = r
    cv2.imwrite(os.path.join(OUT, "rectified.png"), sheet)


if __name__ == "__main__":
    main()
