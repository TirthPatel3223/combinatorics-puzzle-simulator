"""Photo sticker masks for the layover. Shared by fit.py and layover.py."""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
# dev-assets is ignored by git and lives in the main checkout, not in worktrees
PHOTOS = next(p for p in (ROOT / "dev-assets" / "dayan-7x7-skewb" / "photos",
                          *(a / "dev-assets" / "dayan-7x7-skewb" / "photos" for a in ROOT.parents))
              if p.exists())
OUT = ROOT / "fit-out" / "dayan-7x7-skewb"

# photo -> (file, how the stickers show against the plastic)
PHOTO_FILES = {"museum-black": "mus01.jpg", "museum-clear": "mus03.jpg", "cubicle-stickerless": "shop1.jpg"}
UP = 3  # the 350 px museum photo is enlarged this much before everything else


def load(name):
    img = cv2.imread(str(PHOTOS / PHOTO_FILES[name]))
    if name.startswith("museum"):
        img = cv2.resize(img, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    return img


def silhouette(img):
    """The puzzle against the plain white backdrop (the shop photo has a watermark on it)."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    notwhite = ((hsv[..., 1] > 40) | (hsv[..., 2] < 215)).astype(np.uint8)
    notwhite = cv2.morphologyEx(notwhite, cv2.MORPH_CLOSE, np.ones((9, 9)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(notwhite)
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    filled = (lab == big).astype(np.uint8)
    cnt = cv2.findContours(filled, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]
    out = np.zeros_like(filled)
    cv2.fillPoly(out, cnt, 1)
    return out.astype(bool)


def groove_map(img):
    """Thin dark lines (the gaps between pieces) of a pale puzzle."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    return bh > 14


def ignore_region(name, img):
    """Pixels to leave out of every comparison (the shop's watermark band)."""
    r = np.zeros(img.shape[:2], bool)
    if name == "cubicle-stickerless":
        r[270:330, :] = True
    return r


def sticker_mask(name, img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    if name == "museum-black":
        # black plastic is dark; every sticker, the grey-white one included, is brighter
        m = (hsv[..., 2] > 95) & silhouette(img)
    elif name == "museum-clear":
        # clear plastic with blue-grey gaps: a sticker is saturated green or red, or bright and unsaturated
        H, S, V = (hsv[..., i].astype(int) for i in range(3))
        green = (H > 65) & (H < 100) & (S > 130)
        red = ((H > 150) | (H < 8)) & (S > 110) & (V > 90)
        white = (V > 180) & (S < 45)
        m = (green | red | white) & silhouette(img)
    else:
        # stickerless: a piece is whatever lies between the gaps
        m = silhouette(img) & ~cv2.dilate(groove_map(img).astype(np.uint8), np.ones((3, 3))).astype(bool)
    m &= ~ignore_region(name, img)
    return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))).astype(bool)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in PHOTO_FILES:
        img = load(name)
        m = sticker_mask(name, img)
        s = silhouette(img)
        vis = img.copy()
        vis[m] = (0.5 * vis[m] + 0.5 * np.array([255, 0, 255])).astype(np.uint8)
        cv2.imwrite(str(OUT / f"mask-{name}.png"), np.hstack([img, vis]))
        print(name, img.shape, m.sum(), s.sum())
