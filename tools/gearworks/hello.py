"""HelloCube Gear Cube Extreme: the three faces of the shop photo, rectified, and the stickers averaged over what is alike."""
import cv2, numpy as np, os
from faces import *
O = (463, 57)
Q = dict(top=[(182, 150), (358, 193), (182, 241), (12, 189)], left=[(12, 189), (182, 241), (180, 487), (15, 417)], right=[(182, 241), (358, 193), (346, 424), (180, 487)])
TEST = dict(top=hue(18, 32, 60, 120), left=lambda h, s, v: ((h < 10) | (h > 170)) & (s > 120) & (v > 90), right=lambda h, s, v: (h > 112) & (h < 135) & (s > 85) & (v > 45))
im = cv2.imread(os.path.join(ROOT, 'dev-assets/gears9/photos/hellocube-3x3-gear-cube-extreme-1.jpg'))
out = []
def rect(k):
    s = np.float32(np.float64(Q[k]) + O); w = cv2.getPerspectiveTransform(s, np.float32([((x + SPAN) * N / 2 / SPAN, (SPAN - y) * N / 2 / SPAN) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]))
    c = cv2.warpPerspective(im, w, (N, N), flags=cv2.INTER_CUBIC); h, sa, v = cv2.split(cv2.cvtColor(c, cv2.COLOR_BGR2HSV)); m = TEST[k](h, sa, v).astype(np.uint8)
    return c, cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5))), cv2.MORPH_CLOSE, np.ones((7, 7)))
if __name__ == '__main__':
    for k in Q:
        c, m = rect(k); d = np.dstack([m * 255] * 3); both = (c * .6 + d * .4).astype(np.uint8)
        for t in np.arange(-1, 1.01, .1):
            p = int((t + SPAN) * N / 2 / SPAN)
            for i in (c, d): cv2.line(i, (p, 0), (p, N), (0, 200, 0) if abs(round(t * 10) % 5) == 0 else (90, 90, 90), 1); cv2.line(i, (0, p), (N, p), (0, 200, 0) if abs(round(t * 10) % 5) == 0 else (90, 90, 90), 1)
        out.append(np.vstack([c, d]))
    cv2.imwrite('../../fit-out/gearworks/hello.png', np.hstack(out))
