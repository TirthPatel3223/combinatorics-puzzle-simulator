"""Split darkness per photo, so disagreeing photos show up instead of averaging out.

Rows: candidate (cell, axis). Columns: views that see at least 0.1 of it.
Run from the repo root (after refine.py): python -I tools/duoaxis/per_view.py
"""
import json
import os
import sys

import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import PALE_GROOVES, VIEWS  # noqa: E402
from rectify import PHOTOS, rectify  # noqa: E402
from refine import SIZE, dark_map  # noqa: E402
from splits import candidate, cells  # noqa: E402


def main():
    quads = json.load(open("fit-out/duoaxis/corners.json"))
    maps = {}
    for face, tag, name, _ in VIEWS:
        if face + tag in quads:
            img = cv2.imread(os.path.join(PHOTOS, name))
            maps[(face, tag)] = cv2.GaussianBlur(dark_map(rectify(img, quads[face + tag], SIZE), face + tag in PALE_GROOVES), (0, 0), 2.5)
    for cell in cells():
        for j in range(3):
            if not cell[j] or sum(map(abs, cell)) == 1:
                continue
            cols = []
            for (face, tag), m in maps.items():
                s, length = candidate({face: m}, cell, j, 2 / 3, faces=(face,))
                if length >= 0.1:
                    cols.append("%s%s %.2f(%.2f)" % (face, tag, s, length))
            print("%-12s m%d | %s" % (cell, j + 1, "  ".join(cols)))


if __name__ == "__main__":
    main()
