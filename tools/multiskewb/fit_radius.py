"""Fit the inner ball radius to the grid seen through the window of the face-on frame."""
import sys, os
import numpy as np, cv2

d = sys.argv[1]
im = cv2.imread(os.path.join(d, "face185.jpg"))[:, :836]
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
corners = np.float32([[371, 2], [794, 373], [429, 779], [18, 426]])  # fit_face.py
H = cv2.getPerspectiveTransform(np.float32([(1, 1), (1, -1), (-1, -1), (-1, 1)]), corners)
Hi = np.linalg.inv(H)
Y, X = np.mgrid[0:g.shape[0], 0:g.shape[1]]
pts = np.stack([X.ravel(), Y.ravel()], 1).astype(np.float64)[None]
xy = cv2.perspectiveTransform(pts, Hi)[0]
x, y = xy[:, 0].reshape(g.shape), xy[:, 1].reshape(g.shape)
a, b = x + y, x - y
roi = (np.abs(a) < 0.40) & (np.abs(b) < 0.40)
dark = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 41, 8) > 0
cv2.imwrite(os.path.join(d, "window_dark.png"), (dark & roi).astype(np.uint8) * 255)

THETA = np.radians(48.24)
S3 = np.sqrt(3.0)


def grooves(R, ox, oy, m, x=x, y=y):
    px, py = (x - ox) / R, (y - oy) / R
    z = np.sqrt(np.clip(1 - px * px - py * py, 0, None))
    out = np.zeros(px.shape, bool)
    for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        al = np.arccos(np.clip((sx * px + sy * py + z) / S3, -1, 1))
        out |= np.abs(al - THETA) < m
    return out


best = None
xr, yr, dm = x[roi], y[roi], dark[roi]
dc = dm - dm.mean()
for R in np.arange(0.40, 1.01, 0.01):
    for ox in np.arange(-0.04, 0.041, 0.01):
        for oy in np.arange(-0.04, 0.041, 0.01):
            for m in (np.radians(2.5), np.radians(3.5)):
                gm = grooves(R, ox, oy, m, xr, yr)
                # correlation of the two binary masks
                gc = gm - gm.mean()
                score = float((gc * dc).sum() / np.sqrt((gc * gc).sum() * (dc * dc).sum() + 1e-9))
                if best is None or score > best[0]:
                    best = (score, R, ox, oy, np.degrees(m))
print("score=%.3f R=%.2f offset=(%.2f,%.2f) margin=%.1f" % best)
over = im.copy()
gm = grooves(best[1], best[2], best[3], np.radians(best[4])) & roi
over[gm] = (over[gm] * 0.4 + np.array([0, 0, 255]) * 0.6).astype(np.uint8)
cv2.imwrite(os.path.join(d, "window_fit.png"), cv2.resize(over[250:560, 250:560], None, fx=2.5, fy=2.5))
