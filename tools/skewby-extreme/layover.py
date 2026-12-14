"""Lay the app's own face-on render (render.gen.ts) over the near face-on museum photo.

The photo is rectified from four approximate corners, then its homography is refined using ONLY the
straight cuts (centre lines x=0, y=0 and the skewb diamond), so the 37.5-degree arcs, the centre
square and every piece outline are an independent check of the model.

  python tools/skewby-extreme/layover.py
Writes fit-out/skewby-extreme/layover.png (real | render | 50/50 | photo + render outlines).
"""
import numpy as np, cv2
from scipy.optimize import minimize
from scipy.ndimage import map_coordinates, gaussian_filter

S = 1000
OUT = 'fit-out/skewby-extreme'
PHOTO = 'dev-assets/skewby-extreme/photos/mus02_big.png'
c0 = np.float64([(268, 22), (1003, 160), (890, 1018), (8, 738)])   # TL TR BR BL (approximate)
img = cv2.imread(PHOTO)
g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(float)
gap = gaussian_filter(np.clip((gaussian_filter(g, 12) - g) / 255 * 3, 0, 1), 1.5)
render = cv2.imread(f'{OUT}/face.ppm')
rmask = cv2.imread(f'{OUT}/face_mask.pgm', cv2.IMREAD_UNCHANGED) == 255

def H_of(off):
    dst = np.float32([(0, 0), (S, 0), (S, S), (0, S)])
    return cv2.getPerspectiveTransform(dst, np.float32(c0 + off.reshape(4, 2)))   # face px -> photo px

t = np.linspace(-1, 1, 400)
lines = []   # straight cuts, in face px
for a in (t * 500 + 500,):
    lines.append(np.c_[a, np.full_like(a, 500)])        # y = 0
    lines.append(np.c_[np.full_like(a, 500), a])        # x = 0
d = np.linspace(0, 1, 400)
for p, q in (((500, 0), (0, 500)), ((500, 0), (1000, 500)), ((0, 500), (500, 1000)), ((1000, 500), (500, 1000))):
    lines.append(np.c_[p[0] + d * (q[0] - p[0]), p[1] + d * (q[1] - p[1])])
lines = np.vstack([l[(np.hypot(l[:, 0] - 500, l[:, 1] - 500) > 120)] for l in lines])   # skip the centre square

def cost(off):
    H = H_of(off)
    q = np.c_[lines, np.ones(len(lines))] @ H.T
    q = q[:, :2] / q[:, 2:]
    return -map_coordinates(gap, [q[:, 1], q[:, 0]], order=1, mode='nearest').sum()

off = np.zeros(8)
for it in range(3):
    off = minimize(cost, off, method='Powell', options={'xtol': 0.2, 'ftol': 1e-6, 'maxiter': 12}).x
H = H_of(off)
true = cv2.warpPerspective(img, H, (S, S), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR)
gt = cv2.cvtColor(true, cv2.COLOR_BGR2GRAY).astype(float)
gp = gaussian_filter(np.clip((gaussian_filter(gt, 12) - gt) / 255 * 3, 0, 1), 1.2)
thr = cv2.threshold((np.clip(gp, 0, 1) * 255).astype(np.uint8), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[0] / 255
pmask = gp < thr
inner = np.zeros((S, S), bool); inner[26:-26, 26:-26] = True

def dice(a, b): return 2 * (a & b).sum() / (a.sum() + b.sum())
# the real plastic top runs to the groove; the render's sticker is inset: erode the photo mask to match
best = (0, 0, 1.0, 0, 0)
for e in (0, 4, 8, 12, 16):
    pm = cv2.erode(pmask.astype(np.uint8), np.ones((2 * e + 1, 2 * e + 1), np.uint8)).astype(bool) if e else pmask
    for scale in (0.985, 0.99, 0.995, 1.0, 1.005, 1.01, 1.015):
        for dx in (-8, -4, 0, 4, 8):
            for dy in (-8, -4, 0, 4, 8):
                A = np.float32([[scale, 0, 500 * (1 - scale) + dx], [0, scale, 500 * (1 - scale) + dy]])
                tm = cv2.warpAffine(pm.astype(np.uint8), A, (S, S), flags=cv2.INTER_NEAREST).astype(bool)
                s = dice(tm & inner, rmask & inner)
                if s > best[0]: best = (s, e, scale, dx, dy)
s0, e, scale, dx, dy = best
A = np.float32([[scale, 0, 500 * (1 - scale) + dx], [0, scale, 500 * (1 - scale) + dy]])
true2 = cv2.warpAffine(true, A, (S, S))
pm = cv2.erode(pmask.astype(np.uint8), np.ones((2 * e + 1, 2 * e + 1), np.uint8)).astype(bool) if e else pmask
pm = cv2.warpAffine(pm.astype(np.uint8), A, (S, S), flags=cv2.INTER_NEAREST).astype(bool)
blend = cv2.addWeighted(true2, 0.5, render, 0.5, 0)
outline = true2.copy()
cs, _ = cv2.findContours(rmask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(outline, cs, -1, (255, 0, 255), 2)
sheet = np.hstack([true2, render, blend, outline])
cv2.imwrite(f'{OUT}/layover.png', cv2.resize(sheet, (2400, 600), interpolation=cv2.INTER_AREA))
cv2.imwrite(f'{OUT}/outline.png', outline)

# per-piece agreement: each render sticker against the photo piece it overlaps most
nr, lab = cv2.connectedComponents((rmask & inner).astype(np.uint8))
npm, plab = cv2.connectedComponents((pm & inner).astype(np.uint8))
scores = []
for i in range(1, nr):
    r = lab == i
    if r.sum() < 600: continue
    ids, cnt = np.unique(plab[r & (plab > 0)], return_counts=True)
    if not len(ids): scores.append((0.0, i, (0, 0), int(r.sum()))); continue
    p = plab == ids[cnt.argmax()]
    ys, xs = np.nonzero(r)
    scores.append((dice(r, p), i, ((xs.mean() - 500) / 500, (500 - ys.mean()) / 500), int(r.sum())))
sc = np.array([q[0] for q in scores])
print(f'overall Dice {s0:.3f} (photo mask eroded {e}px, scale {scale}, shift {dx},{dy})')
print(f'render stickers (area>600px): {len(sc)}   photo pieces: {npm - 1}')
print(f'per-piece Dice: min {sc.min():.2f}  median {np.median(sc):.2f}  mean {sc.mean():.2f}  pieces below 0.7: {(sc < 0.7).sum()}')

for d, i, c, a in sorted(scores)[:4]:
    print(f'  worst: Dice {d:.2f} render sticker at face (x {c[0]:+.2f}, y {c[1]:+.2f}) area {a}px')
# photo pieces that overlap no render sticker (merged or split in the photo)
extra = [j for j in range(1, npm) if not (lab[(plab == j)] > 0).any()]
print('  photo components with no render sticker:', len(extra))
