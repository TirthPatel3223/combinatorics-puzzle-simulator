"""python tools/dodeca/stack.py out.png w key ...: layover sheets under each other, w pixels wide."""
import sys, cv2, numpy as np
o, w, *ks = sys.argv[1:]; w = int(w); r = [cv2.imread(k if k.endswith('.png') else f'fit-out/dodeca/layover/{k}.png') for k in ks]; r = [cv2.resize(i, (w, i.shape[0] * w // i.shape[1]), interpolation=cv2.INTER_AREA) for i in r]; cv2.imwrite(o, np.vstack(r))
