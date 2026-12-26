import cv2, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from photos import OUT
a = [cv2.resize(cv2.imread(f'{OUT}/fit_{n}.png'), (900, 960)) for n in sys.argv[1:]]
cv2.imwrite(f'{OUT}/two.png', np.hstack(a))
