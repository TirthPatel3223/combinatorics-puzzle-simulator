"""Rectify (same args as rectify.py) then split the stickers by their dark gaps."""
import sys
import cv2
import numpy as np

S, O = 270.0, 300.0
canon = lambda p: (O + S * p[0], O - S * p[1])
photo, out = sys.argv[1], sys.argv[2]
pts = [tuple(map(float, a.split(','))) for a in sys.argv[3:7]]
thr = float(sys.argv[7]) if len(sys.argv) > 7 else 0.8
img = cv2.imread(photo)
T, L, R, C = pts
H = cv2.getPerspectiveTransform(np.float32([T, L, R, C]),
    np.float32([canon((0, 1)), canon((-0.8660254, -0.5)), canon((0.8660254, -0.5)), canon((0, 0))]))
rect = cv2.warpPerspective(img, H, (600, 600), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
hsv = cv2.cvtColor(rect, cv2.COLOR_BGR2HSV)
v = hsv[..., 2].astype(np.float32)
sat = hsv[..., 1]
colour = (sat > 90)
# local brightness reference = large median of sticker pixels; gaps are darker than thr * reference
ref = cv2.GaussianBlur(np.where(colour, v, 0).astype(np.float32), (0, 0), 25) / np.maximum(cv2.GaussianBlur(colour.astype(np.float32), (0, 0), 25), 1e-3)
mask = (colour & (v > thr * ref)).astype(np.uint8) * 255
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, stats, cent = cv2.connectedComponentsWithStats(mask)
vis = rect.copy()
rng = np.random.RandomState(3)
out_list = []
for i in range(1, n):
    a = stats[i, cv2.CC_STAT_AREA]
    if a < 250:
        continue
    col = rng.randint(60, 255, 3).tolist()
    vis[lab == i] = (0.45 * vis[lab == i] + 0.55 * np.array(col)).astype(np.uint8)
    c = cent[i]
    cv2.putText(vis, str(i), (int(c[0]) - 6, int(c[1]) + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1)
    out_list.append((i, a, (c[0] - O) / S, (O - c[1]) / S))
vis = cv2.resize(vis, (900, 900), interpolation=cv2.INTER_CUBIC)
cv2.imwrite(out, vis)
np.save(out.replace('.png', '_lab.npy'), lab)
for i, a, x, y in out_list:
    print(i, a, round(x, 3), round(y, 3))
