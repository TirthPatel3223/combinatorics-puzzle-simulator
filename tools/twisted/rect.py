"""Lays the three visible sides of a box in a photo flat, with rulers, so that cuts can be read off as fractions of half its width.
  python tools/twisted/rect.py photo out  x,y x,y x,y x,y x,y x,y x,y  [hx,hy,hz]
The corners in the photo's pixels: top back, top left, top near, top right, bottom left, bottom near, bottom right ('-' = not seen).
Frame: the left visible side is the front (+z), the right one +x, the top +y; x and z of half sizes h."""
import sys, math, numpy as np, cv2
from PIL import Image, ImageOps, ImageDraw
from scipy.optimize import least_squares
C = np.array([[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]], float)
def project(x, P, size):
    R = cv2.Rodrigues(np.asarray(x[:3], float))[0]; Q = P @ R.T + [x[3], x[4], -math.exp(x[5])]
    f = math.exp(x[6]) * max(size); return np.stack([size[0] / 2 + f * Q[:, 0] / -Q[:, 2], size[1] / 2 - f * Q[:, 1] / -Q[:, 2]], 1)
def camera(q, size, h=(1, 1, 1), P=None):
    P = C * h if P is None else P; q = np.asarray(q, float); ok = ~np.isnan(q[:, 0]); best = None
    for az in (-25, -45, -65):
        for el in (20, 40, 65, -25):
            r = cv2.Rodrigues(cv2.Rodrigues(np.array([math.radians(el), 0, 0]))[0] @ cv2.Rodrigues(np.array([0, math.radians(az), 0]))[0])[0].ravel()
            for f in (.3, 1.2):
                s = least_squares(lambda x: np.r_[(project(x, P, size) - q)[ok].ravel(), .5 * max(0, x[6] - 2.5)], np.r_[r, 0, 0, math.log(4 * math.exp(f)), f], loss='soft_l1', f_scale=3, max_nfev=200)
                if best is None or s.cost < best.cost: best = s
    return best.x, np.hypot(*(project(best.x, P, size) - q).T)
def flat(im, x, h=(1, 1, 1), n=560, wide=1.0, depth=1.0):
    g = (np.arange(n) + .5) / n * 2 - 1; u, v = np.meshgrid(g * wide, -g * wide); o = np.full_like(u, depth); out = {}
    a = np.asarray(im); size = im.size
    for name, P in (('top', (u, o, -v)), ('front', (u, v, o)), ('right', (o, v, -u))):
        q = project(x, np.stack([p.ravel() for p in P], 1) * h, size).astype(np.float32).reshape(n, n, 2)
        out[name] = cv2.remap(a, q[..., 0] - .5, q[..., 1] - .5, cv2.INTER_LINEAR)
    return out
def ruled(a, name, wide=1.0):
    im = Image.fromarray(a); d = ImageDraw.Draw(im); n = a.shape[0]
    lab = {'top': ('x', '-z'), 'front': ('x', 'y'), 'right': ('-z', 'y')}[name]
    for t in np.arange(-1, 1.001, .1):
        p = (t / wide + 1) / 2 * n; c = (255, 0, 255) if abs(t) < .01 or abs(abs(t) - .5) < .01 else (255, 0, 0)
        d.line([(p, 0), (p, n)], fill=c); d.line([(0, n - p), (n, n - p)], fill=c); d.text((p + 1, 1), f'{t:.1f}', fill=c); d.text((1, n - p + 1), f'{t:.1f}', fill=c)
    d.text((n // 2 - 60, n - 14), f'{name}: {lab[0]} right, {lab[1]} up', fill=(0, 0, 255)); return im
if __name__ == '__main__':
    im = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB'); q = [(np.nan, np.nan) if a == '-' else tuple(map(float, a.split(','))) for a in sys.argv[3:10]]
    h = tuple(map(float, sys.argv[10].split(','))) if len(sys.argv) > 10 else (1, 1, 1)
    x, e = camera(q, im.size, h); print('off by', e.round(1), 'camera', x.round(4).tolist())
    F = flat(im, x, h); s = Image.new('RGB', (3 * 570, 560))
    for i, k in enumerate(('top', 'front', 'right')): s.paste(ruled(F[k], k), (i * 570, 0))
    s.save(sys.argv[2], quality=92)
