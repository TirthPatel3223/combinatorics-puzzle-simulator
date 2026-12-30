"""Final sizes. A hexagon cut is flat. A triangle cut is a surface turned round its axis, height d + s (radius - 1); on the 2- and 4-layer
drum the inner one cannot go below height = radius / sqrt 2, the cone where neighbouring triangle layers touch.
python tools/drums/final.py <key> [flat|cone|touch]"""
import sys
from profile_ import *
key = next(k for k in PHOTOS if k.startswith(sys.argv[1])); mode = sys.argv[2] if len(sys.argv) > 2 else 'touch'
n = PHOTOS[key][0]; ts = ['t1'] if n < 4 else ['t1', 't2']; hs = ['h1'] if n < 4 else ['h1', 'h2']
body = [(w, q) for w, q in points(PHOTOS[key][1]) if all(x[0] in 'HT' for x in w)]; at = plan([w for w, _ in body]); q0 = np.array([q for _, q in body])
S = seams(SEAMS[key])
for w, q in points(PHOTOS[key][1]):
    for x in w[1:]:
        if x[0] in 'ht': S.append((w[0], x, np.array([q])))
        if w[1][0] in 'HT' and x[0] in 'ht': S.append((w[1], x, np.array([q])))
def split(v):
    s = dict(hb=v[0], t=v[1], tb=0.); i = 2
    for h in hs: s[h] = v[i]; i += 1
    for t in ts: s[t] = v[i:i + 2]; i += 2
    return s, v[i:]
def height(s, k, r):
    if k[0] == 'h': return s[k]
    d, e = s[k]; h = d + (0 if mode == 'flat' else e) * (r - 1)
    return np.maximum(h, r / np.sqrt(2)) if mode == 'touch' and k == ts[-1] and n < 5 else h
def res(v, parts=False):
    s, c = split(v); out = [(project(c, meet(at, s)) - q0).ravel(), [6 * (c[6] - np.log(5))]]; det = []
    for face, cut, px in S:
        p, eye = onto(c, px, face, s); a = normal(cut); h = p @ a; r = np.sqrt(np.maximum((p * p).sum(1) - h * h, 0)); k = cut[0] + cut[2]
        e = (h - height(s, k, r)) * np.exp(c[6]) * 1000 / (np.linalg.norm(eye) - 1); out.append(e); det.append((k, r, h, e))
    return det if parts else np.concatenate(out)
if __name__ == '__main__':
    v0 = [.27, 1.2] + ([.53] if n < 4 else [.65, .45]) + ([.72, 0] if n < 4 else [.95, .3, .74, .2]); m = len(v0); best = None
    base = R.from_matrix(np.diag([1, -1, -1.]))
    for turn in range(0, 360, 60):
        r = least_squares(lambda c: (project(c, meet(at, split(np.r_[v0, c])[0])) - q0).ravel(), [*(R.from_euler('z', turn, degrees=True) * base).as_rotvec(), 0, 0, np.log(8), np.log(3.5)], x_scale='jac', loss='soft_l1', f_scale=20, max_nfev=40)
        if best is None or r.cost < best.cost: best = r
    r = least_squares(res, np.r_[v0, best.x], x_scale='jac', loss='soft_l1', f_scale=6, max_nfev=60); s, c = split(r.x); e = res(r.x)
    print(key, mode, 'rms %.1f median %.1f' % (np.sqrt((e ** 2).mean()), np.median(abs(e))), {k: np.round(v, 4).tolist() for k, v in s.items()}, 'f %.1f' % np.exp(c[6]))
