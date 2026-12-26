"""Fit the parametric gears (shape.py) to the consensus sticker mask, then score every photo."""
import json, sys, numpy as np, cv2
from scipy.optimize import minimize
from pose import OUT
import consensus as C, shape
ref = np.load(f'{OUT}/consensus.npy')
def loss(x, k=.5):
    try: im = shape.raster(shape.stickers(shape.unpack(x)), k=k).astype(float) / 255
    except Exception: return 1
    return np.mean((cv2.GaussianBlur(im, (0, 0), 2.5) - REF[k]) ** 2) * 100
REF = {k: cv2.GaussianBlur(cv2.resize(np.clip(ref / 2 + .5, 0, 1), None, fx=k, fy=k, interpolation=cv2.INTER_AREA), (0, 0), 2.5) for k in (.5,)}
if __name__ == '__main__':
    x = np.array(shape.X0); print('start', loss(x))
    for i in range(4):
        r = minimize(loss, x, method='Nelder-Mead', options=dict(maxfev=500, initial_simplex=np.vstack([x] + [x * (1 + (.06 if i < 2 else .02) * (np.arange(12) == j)) for j in range(12)]), xatol=1e-5, fatol=1e-7)); x = r.x
        print(i, r.fun.round(4), np.round(x, 4).tolist(), flush=True)
    json.dump(list(x), open(f'{OUT}/shape.json', 'w'))
    im = shape.raster(shape.stickers(shape.unpack(x))) > 127
    print('dice vs consensus', C.dice(im, ref > 0))
    o = np.dstack([(ref > 0) * 200, im * 200, im * 0]).astype(np.uint8); cv2.imwrite(f'{OUT}/shape.png', o)
