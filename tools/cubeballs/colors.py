"""Colours of the balls' stickers off the photos: every coloured part by its name (a corner and a face, a corner, or an edge), after the
photos are turned to agree on ANCHORS (the part that shows a hue). python tools/cubeballs/colors.py 76-1 76-3"""
import sys; sys.path.insert(0, 'tools/cubeballs')
from ball import *
N = 'RLUDFB'; V = {n: F[i] for i, n in enumerate(N)}
G = [np.array(m) for p in itertools.permutations(range(3)) for s in itertools.product((1, -1), repeat=3) for m in [[[s[i] * (p[i] == j) for j in range(3)] for i in range(3)]] if round(np.linalg.det(np.array(m))) == 1]
def name(v):
    v = np.round(v / np.abs(v)[np.abs(v) > 1e-6].min()).astype(int); f = [n for n in 'UDFBRL' if v @ V[n].astype(int) > 0]; big = [n for n in f if v @ V[n].astype(int) == 2]
    return ''.join(f) + (' ' + big[0] if big else '')
def read(key):
    """Median colour of the bright part of every cell, and how many pixels of it show."""
    im = load(key); r = json.load(open(f'{OUT}/{key}.json')); R, cam = np.array(r['R']), r['cam']; M, _ = model_of(key); W = im.shape[0]; yy, xx = np.mgrid[2:W - 2:2, 2:im.shape[1] - 2:2]; D = cam[3]; o = np.array([-cam[4] * D, -cam[5] * D, D])
    d = np.stack([(xx.ravel() - cam[0]) / cam[2], -(yy.ravel() - cam[1]) / cam[2], np.zeros(xx.size)], 1) - o
    a, b, c = (d * d).sum(1), 2 * d @ o, o @ o - 1; q = b * b - 4 * a * c; ok = q > 0; t = (-b[ok] - np.sqrt(q[ok])) / (2 * a[ok]); P = o + t[:, None] * d[ok]; face = (P @ o - 1) / np.linalg.norm(o - P, axis=1); P = P @ R; px = im[yy.ravel()[ok], xx.ravel()[ok]]
    k = (P @ M.T).argmax(1); far = edge(P, M, k) > .06; out = {}
    for i in range(len(M)):
        m = (k == i) & far & (face > .12) & (px.max(1) > 70)
        if m.sum() > 25: out[i] = (np.median(px[m], 0)[::-1], int(m.sum()))
    return M, out
if __name__ == '__main__':
    pins = json.loads(open('tools/cubeballs/anchors.json').read())
    for key in sys.argv[1:]:
        M, seen = read(key); best = None
        for g in G:
            names = {i: name(g @ M[i]) for i in seen}; e = sum(np.linalg.norm(np.array(c) - pins[key[:2]][names[i]]) * n for i, (c, n) in seen.items() if names[i] in pins[key[:2]]); w = sum(n for i, (c, n) in seen.items() if names[i] in pins[key[:2]])
            miss = 90 * sum(n for i, (c, n) in seen.items() if names[i] not in pins[key[:2]]); s = (e + miss) / (w + miss / 90)
            if best is None or s < best[0]: best = (s, names)
        print(key, 'score %.1f' % best[0], {best[1][i]: ('#%02x%02x%02x' % tuple(int(x) for x in c), n) for i, (c, n) in sorted(seen.items(), key=lambda t: -t[1][1])})
