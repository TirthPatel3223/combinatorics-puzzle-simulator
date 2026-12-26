"""Overlays under each other: python stack.py out.png <n>..."""
import sys, cv2, numpy as np
ims = [cv2.imread(f'fit-out/bandaged/layover/{int(n):02d}.png') for n in sys.argv[2:]]; W = 1500
ims = [cv2.resize(i, (W, round(i.shape[0] * W / i.shape[1]))) for i in ims]; cv2.imwrite(sys.argv[1], np.vstack(ims))
