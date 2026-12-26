import os, sys, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from photos import OUT
def pad(i, h, w): o = np.full((h, w, 3), 255, np.uint8); o[:i.shape[0], :i.shape[1]] = i[:h, :w]; return o
I = {f: cv2.imread(f'{OUT}/cons_{f}.png') for f in ('gear', 'plate', 'tri', 'brk', 'tip')}
cv2.imwrite(f'{OUT}/cons_a.png', np.hstack([pad(I['gear'], 960, 720), pad(I['plate'], 960, 960)])); cv2.imwrite(f'{OUT}/cons_b.png', np.hstack([pad(I['tri'], 640, 460), pad(I['brk'], 640, 400), pad(I['tip'], 640, 720)]))
