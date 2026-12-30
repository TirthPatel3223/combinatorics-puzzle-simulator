"""python tools/duo/seams.py: is a split a real cut? Across every split and every 3x3 cut of the photos: how much darker the middle of the gap is than the plastic beside it."""
from refine import *
def one(k, ph):
    top, left, corners = PHOTOS[k][ph]; im = load(ph); cam = np.array(json.load(open(f'{OUT}/cam2_{ph}.json'))['cam']); M = turnto(top, left); x = snap(k); x[6], d = .3433, .6833
    L = cv2.cvtColor(im.astype(np.float32), cv2.COLOR_RGB2GRAY); n = 700; rows = {}
    for f, dd in FACES.items():
        G = grid(f, n).reshape(-1, 3); P = G @ M.T; N = np.tile(M @ np.array(dd, float), (n * n, 1)); q, nn = local(x, P, N); cell = cellof(q, x[6]); px = project(cam, G, (im.shape[1] / 2, im.shape[0] / 2)).astype(np.float32); V = cv2.remap(L, px[:, 0].reshape(n, n), px[:, 1].reshape(n, n), cv2.INTER_LINEAR).ravel(); rim = np.sort(abs(P), 1)[:, 1] > .93
        inv = 1 / np.sqrt(np.maximum(1 - nn ** 2, 1e-2)); g3 = np.sort(abs(abs(q) - x[6]) * inv, 1)
        for c, a in SPLIT[k].items():
            if a is None: continue
            w = (cell == c).all(1) & ~rim & (g3[:, 0] > .09); e = ((q[:, a] * c[a] - d) * inv[:, a])[w]; v = V[w]
            if (abs(e) < .01).sum() < 40: continue
            bins = np.array([v[(e > t) & (e <= t + .01)].mean() if ((e > t) & (e <= t + .01)).sum() > 8 else np.nan for t in np.arange(-.07, .07, .01)])
            rows.setdefault((c, a), []).append(bins)
        for a in range(3):
            for s in (1, -1):
                e = (q[:, a] - s * x[6]) * inv[:, a]; o = [j for j in range(3) if j != a]; w = ~rim & (np.minimum(abs(abs(q[:, o[0]]) - x[6]) * inv[:, o[0]], abs(abs(q[:, o[1]]) - x[6]) * inv[:, o[1]]) > .09); v = V[w]; e = e[w]
                if (abs(e) < .01).sum() < 40: continue
                rows.setdefault('cut', []).append(np.array([v[(e > t) & (e <= t + .01)].mean() for t in np.arange(-.07, .07, .01)]))
    return rows
def dip(b):
    i = np.nanargmin(b[3:11]) + 3; return float(np.nanmin(b[3:11]) - np.nanmax(b[2:12]))
if __name__ == '__main__':
    for k, phs in {'slice': ['slice_05', 'slice_07', 'slice_09', 'slice_10'], 'axis2': ['axis2_07', 'axis2_08'], 'trapezoid': ['trapezoid_00', 'trapezoid_03']}.items():
        T = {'slice': 1, 'axis2': 2, 'trapezoid': 0}[k]
        for ph in phs:
            r = one(k, ph); print('\n' + ph); np.set_printoptions(precision=2, suppress=True, linewidth=200)
            print('  3x3 cuts', np.nanmean(r['cut'], 0))
            for kind, sel in (('split on T', lambda c, a: a == T), ('middle split', lambda c, a: c[T] == 0)):
                b = [(c, x) for (c, a), l in ((z, r[z]) for z in r if z != 'cut') for x in l if sel(c, a)]
                if kind == 'split on T': print('  T mean  ', np.nanmean([x for _, x in b], 0))
                else: [print('  mid', c, x) for c, x in b]
