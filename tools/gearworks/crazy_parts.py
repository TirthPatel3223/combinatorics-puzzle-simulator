"""The three photos of the Crazy Gear Cube's face, laid on each other; which piece each sticker belongs to."""
import cv2, numpy as np
from faces import *
from crazy_pose import rot, sample
from scipy.optimize import minimize
RT = rot((1, 1, 1), 60)
AX = [(k, np.array(v, float)) for k, vs in dict(corner=[(a, b, c) for a in (1, -1) for b in (1, -1) for c in (1, -1)],
      edge=[v for a in (1, -1) for b in (1, -1) for v in ((0, a, b), (a, 0, b), (a, b, 0))], centre=[v for a in (1, -1) for v in ((a, 0, 0), (0, a, 0), (0, 0, a))]).items() for v in vs]
def photos():
    P = [load(f, '1', False) for f in FACES['crazy']]; quads = [np.float64(f['quad']) for f in FACES['crazy']]
    d = np.float32([(-1, 1), (1, 1), (1, -1), (-1, -1)]); k = N / (2 * SPAN)
    X, Y = grid(); inside = (np.maximum(abs(X), abs(Y)) < .94).astype(np.float32)
    H = [np.eye(3) for _ in P]
    px = np.float32([((x + SPAN) * k, (SPAN - y) * k) for x, y in d])
    def moved(m, q): return cv2.warpPerspective(m, cv2.getPerspectiveTransform(px + np.float32(q.reshape(4, 2)) * k, px), (N, N))
    best = [np.zeros(8) for _ in P]
    blur = [cv2.GaussianBlur(p[1], (0, 0), 3) for p in P]
    for it in range(2):
        now = [moved(b, q) for b, q in zip(blur, best)]
        for i in range(len(P)):
            T = sum(now[j] for j in range(len(P)) if j != i) / (len(P) - 1)
            r = minimize(lambda q: float((((moved(blur[i], q) - T) ** 2) * inside).mean()) * 1000 + 40 * float((q ** 2).sum()), best[i], method='Powell', options=dict(maxiter=4, xtol=.001, ftol=1e-3))
            best[i] = r.x; now[i] = moved(blur[i], r.x)
    mean = sum(best) / len(best)
    best = [b - mean for b in best]
    return [moved(p[1], b) for p, b in zip(P, best)], best
def label(M, show=False):
    k = N / (2 * SPAN); X, Y = grid(); b = ((M > .5) & (np.maximum(abs(X), abs(Y)) < .99)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(b, connectivity=4); out = {}
    for l in range(1, n):
        if st[l, 4] < 300: continue
        own = lab == l; x, y = -X[own], -Y[own]; d = np.stack([x, y, np.ones_like(x)], 1); d /= np.linalg.norm(d, axis=1)[:, None]; c = d @ RT
        sc = [(np.degrees(np.arccos(np.clip(c @ (v / np.linalg.norm(v)), -1, 1))).mean(), kind, tuple(v)) for kind, v in AX]; sc.sort(key=lambda t: t[0])
        out[l] = sc[0]
        if show: print(l, st[l, 4], np.round((cen[l] / k - SPAN) * (1, -1), 2), [(round(float(a), 1), kk, tuple(int(q) for q in v)) for a, kk, v in sc[:3]])
    return lab, out
if __name__ == '__main__':
    P, best = photos(); print(np.round(best, 3)); M = sum(P) / 3
    np.save('../../fit-out/gearworks/crazy.npy', np.stack(P)); label(M, True)
    cv2.imwrite('../../fit-out/gearworks/crazy.png', (np.hstack([cv2.merge([a.astype(np.float32) for a in P]), cv2.merge([M.astype(np.float32)] * 3)]) * 255).astype(np.uint8))
