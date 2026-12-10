import sys, cv2, numpy as np
# usage: rect.py src dst x0 y0 x1 y1 x2 y2 x3 y3   (TL TR BR BL of the face)
src, dst = sys.argv[1], sys.argv[2]
q = np.array(list(map(float, sys.argv[3:11])), np.float32).reshape(4, 2)
im = cv2.imread(src)
S, m = 800, 20
t = np.array([[m, m], [S - m, m], [S - m, S - m], [m, S - m]], np.float32)
H = cv2.getPerspectiveTransform(q, t)
cv2.imwrite(dst, cv2.warpPerspective(im, H, (S, S), flags=cv2.INTER_CUBIC))
