"""Draws the letter portrait on the About page from a photo.

    python tools/landing/portrait.py <photo> [out-dir]

Writes portrait-light.webp and portrait-dark.webp (transparent background) to public/landing. The photo itself stays out
of the repository. The numbers in RING, CROP, FACE, SUBJECT and subject_mask belong to the photo it was made from (520 x 582).
Needs Pillow, numpy and opencv-python.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

RING = (262, 292, 276)  # centre and radius, just inside the white ring drawn on the photo
CROP = (265, 212, 188)  # the round portrait: head and shoulders
FACE = (205, 120, 145, 150)
SUBJECT = (24, 26, 476, 556)  # x, y, width, height around the person
COLUMNS = 136
CELL = (9, 11)  # pixels per letter in the output
FONT = "C:/Windows/Fonts/consolab.ttf"
LETTERS = "UDLRFBMESXYZ"  # the letters of cube notation

# Tone 0 (shadow) to 1 (highlight). On a light page the highlights fade into the page; on a dark one the shadows do.
RAMPS = {
    "light": [(0, "#0a1a52"), (0.3, "#1e40af"), (0.55, "#2f6fed"), (0.78, "#8bbcfb"), (1, "#d3e5fd")],
    "dark": [(0, "#142a66"), (0.3, "#1d4ed8"), (0.55, "#4c8df8"), (0.78, "#a6ceff"), (1, "#f0f6ff")],
}
# Behind the letters of the person. On black, the gaps between white letters would turn them grey.
BACKING = {"dark": "#17357f"}
BACKGROUND = {"light": "#d9e6fb", "dark": "#16233f"}  # the letters around the person


def subject_mask(bgr):
    """1 inside the person, 0 in the background, by GrabCut started from a box."""
    mask = np.full(bgr.shape[:2], cv2.GC_BGD, np.uint8)
    x, y, w, h = SUBJECT
    mask[y : y + h, x : x + w] = cv2.GC_PR_BGD
    cv2.ellipse(mask, (265, 150), (88, 118), 0, 0, 360, cv2.GC_PR_FGD, -1)
    cv2.fillPoly(mask, [np.array([[200, 250], [335, 285], [430, 345], [480, 581], [30, 581], [50, 340]])], cv2.GC_PR_FGD)
    cv2.ellipse(mask, (268, 155), (62, 90), 0, 0, 360, cv2.GC_FGD, -1)
    cv2.ellipse(mask, (186, 176), (13, 31), -8, 0, 360, cv2.GC_FGD, -1)  # the ear
    cv2.fillPoly(mask, [np.array([[205, 300], [330, 320], [400, 380], [430, 581], [80, 581], [90, 380]])], cv2.GC_FGD)
    cv2.grabCut(bgr, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    fg = (labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
    return cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)).astype(np.float32)


def tone_map(bgr, mask):
    """Brightness stretched over the face, with local contrast, so the features survive one letter per few pixels."""
    grey = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    x, y, w, h = FACE
    lo = np.percentile(grey[mask > 0], 4)
    hi = np.percentile(grey[y : y + h, x : x + w], 97)
    tone = np.clip((grey - lo) / (hi - lo), 0, 1.15)
    tone += 0.8 * (tone - cv2.GaussianBlur(tone, (0, 0), 6))
    return np.clip(tone, 0, 1)


def colour(ramp, t):
    stops = [(p, np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)], float)) for p, c in ramp]
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        if t <= p1:
            return tuple(int(round(v)) for v in c0 + (c1 - c0) * (t - p0) / (p1 - p0))
    return tuple(int(v) for v in stops[-1][1])


def main():
    photo = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parents[2] / "public" / "landing"
    bgr = cv2.cvtColor(np.array(Image.open(photo).convert("RGB")), cv2.COLOR_RGB2BGR)
    mask = subject_mask(bgr)
    tone = tone_map(bgr, mask)
    cx, cy, r = RING
    yy, xx = np.mgrid[: bgr.shape[0], : bgr.shape[1]]
    mask[(xx - cx) ** 2 + (yy - cy) ** 2 > r * r] = 0

    cx, cy, r = CROP
    cw, ch = CELL
    rows = round(COLUMNS * cw / ch)
    area = np.s_[cy - r : cy + r, cx - r : cx + r]
    cover = cv2.resize(mask[area], (COLUMNS, rows), interpolation=cv2.INTER_AREA)
    cells = cv2.resize(tone[area], (COLUMNS, rows), interpolation=cv2.INTER_AREA)
    v, u = np.mgrid[:rows, :COLUMNS]
    inside = ((u + 0.5) / COLUMNS * 2 - 1) ** 2 + ((v + 0.5) / rows * 2 - 1) ** 2 <= 1

    font = ImageFont.truetype(FONT, 15)
    letters = np.random.default_rng(3).choice(list(LETTERS), size=(rows, COLUMNS))
    for name, ramp in RAMPS.items():
        backdrop = colour([(0, BACKGROUND[name]), (1, BACKGROUND[name])], 0)
        im = Image.new("RGBA", (COLUMNS * cw, rows * ch), (0, 0, 0, 0))
        draw = ImageDraw.Draw(im)
        for j, i in zip(*np.nonzero(inside)):
            at = (i * cw + cw / 2, j * ch + ch / 2)
            fill = colour(ramp, round(float(cells[j, i]) * 24) / 24) if cover[j, i] > 0.5 else backdrop
            if name in BACKING and cover[j, i] > 0.5:
                shade = colour([(0, "#0f1b3a"), (1, BACKING[name])], float(cells[j, i]))
                draw.rectangle((i * cw, j * ch, (i + 1) * cw - 1, (j + 1) * ch - 1), fill=(*shade, 255))
            draw.text(at, letters[j, i], font=font, fill=(*fill, 255), anchor="mm")
        im.save(out / f"portrait-{name}.webp", lossless=True, method=6)  # lossy WebP tints thin white letters
        print(name, im.size, (out / f"portrait-{name}.webp").stat().st_size)


if __name__ == "__main__":
    main()
