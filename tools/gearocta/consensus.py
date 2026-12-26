"""Sticker masks of the rectified faces, registered to each other with small homographies, averaged over the
six symmetries of a face. Writes fit-out/timur/consensus.npy (signed distance, px of the 900 square)."""
import numpy as np, cv2, json
from scipy.optimize import minimize
from scipy.ndimage import distance_transform_edt as edt, map_coordinates
from pose import OUT
from rectify import S, M, H, TRI
USE = ['GearOctahedronPhoto_xyz', 'GearOctahedronPhoto_xzny', 'jaap_znyx', 'jaap_xnynz', 'jr272_xyz', 'jr320_xyz', 'jr320_xzny']
yy, xx = np.mgrid[0:S, 0:S]
T = np.linalg.solve(np.vstack([TRI.T, np.ones(3)]), np.vstack([xx.ravel(), yy.ravel(), np.ones(S * S)])).reshape(3, S, S)
INSIDE = T.min(0) > 0.012
def pt(a, b, c): return (np.array([a, b, c]) @ TRI)
def mask(im):
    lab = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 1.2), cv2.COLOR_BGR2LAB).astype(float)
    seeds = [pt(*np.roll(w, k)) for w in ([.86, .07, .07], [.46, .46, .08], [.42, .48, .10]) for k in range(3)]
    cols = np.array([np.median(lab[int(y) - 4:int(y) + 5, int(x) - 4:int(x) + 5].reshape(-1, 3), 0) for x, y in seeds])
    col = np.median(cols, 0)
    blk = np.median([np.median(lab[int(y) - 6:int(y) + 7, int(x) - 6:int(x) + 7].reshape(-1, 3), 0) for x, y in [pt(*np.roll([.58, .21, .21], k)) for k in range(3)]], 0)
    d = col - blk; t = ((lab - blk) @ d) / (d @ d)
    off = np.linalg.norm(lab - blk - t[..., None] * d, axis=-1)
    m = (t > 0.5) & (off < 60) & INSIDE
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):
        if st[i, 4] < 250: m[lb == i] = 0
    return m > 0
def sdf(m): return edt(m) - edt(~m)
SYM = []
for perm in ((0, 1, 2), (1, 2, 0), (2, 0, 1), (0, 2, 1), (1, 0, 2), (2, 1, 0)):
    q = np.tensordot(TRI.T, T[list(perm)], 1); SYM.append(q)
def symm(s): return np.mean([map_coordinates(s, [q[1], q[0]], order=1, mode='nearest') for q in SYM], 0)
PTS = np.argwhere(INSIDE)[::41]
def warp(s, h, pts=None):
    xx_, yy_ = (xx, yy) if pts is None else (pts[:, 1], pts[:, 0])
    hh = np.array([[1 + h[0], h[1], h[2]], [h[3], 1 + h[4], h[5]], [h[6], h[7], 1]])
    X, Y = (xx_ - S / 2) / S, (yy_ - S / 2) / S
    W = hh[2, 0] * X + hh[2, 1] * Y + 1
    return map_coordinates(s, [((hh[1, 0] * X + hh[1, 1] * Y + hh[1, 2]) / W) * S + S / 2, ((hh[0, 0] * X + hh[0, 1] * Y + hh[0, 2]) / W) * S + S / 2], order=1, mode='nearest')
sig = lambda s, w=4: 0.5 * (1 + np.tanh(s / w))
def dice(a, b): return 2 * (a & b)[INSIDE].sum() / (a[INSIDE].sum() + b[INSIDE].sum())
if __name__ == '__main__':
    raw = {}
    for n in USE:
        m = mask(cv2.imread(f'{OUT}/rect_{n}.png')); raw[n] = sdf(m); cv2.imwrite(f'{OUT}/mask_{n}.png', m.astype(np.uint8) * 255)
    hs = {n: np.zeros(8) for n in USE}; ref = symm(raw[USE[0]])
    clip = lambda s: np.clip(s, -12, 12)
    for it in range(3):
        for n in USE:
            tgt = clip(ref)[PTS[:, 0], PTS[:, 1]]
            f = lambda h: np.mean((clip(warp(raw[n], h, PTS)) - tgt) ** 2) + 3e3 * np.sum(h ** 2)
            hs[n] = minimize(f, hs[n], method='Powell', options=dict(maxiter=3 if it < 2 else 5, xtol=1e-4, ftol=1e-4), bounds=[(-.04, .04)] * 8).x
        ref = symm(np.mean([clip(warp(raw[n], hs[n])) for n in USE], 0))
        print(it, {n[:9] + n[-3:]: round(dice(warp(raw[n], hs[n]) > 0, ref > 0), 3) for n in USE})
    np.save(f'{OUT}/consensus.npy', ref); json.dump({n: list(h) for n, h in hs.items()}, open(f'{OUT}/hom.json', 'w'))
    im = np.dstack([np.mean([(warp(raw[n], hs[n]) > 0) for n in USE], 0) * 255] * 3).astype(np.uint8)
    cv2.drawContours(im, cv2.findContours((ref > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, (0, 0, 255), 1)
    cv2.imwrite(f'{OUT}/consensus.png', im)
