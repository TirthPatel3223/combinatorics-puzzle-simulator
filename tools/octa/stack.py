"""python tools/octa/stack.py <dir> <out.png> <photo> ...  -> several sheets in one picture"""
import sys, cv2, numpy as np
d, o, *ks = sys.argv[1:]; ims = []
for k in ks:
    a = cv2.imread(f'{d}/{k}.png'); s = 1050 / a.shape[1]; a = cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); cv2.putText(a, k, (4, 24), 0, .8, (0, 0, 255), 2); ims.append(a)
h = [ims[0::2], ims[1::2]]; cols = [np.vstack(c) for c in h if c]; H = max(c.shape[0] for c in cols); cv2.imwrite(o, np.hstack([np.vstack([c, np.full((H - c.shape[0], c.shape[1], 3), 128, np.uint8)]) for c in cols]))
