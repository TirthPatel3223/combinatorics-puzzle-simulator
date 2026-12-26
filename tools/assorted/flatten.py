"""Faces of a cube flattened from photos: python flatten.py out.png file[@x0,y0,x1,y1]...  (finds the camera from the outline)"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, cv2
from pose import load, auto, flat
from concurrent.futures import ProcessPoolExecutor
def one(a):
    f, _, b = a.partition('@'); im = load(f, [float(x) for x in b.split(',')] if b else None); cam, e, D = auto(im)
    if cam is None: return a, 99, np.full((520, 1560, 3), 200, np.uint8), None
    return a, e, np.hstack([flat(im, cam, k, 520) for k in ('y', 'z', 'x')]), cam.tolist()
if __name__ == '__main__':
    with ProcessPoolExecutor(6) as ex: R = list(ex.map(one, sys.argv[2:]))
    for a, e, _, c in R: print(a, round(e, 2))
    for a, e, r, _ in R: cv2.putText(r, a.split('/')[-1][-30:] + f' {e:.1f}', (5, 20), 0, .6, (0, 0, 255), 2)
    cv2.imwrite(sys.argv[1], np.vstack([r for _, _, r, _ in R]))
    json.dump({a: c for a, _, _, c in R}, open(sys.argv[1][:-4] + '.json', 'w'))
