"""How thick are the layers? Fits the photo again and again with the model stretched along Y. python height.py name lo hi steps"""
import sys, os, numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
from concurrent.futures import ProcessPoolExecutor
from layover import *


def one(a):
    name, k = a; job = next(j for j in JOBS if j['name'] == name); cv2.setNumThreads(1)
    x0, y0, x1, y1 = job['roi']; im = imread(SRC + job['photo'])[y0:y1, x0:x1]
    im = cv2.resize(im, None, fx=420 / im.shape[1], fy=420 / im.shape[1], interpolation=cv2.INTER_AREA if im.shape[1] > 420 else cv2.INTER_CUBIC)
    mask = segment(im, job)
    t = load(name + '-fit').copy(); t[:, [1, 4, 7]] *= k
    cam = fit(t, im, mask, job); return name, k, dice(render(t, cam, (im.shape[1], im.shape[0]), False)[1] > 0, mask), cam[5]


if __name__ == '__main__':
    names = sys.argv[1].split(','); ks = np.linspace(float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]))
    with ProcessPoolExecutor(8) as ex: R = list(ex.map(one, [(n, k) for n in names for k in ks]))
    for n in names: print(n, ' '.join(f'{k:.3f}:{d:.3f}({z:.0f})' for m, k, d, z in R if m == n))
