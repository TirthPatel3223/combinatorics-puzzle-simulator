"""Layover sheets side by side: side.py out.png scale id..."""
import sys, cv2, numpy as np
o, k, *ids = sys.argv[1:]; A = [cv2.imread(f'fit-out/{n}/layover.png') for n in ids]; h = max(a.shape[0] for a in A)
cv2.imwrite(o, cv2.resize(np.hstack([np.vstack([a, np.full((h - a.shape[0], a.shape[1], 3), 255, np.uint8)]) for a in A]), None, fx=float(k), fy=float(k), interpolation=cv2.INTER_AREA))
