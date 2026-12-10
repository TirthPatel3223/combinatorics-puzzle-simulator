"""Rectify a face of a reference photo to a face-on rectangle (sizes in d units)."""
import sys
from pathlib import Path

import cv2
import numpy as np

from model import S_CARL

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "bubbloid" / "photos"
OUT = ROOT / "fit-out" / "bubbloid"

# Face corners (TL, TR, BR, BL) picked on a 3x enlargement of each photo.
# photo -> (corners TL, TR, BR, BL on the 3x image, face width and height in d units)
BIG = S_CARL + 1
FACES = {
    "museum-05": ([(290, 306), (1012, 190), (978, 868), (312, 1040)], BIG, BIG),
}


def rectify(name: str, ppu: float = 100, margin: float = 0.25):
    img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    big = cv2.resize(img, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    corners, fw, fh = FACES[name]
    W, H = fw * ppu, fh * ppu
    m = margin * ppu
    dst = np.float32([(m, m), (m + W, m), (m + W, m + H), (m, m + H)])
    M = cv2.getPerspectiveTransform(np.float32(corners), dst)
    return cv2.warpPerspective(big, M, (int(W + 2 * m), int(H + 2 * m)), flags=cv2.INTER_CUBIC)


if __name__ == "__main__":
    for n in sys.argv[1:] or FACES:
        cv2.imwrite(str(OUT / f"{n}-rect.png"), rectify(n))
