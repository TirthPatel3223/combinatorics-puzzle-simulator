"""Measures the Crazy Chopper F1's second extra groove on the photo unrolled round a face: where it crosses rays from the face's centre,
and the circle through those points. python tools/cubeballs/arc.py 79-1"""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *
from scipy.optimize import least_squares
key = sys.argv[1]; a, u, v = flat(key, 'f'); im = cv2.imread(f'{OUT}/{key}-flat-f.png'); g = cv2.GaussianBlur(im.max(2).astype(float), (0, 0), 2); W = im.shape[0]; span = 50
def direction(x, y):
    r = np.radians(np.hypot(x - W / 2, W / 2 - y) / (W / 2) * span); n = np.hypot(x - W / 2, W / 2 - y); return np.cos(r) * a + np.sin(r) * ((W / 2 - y) / n * u + (x - W / 2) / n * v)
print('axis', np.round(a, 2), 'up', np.round(u, 2), 'right', np.round(v, 2))
for q, name in enumerate(('NE', 'SE', 'SW', 'NW')):
    mid = np.radians(45 + 90 * q); rows = []
    for off in np.radians(np.arange(-8, 8.1, 1)):
        t = mid + off; th = np.arange(12, 48, .1); x = W / 2 + np.sin(t) * th / span * W / 2; y = W / 2 - np.cos(t) * th / span * W / 2
        p = g[np.clip(y.astype(int), 0, W - 1), np.clip(x.astype(int), 0, W - 1)]; low = [i for i in range(12, len(p) - 12) if p[i] == p[i - 12:i + 13].min() and p[i] < .62 * p[max(0, i - 40):i + 40].max()]
        rows.append((np.degrees(off), [round(float(th[i]), 1) for i in low]))
    print(name); [print('  %+.0f' % o, r) for o, r in rows[::2]]
