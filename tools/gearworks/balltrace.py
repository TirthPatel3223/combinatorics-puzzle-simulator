import itertools, ball, json, numpy as np, cv2, os
from outlines import *
P = [np.float64(json.load(open(os.path.join(OUT, f'ball{k}.json')))) for k in range(4)]; K = ball.masks()
Z = np.float64([[0, -1, 0], [1, 0, 0], [0, 0, 1]]); MZ = [t @ Z for t in ball.T]
def swapped(p): q = p.copy(); q[:3] = cv2.Rodrigues(cv2.Rodrigues(p[:3])[0] @ Z)[0].ravel(); return q
def folded(p, m):
    num = den = 0
    for g in ball.MIR: x, y, ok = ball.seen(p, ball.D @ g.T); num = num + ball.look(m, x, y) * ok; den = den + ok
    return num / np.maximum(den, 1e-6), den > 0
C = [[folded(q, cv2.GaussianBlur(k[1], (0, 0), 1)) for q in (p, swapped(p))] for p, k in zip(P, K)]
best = min(itertools.product((0, 1), repeat=3), key=lambda c: sum(np.mean((C[0][0][0] - C[i + 1][j][0])[C[0][0][1] & C[i + 1][j][1]] ** 2) for i, j in enumerate(c)))
print(best, [[round(float(np.mean((C[0][0][0] - C[i][j][0]) ** 2)), 4) for j in (0, 1)] for i in (1, 2, 3)])
P = [P[0]] + [swapped(p) if j else p for p, j in zip(P[1:], best)]
# the small gear is the one that repeats six times round its axis
def sixfold(v):
    F = frame(v, (0, 0, 1)); q = np.arange(4000) + .5; rr = .25 + .35 * np.sqrt(q / 4000); a = 2.399963 * q; d = np.stack([rr * np.cos(a), rr * np.sin(a), np.ones(4000)], 1); d /= np.linalg.norm(d, axis=1)[:, None]; r = []
    for k in range(6):
        c, s = np.cos(k * np.pi / 3), np.sin(k * np.pi / 3); num = den = 0
        for (im, m, _), p in zip(K, P):
            for g in ball.T: x, y, ok = ball.seen(p, d @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T @ F.T @ g.T); num = num + ball.look(m, x, y) * ok; den = den + ok
        r.append(num / np.maximum(den, 1e-6))
    return float(np.var(np.stack(r), 0).mean())
s1, s2 = sixfold((-1, 1, 1)), sixfold((1, 1, 1)); print('six-fold spread', round(s1, 4), round(s2, 4))
# (the solid middle of the large gear repeats even better)
if s1 < s2: P = [swapped(p) for p in P]
json.dump([p.tolist() for p in P], open(os.path.join(OUT, 'ball-poses.json'), 'w'))
res = {}; pics = []
for name, axis, x, fold, r in (('small', (-1, 1, 1), (0, 0, 1), 6, 1.1), ('large', (1, 1, 1), (0, 0, 1), 9, 1.7)):
    n = 600; a = (np.arange(n) + .5) / n * 2 * r - r; U, V = np.meshgrid(a, -a); F = frame(axis, x); num = np.zeros((n, n)); den = np.zeros((n, n))
    d0 = np.stack([U, V, np.ones_like(U)], -1).reshape(-1, 3); d0 /= np.linalg.norm(d0, axis=1)[:, None]
    # the piece alone: every direction belongs to the gear whose axis is nearest after weighing by size
    d = d0 @ F.T
    for (im, m, _), p, w in zip(K, P, (1, .8, .6, .8)):
        g0 = cv2.GaussianBlur(m, (0, 0), 1)
        for g in ball.T:
            xx, yy, ok = ball.seen(p, d @ g.T); num += (ball.look(g0, xx, yy) * ok * w).reshape(n, n); den += (ok * w).reshape(n, n)
    H = num / np.maximum(den, 1e-6); H[den < .1] = 0
    k = n / (2 * r); S = np.zeros((n, n)); 
    for i in range(fold):
        for s in (1, -1):
            t = 2 * np.pi * i / fold; u = np.cos(t) * U - np.sin(t) * V * s; v = np.sin(t) * U + np.cos(t) * V * s
            S += cv2.remap(np.float32(H), np.float32((u + r) * k - .5), np.float32((r - v) * k - .5), cv2.INTER_LINEAR)
    S /= 2 * fold; lab = cv2.connectedComponents((S > .5).astype(np.uint8), connectivity=4)[1]; l = lab[n // 2, n // 2 + int(.12 * k)]; own = np.uint8(lab == l)
    cs, _ = cv2.findContours(own, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); own[:] = 0; cv2.drawContours(own, cs, -1, 1, -1)
    dist = cv2.distanceTransform(1 - own, cv2.DIST_L2, 5) - cv2.distanceTransform(own, cv2.DIST_L2, 5); rim = .03 * k
    poly = simplify(trace(np.clip(.5 - (dist - rim) / 2, 0, 1), r)); res[name] = dict(points=(poly * 1).tolist(), axis=axis, x=x, rim=.03)
    rad = np.hypot(U, V); print(name, 'tip', rad[own > 0].max(), 'root', rad[(own == 0)].min()); pics += [H, S, own]
    np.save(os.path.join(OUT, f'ball-{name}.npy'), own)
cv2.imwrite(os.path.join(OUT, 'ball.png'), (np.vstack([np.hstack(pics[:3]), np.hstack(pics[3:])]) * 255).astype(np.uint8))

json.dump(dict(pieces=res), open(os.path.join(OUT, 'ball.json'), 'w'))
