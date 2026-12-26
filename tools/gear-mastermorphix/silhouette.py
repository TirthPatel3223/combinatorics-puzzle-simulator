"""Outer contours of the puzzle in the photos with a plain background, limited to the angles where they are clean."""
import os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from photos import OUT, load
# image angle ranges (deg, counter-clockwise from +x, about the image centre given) without shadows or turned gears
KEEP = dict(
    storer=((470, 500), [(-5, 112), (205, 226)]),
    mixed=((470, 500), [(-5, 18), (212, 228)]),
    oskar=((600, 480), [(-25, 66), (114, 200)]),
    cubicle2=((490, 420), [(-28, -8), (188, 212)]),
)
BG = dict(storer=(150, 60), mixed=(150, 60), oskar=(165, 60), cubicle2=(95, 80))


def contour(n, step=4):
    im = load(n); c, keep = KEEP[n]; v, s = BG[n]
    hsv = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 1.2), cv2.COLOR_BGR2HSV).astype(int)
    m = ((hsv[..., 2] < v) | (hsv[..., 1] > s)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    H, W = m.shape; out = []
    for lo, hi in keep:
        for a in np.radians(np.arange(lo, hi, .75)):
            r = np.arange(20, 900); x = (c[0] + r * np.cos(a)).astype(int); y = (c[1] - r * np.sin(a)).astype(int)
            ok = (x >= 0) & (y >= 0) & (x < W) & (y < H); x, y, r = x[ok], y[ok], r[ok]
            q = np.nonzero(m[y, x])[0]
            if len(q) and q[-1] < len(x) - 4: out.append((c[0] + r[q[-1]] * np.cos(a), c[1] - r[q[-1]] * np.sin(a)))
    return np.array(out)


if __name__ == '__main__':
    t = []
    for n in KEEP:
        im = load(n)
        for p in contour(n): cv2.circle(im, tuple(np.round(p).astype(int)), 3, (255, 0, 255), -1)
        t.append(cv2.resize(im, (700, 740)))
    cv2.imwrite(f'{OUT}/sil.png', np.vstack([np.hstack(t[:2]), np.hstack(t[2:])]))
