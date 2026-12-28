"""python tools/duo/cylinder2.py: the lying cylinder (hexcyl_01), found by its colours; then split and colour of every cell in all three photos."""
from cylinder import *
from scipy.optimize import minimize
from concurrent.futures import ProcessPoolExecutor
C = .362
def colour(cell):
    """1 red, -1 blue: tips, centres and the six edges of the belt are red."""
    n = abs(cell).sum(1); s = cell.sum(1); return np.where((n == 1) | (abs(s) == 3) | ((n == 2) & (s == 0)), 1, -1)
def hue(im): return cv2.GaussianBlur(np.clip((im[..., 0] - im[..., 2]) * 2.5, -1, 1), (0, 0), 3)
Q, M = P[::7], N[::7]; K = colour(cellof(Q @ AX.T, C))
def loss(cam, H0, m):
    s = seen(cam, Q, M) > .1; q = project(cam, Q[s], (400, 400)); v = grab(H0, q); inside = grab(m, q); return -(v * K[s]).mean() + .8 * (1 - inside.mean())
def one(seed):
    im = load('hexcyl_01'); H0 = hue(im); s = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)[..., 1]; m = cv2.morphologyEx((s > .3).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); m[690:, 580:] = 0; m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5); got = []
    for r in Rn.random(60, random_state=seed).as_rotvec():
        cam = np.r_[r, 0, 0, 7, math.log(7 * 300 / 1000)]; got.append((loss(cam, H0, m), cam))
    out = []
    for l, cam in sorted(got, key=lambda t: t[0])[:4]:
        st = np.array([.3, .3, .3, .1, .1, .5, .1]); r = minimize(lambda v: loss(cam + v * st, H0, m), np.zeros(7), method='Nelder-Mead', options={'maxfev': 300, 'initial_simplex': np.r_[np.zeros((1, 7)), np.eye(7)]}); out.append((r.fun, cam + r.x * st))
    return min(out, key=lambda t: t[0])
def cells(k, cam, c, d):
    im, m = maps(k); H0 = hue(im); P, N = pts(200); s = seen(cam, P, N) > .2; P, N = P[s], N[s]; q = P @ AX.T; n = N @ AX.T; cell = cellof(q, c); inv = 1 / np.sqrt(np.maximum(1 - n ** 2, .02)); g = np.min(np.minimum(abs(q - c), abs(q + c)) * inv, 1); rim = (abs(abs(P[:, 1]) - H) < .06) & (N[:, 1] == 0) | (np.hypot(P[:, 0], P[:, 2]) > .94) & (N[:, 1] != 0); px = project(cam, P, (400, 400)); V, L = grab(m, px), grab(H0, px); ok = (g > .06) & ~rim; out = {}
    for cc in np.ndindex(3, 3, 3):
        cc = np.array(cc) - 1; w = ok & (cell == cc).all(1)
        if w.sum() < 60: continue
        t = []
        for j in range(3):
            if not cc[j]: t.append(None); continue
            e = (q[:, j] * cc[j] - d) * inv[:, j]; on, off = w & (abs(e) < .025), w & (abs(e) > .08) & (abs(e) < .15); t.append(round(float(V[on].mean() - V[off].mean()), 2) if on.sum() > 25 and off.sum() > 25 else None)
        out[tuple(cc.tolist())] = ('red ' if np.median(L[w]) > 0 else 'blue', t)
    return out
if __name__ == '__main__':
    f = f'{OUT}/cam_hexcyl_01.json'
    with ProcessPoolExecutor(12) as ex: got = sorted(ex.map(one, range(24)), key=lambda t: t[0])
    print('colour loss', [round(g[0], 3) for g in got[:8]]); cam, c = refine('hexcyl_01', got[0][1], C); json.dump({'cam': cam.tolist(), 'c': c}, open(f, 'w'))
    a, b, s = unroll(load('hexcyl_01'), cam, c, 2 * c); save(f'{OUT}/unrolled1.png', np.concatenate([np.concatenate([a, b, np.zeros((450, 420, 3))], 1), s]))
    for k in ('hexcyl_00', 'hexcyl_02', 'hexcyl_01'):
        j = json.load(open(f'{OUT}/cam_{k}.json')); print(k)
        for cc, v in cells(k, np.array(j['cam']), j['c'], .705).items(): print('  ', cc, 'expected', 'red ' if colour(np.array([cc]))[0] > 0 else 'blue', 'seen', *v)
