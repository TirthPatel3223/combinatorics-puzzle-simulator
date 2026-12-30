"""python tools/duo/refine.py PUZZLE: cut and split depth (and, for the Ghost, tilt and angles) with the splits in the model, every photo with its own camera."""
from splits import *
from scipy.optimize import minimize
from itertools import product
def table(rule): return {c: rule(c) for c in product((-1, 0, 1), repeat=3) if sum(map(abs, c)) > 1}
def axis2(c): return 2 if c[2] else 0 if c[0] == -c[1] else None
def slice_(c): return 1 if all(c) else 0 if not c[2] else 2 if not c[0] else 2 if c[0] == c[2] else None
def trapezoid(c): return 0 if all(c) else 1 if not c[2] else (0 if c[0] == c[2] else 2) if not c[1] else 2 if c[1] == -c[2] else None
GHOST = {(-1,-1,-1): 1, (-1,1,-1): 0, (1,-1,-1): 2, (1,-1,1): 0, (1,1,-1): 0, (-1,-1,0): 0, (0,-1,-1): 1, (0,1,-1): 1, (1,-1,0): 1, (1,0,-1): 2, (1,0,1): 0}
SPLIT = {'axis2': table(axis2), 'slice': table(slice_), 'trapezoid': table(trapezoid), 'ghost': GHOST}
def lines(x, d, sp, P, N):
    q, n = local(x, P, N); g = dist(x, P, N); cell = cellof(q, x[6]) + 1; T = np.full((3, 3, 3), -1)
    for c, k in sp.items():
        if k is not None: T[tuple(np.array(c) + 1)] = k
    k = T[cell[:, 0], cell[:, 1], cell[:, 2]]; on = k >= 0; i = np.nonzero(on)[0]; kk = k[on]; g[i] = np.minimum(g[i], abs(abs(q[i, kk]) - d) / np.sqrt(np.maximum(1 - n[i, kk] ** 2, 1e-2))); return g
def photo(a):
    k, ph, free = a; top, left, corners = PHOTOS[k][ph]; im, cam = camof(ph, corners); M = turnto(top, left); white = ph in ('axis2_07', 'axis2_08') or k == 'slice'; m = plastic(im, white); x0 = np.load(f'{OUT}/fit_{k}.npy') if k == 'ghost' else snap(k); x0 = x0.copy()
    if k == 'ghost': x0[3:6] = 0
    n = 70; Pp = [grid(f, n).reshape(-1, 3) for f in FACES]; Q = np.concatenate(Pp); P = Q @ M.T; N = np.concatenate([np.tile(M @ np.array(d, float), (n * n, 1)) for d in FACES.values()]); part = [slice(i * n * n, (i + 1) * n * n) for i, d in enumerate(FACES.values()) if not (white and tuple((M @ np.array(d)).round()) == DIR['white'])]
    st = np.r_[.015, .015, .015, .015, .015, .3, .03, .008, .02, np.full(5, .02)]; nf = 9 + (5 if free else 0); d0 = .68
    def unpack(v): x = x0.copy(); x[6] += v[7] * st[7]; (free and (x.__setitem__(slice(0, 3), x[:3] + v[9:12] * st[9:12]), x.__setitem__(slice(7, 9), x[7:9] + v[12:14] * st[12:14]))); return cam + v[:7] * st[:7], x, d0 + v[8] * st[8]
    def f(v, w, tau, mm):
        C, x, d = unpack(v); V = cv2.remap(mm, *[project(C, Q, (im.shape[1] / 2, im.shape[0] / 2))[:, i].reshape(3 * n, n).astype(np.float32) for i in (0, 1)], cv2.INTER_LINEAR).ravel(); g = lines(x, d, SPLIT[k], P, N); g = np.minimum(g, 1 - np.sort(abs(P), 1)[:, 1]); p = 1 / (1 + np.exp(np.clip((g - w) / tau, -40, 40))); return np.mean([1 - np.corrcoef(p[s], V[s])[0, 1] for s in part]) + .3 * max(0, .1 - d + x[6]) + .001 * (v[5] ** 2 + v[6] ** 2) * .1
    v = np.zeros(nf)
    for w, tau, bl, it in ((.05, .015, 1.5, 700), (.045, .01, 0, 900)):
        mm = (cv2.GaussianBlur(m, (0, 0), bl) if bl else m).astype(np.float32); s = np.r_[np.zeros((1, nf)), np.eye(nf)] + v; r = minimize(f, v, (w, tau, mm), method='Nelder-Mead', options={'maxfev': it, 'initial_simplex': s, 'adaptive': True}); v = r.x
    C, x, d = unpack(v); json.dump({'cam': C.tolist()}, open(f'{OUT}/cam2_{ph}.json', 'w')); return ph, r.fun, x, d, C
if __name__ == '__main__':
    k = sys.argv[1]
    with ProcessPoolExecutor(5) as ex: R = list(ex.map(photo, [(k, p, k == 'ghost') for p in PHOTOS[k]]))
    for ph, l, x, d, C in R: print(ph, f'loss {l:.4f} cut {x[6]:.4f} split {d:.4f}')
    if k == 'ghost': tell(R[0][2], R[0][1]); np.save(f'{OUT}/fit2_ghost.npy', np.r_[R[0][2], R[0][3]])
    tiles = []
    for ph, l, x, d, C in R:
        top, left, _ = PHOTOS[k][ph]; im = load(ph); M = turnto(top, left); n = 420 if k == 'ghost' else 300
        for f, dd in FACES.items():
            a = flat(im, C, f, n).copy(); P = grid(f, n).reshape(-1, 3) @ M.T; N = np.tile(M @ np.array(dd, float), (n * n, 1)); g = lines(x, d, SPLIT[k], P, N).reshape(n, n); a[g < (.006 if n > 400 else .008)] = (1, 0, 1); tiles.append(np.pad(a, ((0, 6), (0, 6), (0, 0))))
            if k == 'ghost': tiles.append(np.pad(flat(im, C, f, n), ((0, 6), (0, 6), (0, 0))))
    w = 2 if k == 'ghost' else 6 if len(tiles) > 6 else 3
    while len(tiles) % w: tiles.append(np.zeros_like(tiles[0]))
    save(f'{OUT}/refined_{k}.png', np.concatenate([np.concatenate(tiles[i:i + w], 1) for i in range(0, len(tiles), w)]))
