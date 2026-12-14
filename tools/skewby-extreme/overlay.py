"""python overlay.py out.png [families...] ; families: edge, x, skewb, pl  (uses fit_theta.npy)"""
import sys, numpy as np, cv2
sys.path.insert(0, 'tools/skewby-extreme')
from fitlib import *
fit = np.load('fit-out/skewby-extreme/fit_theta.npy'); th = fit[0]
c0 = np.float64([(268, 22), (1003, 160), (890, 1018), (8, 738)])
Hup = homography(c0 + fit[1:].reshape(4, 2), 1050)
img = cv2.imread('dev-assets/skewby-extreme/photos/mus02_big.png')
S = 1000
Hpix = np.array([[S / 2, 0, S / 2], [0, -S / 2, S / 2], [0, 0, 1]])   # unit -> output px
rect = cv2.warpPerspective(img, Hpix @ np.linalg.inv(Hup), (S, S))
fam = sys.argv[2:] or ['edge', 'pl']
c = np.cos(np.radians(th)); canvas = rect.copy()
def plot(pts, col):
    for p in pts:
        x, y = p[0] * S / 2 + S / 2, S / 2 - p[1] * S / 2
        cv2.circle(canvas, (int(x), int(y)), 1, col, -1)
if 'edge' in fam:
    for a in EDGE_AXES: plot(curve_points(a, c), (0, 0, 255))
if 'x' in fam:
    for a in X_AXES: plot(curve_points(a, c), (255, 0, 0))
if 'skewb' in fam:
    for a in SKEWB: plot(curve_points(a, 0), (0, 170, 0))
if 'pl' in fam:
    for a in [(1, 0, 0), (0, 1, 0)]: plot(curve_points(np.array(a, float), 0), (255, 0, 255))
cv2.imwrite(sys.argv[1], np.hstack([rect, canvas]) if 'sbs' in fam else canvas)
print('theta', th)
