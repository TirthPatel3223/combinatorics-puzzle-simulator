"""python show.py out.jpg width name...: several layover sheets under each other."""
import cv2, numpy as np, sys
w = int(sys.argv[2]); a = [cv2.imread(f'fit-out/super-cuboids/{f}-layover.png') for f in sys.argv[3:]]
cv2.imwrite(sys.argv[1], np.vstack([cv2.resize(x, (w, int(x.shape[0] * w / x.shape[1])), interpolation=3) for x in a]))
