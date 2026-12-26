"""
Fits a smooth parametric sun star to the rectified photo consensus by optimisation: a centre disc plus eight
identical club rays (a tapered neck ending in a round head), the union rounded by a closing so every concave
corner has a fillet. Maximises the Dice overlap with the consensus mask symmetrised over the square's
symmetries and the 45 degree rotation. Writes fit-out/timur-gear-skewb/star_fit.json (params + outline).

  python tools/timur-gear-skewb/fit_star.py 1.0
"""
import json, sys
import numpy as np, cv2
from scipy import ndimage as ndi
from scipy.optimize import minimize
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

O = 'fit-out/timur-gear-skewb/'
H = sys.argv[1] if len(sys.argv) > 1 else '1.0'
N, EXT = 500, 1.25
m = np.load(O + f'face_h{H}.npy').astype(np.float32)
m = ndi.gaussian_filter(m, 1.0)
rot = lambda a, k: ndi.rotate(a, 45 * k, reshape=False, order=1)
sym = sum(rot(x, k) for x in (m, m[::-1], m[:, ::-1], m.T) for k in (0, 1)) / 8
tgt = sym > 0.5
lab, _ = ndi.label(tgt)
tgt = lab == lab[N // 2, N // 2]
tgt = ndi.binary_fill_holes(tgt)
px = lambda x: (x + EXT) / (2 * EXT) * (N - 1)


def shape(p):
    r0, wb, wn, rn, rc, rh, fil = p
    parts = [Point(0, 0).buffer(r0, 64)]
    for k in range(8):
        a = k * np.pi / 4
        c, s = np.cos(a), np.sin(a)
        R = lambda x, y: (x * c - y * s, x * s + y * c)
        quad = Polygon([R(0, -wb), R(rn, -wn), R(rn, wn), R(0, wb)])
        parts.append(quad)
        parts.append(Point(*R(rc, 0)).buffer(rh, 48))
        # neck to head
        parts.append(Polygon([R(rn, -wn), R(rc, -wn), R(rc, wn), R(rn, wn)]))
    u = unary_union(parts)
    return u.buffer(fil, 32).buffer(-2 * fil, 32).buffer(fil, 32)


def raster(poly):
    img = np.zeros((N, N), np.uint8)
    for g in (poly.geoms if hasattr(poly, 'geoms') else [poly]):
        pts = np.array([[px(x), px(y)] for x, y in g.exterior.coords], np.int32)
        cv2.fillPoly(img, [pts], 1)
    return img.astype(bool)


def dice(p):
    r0, wb, wn, rn, rc, rh, fil = p
    if min(r0, wb, wn, rn, rc, rh) < 0.02 or rn > rc or fil < 0.0 or fil > 0.1 or rc + rh > 0.8:
        return 1.0
    a = raster(shape(p))
    return 1 - 2 * (a & tgt).sum() / (a.sum() + tgt.sum())


best = None
for x0 in ([0.32, 0.2, 0.08, 0.5, 0.62, 0.11, 0.02], [0.3, 0.15, 0.06, 0.45, 0.6, 0.13, 0.03], [0.35, 0.22, 0.1, 0.4, 0.58, 0.14, 0.02]):
    r = minimize(dice, x0, method='Nelder-Mead', options={'xatol': 1e-4, 'fatol': 1e-6, 'maxiter': 700})
    print(np.round(r.x, 4), 'Dice', round(1 - r.fun, 4))
    if best is None or r.fun < best.fun:
        best = r
poly = shape(best.x)
pts = np.array(poly.exterior.coords)[:-1]
# keep ~ 400 evenly spaced points, counter-clockwise
a = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
if a < 0:
    pts = pts[::-1]
json.dump({'params': best.x.tolist(), 'dice': 1 - best.fun, 'outline': pts.tolist()}, open(O + 'star_fit.json', 'w'))
print('best', np.round(best.x, 4), 'Dice vs consensus', round(1 - best.fun, 4), 'points', len(pts), 'area', round(poly.area, 3))
