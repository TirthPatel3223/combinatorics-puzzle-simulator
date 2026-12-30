"""python tools/duo/shows.py PUZZLE: what every edge shows: colour and size (along two sides, in units of half a cube) of the facets of its halves."""
from refine import *
from scipy.spatial import ConvexHull
def main(k):
    x = snap(k); x[6], d = .3433, .6833; n = 500; col = {tuple(v): c for c, v in DIR.items()}
    for c, a in sorted(SPLIT[k].items(), key=lambda t: (sum(map(abs, t[0])), t[0])):
        row = []
        for f, dd in {i: s * np.eye(3)[i // 2] for i, s in enumerate((1, -1) * 3)}.items():
            t = (np.arange(n) + .5) / n * 2 - 1; u, v = np.meshgrid(t, t); P = np.zeros((n * n, 3)); o = [i for i in range(3) if i != f // 2]; P[:, f // 2] = dd[f // 2]; P[:, o[0]], P[:, o[1]] = u.ravel(), v.ravel()
            N = np.tile(dd, (n * n, 1)); q, _ = local(x, P, N); w = (cellof(q, x[6]) == c).all(1)
            for half in ((1, 0) if a is not None else (2,)):
                m = w if half == 2 else w & ((q[:, a] * c[a] > d) == half)
                if m.sum() < 60: continue
                r = cv2.minAreaRect(P[m][:, o].astype(np.float32)); h = ConvexHull(P[m][:, o]); poly = cv2.approxPolyDP(P[m][:, o][h.vertices].astype(np.float32), .03, True); row.append(f"{col[tuple(dd.astype(int))]}{'' if half == 2 else ' outer' if half else ' inner'} {min(r[1]):.2f}x{max(r[1]):.2f} {len(poly)}-gon")
        print(c, 'split', a, '|', '; '.join(row))
main(sys.argv[1])
