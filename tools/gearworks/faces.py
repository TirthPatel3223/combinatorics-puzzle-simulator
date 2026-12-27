"""Rectified faces of the photos and frames, as masks of the stickers.

Face coordinates: x to the right, y up, the cube's face is [-1, 1]². `quad` holds the corners of the face in the picture, in the
order top left, top right, bottom right, bottom left of the upright face. `refine` moves them so that the stickers fall on their own
images under the symmetries of the face; the area of the quad stays, since that comes from the outer edges of the cube.
"""
import os, json, cv2, numpy as np
from scipy.optimize import minimize

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
A = os.path.join(ROOT, 'dev-assets', 'gears9')
SPAN, N = 1.12, 672                       # rectified pictures cover [-SPAN, SPAN]², N pixels wide

def white(h, s, v): return (v > 150) & (s < 70)
def hue(a, b, smin=110, vmin=90): return lambda h, s, v: (((h >= a) & (h <= b)) if a <= b else ((h >= a) | (h <= b))) & (s >= smin) & (v >= vmin)

FACES = {
 'twocube': [
  dict(id='shop', file='photos/qiyi-2x2-gear-cube-1.jpg', quad=[(449, 152), (708, 164), (708, 491), (453, 452)], col=white),
  dict(id='shopside', file='photos/qiyi-2x2-gear-cube-1.jpg', quad=[(708, 164), (865, 145), (864, 441), (708, 491)], col=hue(5, 20)),
 ],
 'speed': [
  dict(id='render', file='photos/qiyi-speed-gear-cube-3x3-tiled-1.png', quad=[(439, 209), (647, 249), (647, 473), (439, 430)], col=white),
  dict(id='video41', file='frames/s36.jpg', quad=[(568, 80), (689, 187), (578, 303), (459, 190)], col=white),
 ],
 'extreme': [
  dict(id='video224', file='frames/s34.jpg', quad=[(545, 476), (802, 469), (817, 717), (552, 722)], col=hue(5, 22)),
 ],
 'geary': [
  dict(id='video131', file='frames/s35.jpg', quad=[(53, 47), (275, 45), (280, 274), (57, 276)], col=white, hide=[[(55, 215), (120, 222), (160, 245), (160, 290), (40, 290)]]),
  dict(id='video8', file='frames/s35.jpg', quad=[(993, 438), (1214, 438), (1212, 656), (996, 658)], col=white, hide=[[(1050, 660), (1060, 625), (1115, 628), (1115, 670)], [(1140, 660), (1140, 625), (1158, 600), (1180, 595), (1230, 620), (1230, 670)]]),
 ],
 'orbit': [
  dict(id='shop', file='photos/sam-gear-orbit-cube-1.jpg', quad=[(387, 165), (726, 196), (706, 557), (381, 507)], col=white),
  dict(id='video116', file='frames/s38.jpg', quad=[(84, 66), (292, 52), (304, 239), (97, 250)], stiff=1, col=hue(100, 125, 120, 70), hide=[[(70, 40), (138, 40), (136, 97), (112, 118), (70, 150)], [(222, 40), (320, 40), (320, 190), (285, 160), (262, 108), (232, 98)]]),
 ],
 'city': [
  dict(id='shop4', file='photos/sam-gear-orbit-city-cube-1-2-turn-4.jpg', quad=[(10, 100), (198, 144), (198, 332), (32, 271)], col=white),
  dict(id='shop5left', file='photos/sam-gear-orbit-city-cube-1-2-turn-5.jpg', quad=[(63.3, 81), (213.3, 151.9), (214.1, 336.1), (81.5, 249.6)], col=hue(55, 85)),
  dict(id='shop5', file='photos/sam-gear-orbit-city-cube-1-2-turn-5.jpg', quad=[(213.3, 151.9), (357.5, 77.7), (341.3, 246.2), (214.1, 336.1)], col=white),
  dict(id='shop4side', file='photos/sam-gear-orbit-city-cube-1-2-turn-4.jpg', quad=[(198, 144), (295, 66), (286, 242), (198, 332)], col=lambda h, s, v: (v > 120) & (s > 40), stiff=.3),
 ],
 'crazy': [
  dict(id='video45', file='frames/s14.jpg', quad=[(324, 647), (102.5, 657.6), (100, 463), (291, 458)], col=hue(172, 8, 90, 110)),
  dict(id='video35', file='frames/s14.jpg', quad=[(139, 276), (128, 92), (310, 92), (341, 265)], col=hue(38, 60, 110, 110)),
  dict(id='shop', file='photos/qiyi-crazy-gear-cube-1.jpg', quad=[(658, 280), (644, 518), (461, 453), (469, 234)], col=white),
 ],
 'timur': [
  dict(id='video36', file='frames/s4.jpg', quad=[(208.5, 30.4), (603.8, 95.6), (552.6, 481), (165, 438.7)], col=lambda h, s, v: v > 165),
  dict(id='video30', file='frames/s4.jpg', quad=[(832, 119), (1145, 77.3), (1187.7, 390), (869.7, 428.3)], col=hue(20, 35, 110, 120), hide=[[(1130, 350), (1155, 345), (1240, 360), (1240, 440), (1130, 440)]]),
 ],
}

def grid():
    a = (np.arange(N) + .5) / N * 2 * SPAN - SPAN
    return np.meshgrid(a, -a)

def warp(im, quad, flags=cv2.INTER_AREA):
    q = np.float32(quad)
    k = N / (2 * SPAN)
    d = np.float32([(-1, 1), (1, 1), (1, -1), (-1, -1)])
    d = np.float32([((x + SPAN) * k, (SPAN - y) * k) for x, y in d])
    return cv2.warpPerspective(im, cv2.getPerspectiveTransform(q, d), (N, N), flags=cv2.INTER_CUBIC)

def soft(f, im):
    """How much each pixel belongs to a sticker, 0 to 1, in the picture's own pixels (enlarged fourfold)."""
    h, s, v = [c.astype(int) for c in cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))]
    return f['col'](h, s, v).astype(np.float32)

SYM = {
 'D4': [lambda m: m, lambda m: np.rot90(m, 1), lambda m: np.rot90(m, 2), lambda m: np.rot90(m, 3), lambda m: m[:, ::-1], lambda m: m[::-1], lambda m: m.T, lambda m: m[::-1, ::-1].T],
 'D2': [lambda m: m, lambda m: np.rot90(m, 2), lambda m: m.T, lambda m: m[::-1, ::-1].T],   # the two diagonals
 '1': [lambda m: m],
}

def load(f, sym='D4', refine=True, k=4):
    im = cv2.imread(os.path.join(A, f['file']))
    q = np.float64(f['quad']); x0, y0 = np.floor(q.min(0) - 12).astype(int); x1, y1 = np.ceil(q.max(0) + 12).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0)
    c = cv2.resize(im[y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    show = np.full(c.shape[:2], 1, np.float32)
    for p in f.get('hide', []): cv2.fillPoly(show, [np.int32((np.float64(p) - (x0, y0) + .5) * k)], 0)
    q = (q - (x0, y0) + .5) * k
    m = soft(f, c)
    area = lambda p: abs(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])) / 2
    a0, mid = area(q), q.mean(0)
    def at(d):
        p = q + d.reshape(4, 2) * k
        return p.mean(0) + (p - p.mean(0)) * np.sqrt(a0 / area(p))
    def cost(d):
        p = at(d)
        w = cv2.GaussianBlur(warp(m, p), (0, 0), 3); s = warp(show, p)
        g = [(o(w), o(s)) for o in SYM[sym]]
        W = sum(b for _, b in g) + 1e-6; M = sum(a * b for a, b in g) / W
        return float((((w - M) ** 2) * s).mean()) * 1000 + f.get('stiff', 1e-2) * float((d ** 2).sum())
    d = np.zeros(8)
    if refine and sym != '1':
        r = minimize(cost, d, method='Powell', options=dict(maxiter=6, xtol=.02, ftol=1e-4)); d = r.x
        f['fit'] = (cost(np.zeros(8)), r.fun, np.abs(d).max())
    p = at(d)
    f['at'] = [tuple(np.round(v / k - .5 + (x0, y0), 2)) for v in p]
    return warp(c, p), np.clip(warp(m, p), 0, 1), np.clip(warp(show, p), 0, 1)

if __name__ == '__main__':
    import sys
    os.makedirs(os.path.join(ROOT, 'fit-out', 'gearworks'), exist_ok=True)
    for name in sys.argv[1:]:
        key, sym = name.split(':')
        rows = []
        for f in FACES[key]:
            c, m, s = load(f, sym)
            g = [(o(m), o(s)) for o in SYM[sym]]
            W = sum(b for _, b in g) + 1e-6; M = sum(a * b for a, b in g) / W
            print(key, f['id'], [round(float(v), 3) for v in f.get('fit', ())], f['at'])
            g3 = lambda a: cv2.cvtColor((np.clip(a, 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
            rows.append(np.hstack([c, g3(m), g3(M)]))
        cv2.imwrite(os.path.join(ROOT, 'fit-out', 'gearworks', f'faces-{key}.png'), cv2.resize(np.vstack(rows), None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
