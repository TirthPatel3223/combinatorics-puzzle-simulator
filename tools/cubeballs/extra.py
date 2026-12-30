"""Which carried cuts are the Crazy Chopper F1's extra ones? Draws, on the photo unrolled round a face or a corner, every cut that a turn of
an edge by 70.53 degrees (either way) would leave inside the overlap of two edges. python tools/cubeballs/extra.py 79-1 f"""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *
J = np.arccos(1 / 3)
key, kind = sys.argv[1:3]
a, u, v = flat(key, kind); im = cv2.imread(f'{OUT}/{key}-flat-{kind}.png'); W = im.shape[0]; span = 50; h = np.radians(39)
ab = [(p, q) for i, p in enumerate(E) for q in E[:i] if abs(p @ q - .5) < 1e-6]
p, q = max(ab, key=lambda t: (t[0] + t[1]) @ (a + .2 * u + .1 * v) if min(t[0] @ a, t[1] @ a) > .5 else -9)
def put(P): t = np.arccos(P @ a); r = t / np.hypot(P @ u, P @ v); return np.stack([W / 2 + np.degrees(r * -(P @ v) * -1) / span * W / 2 * 1, W / 2 - np.degrees(r * (P @ u)) / span * W / 2], 1)
seen = {}
for e in E:
    for s in (1, -1):
        for A, k in ((E, 'e'), (F, 'f')):
            for n in A:
                if .4 < n @ e < .99: seen.setdefault(tuple(np.round(rot(e, s * J) @ n, 5)), []).append((k, tuple(np.round(e * 2 ** .5).astype(int)), s, tuple(np.round(n * 2 ** .5 if k == 'e' else n).astype(int))))
colors = [(0, 0, 255), (0, 255, 0), (255, 0, 0), (0, 255, 255), (255, 0, 255), (255, 255, 0), (0, 128, 255), (200, 200, 200), (128, 0, 255), (0, 160, 0)]
n = 0
for c, src in seen.items():
    c = unit(np.array(c)); 
    if (np.r_[E, F] @ c).max() > .9999: continue
    w1 = unit(np.cross(c, [.3, .5, .8])); w2 = np.cross(c, w1); t = np.linspace(0, 2 * np.pi, 1500); P = np.cos(h) * c + np.sin(h) * (np.cos(t)[:, None] * w1 + np.sin(t)[:, None] * w2)
    on = (P @ p > np.cos(h)) & (P @ q > np.cos(h))
    if on.sum() < 8: continue
    print(n, colors[n % 10], 'centre', np.round(c, 3), 'caps', np.round(p * 2 ** .5), np.round(q * 2 ** .5), 'inside face', round(float((P[on] @ a > np.cos(h)).mean()), 2), src)
    for x, y in put(P[on]): cv2.circle(im, (int(x), int(y)), 2, colors[n % 10], -1)
    n += 1
cv2.imwrite(f'{OUT}/extra-{key}.png', im)
