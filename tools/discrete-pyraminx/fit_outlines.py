"""
Fit the wing and cap outlines: a triangle whose three corners are rounded with cubic Bezier curves (a polynomial,
G1-smooth, curvature-friendly corner), fitted to the traced piece contours of the rectified photos.

  python -I tools/discrete-pyraminx/fit_outlines.py zii04-green zii03-blue

Writes src/discretepyraminx/outlines.ts (the numbers) and fit-out/discrete-pyraminx/outline_fit.png (a check).
Coordinates are in the wing's local frame, in fractions of the face circumradius: x along the tip axis (towards the
blade's tip), y towards the edge midpoint, origin at the face centre.
"""
import json
import sys
import numpy as np
import cv2
from scipy.optimize import minimize

OUT = 'fit-out/discrete-pyraminx'
names = sys.argv[1:]
G = 1000          # raster size for IoU
SC = 1500.0       # raster pixels per face circumradius
K = 0.55          # Bezier handle length as a fraction of the trim (0.5523 = circular arc)
SAMPLES = 10      # points per rounded corner


def load(name):
    return json.load(open(f'{OUT}/contours_{name}.json'))


def to_local(p, centroid):
    """D3 map into the sector between the tip axis (90 deg) and the edge-midpoint line (150 deg), local axes (x tip, y edge)."""
    ang = np.degrees(np.arctan2(centroid[1], centroid[0])) % 360
    s = int(((ang - 30) % 360) // 60)
    k = s // 2
    th = np.radians(-120 * k)
    c, sn = np.cos(th), np.sin(th)
    q = np.asarray(p, float) @ np.array([[c, -sn], [sn, c]]).T
    if s % 2 == 0:
        q[:, 0] = -q[:, 0]
    return np.stack([q[:, 1], -q[:, 0]], 1)


def rounded(verts, trims, n=SAMPLES):
    """Closed outline of a triangle whose corners are cut back by `trims` and replaced by cubic Beziers."""
    pts = []
    m = len(verts)
    for i in range(m):
        v = np.asarray(verts[i], float)
        a = np.asarray(verts[i - 1], float)
        b = np.asarray(verts[(i + 1) % m], float)
        u1 = (a - v) / np.linalg.norm(a - v)
        u2 = (b - v) / np.linalg.norm(b - v)
        t = trims[i]
        p0, p3 = v + u1 * t, v + u2 * t
        # handles: from each end towards the corner by K of the trim
        p1 = p0 + (v - p0) * K
        p2 = p3 + (v - p3) * K
        for s in np.linspace(0, 1, n):
            pts.append((1 - s) ** 3 * p0 + 3 * (1 - s) ** 2 * s * p1 + 3 * (1 - s) * s ** 2 * p2 + s ** 3 * p3)
    return np.array(pts)


def mask(poly, centre=(0.0, 0.0)):
    m = np.zeros((G, G), np.uint8)
    pts = np.int32(np.round((np.asarray(poly) - centre) * SC + G / 2))
    cv2.fillPoly(m, [pts], 1)
    return m


def iou(a, b):
    return (a & b).sum() / max(1, (a | b).sum())


def centroid(poly):
    x, y = poly[:, 0], poly[:, 1]
    x1, y1 = np.roll(x, -1), np.roll(y, -1)
    cr = x * y1 - x1 * y
    area = cr.sum() / 2
    return np.array([((x + x1) * cr).sum() / (6 * area), ((y + y1) * cr).sum() / (6 * area)])


wings, caps = [], []
for name in names:
    for c in load(name):
        r = np.hypot(*c['centroid'])
        if 0.18 < r < 0.45 and 0.05 < c['area'] < 0.1:
            wings.append(to_local(c['contour'], c['centroid']))
        elif r < 0.04 and c['area'] < 0.03:
            caps.append(np.asarray(c['contour']))
print('traced wings', len(wings), 'caps', len(caps))

# ---- wings: drop the bad segmentations (IoU to the median mask < 0.85), then fit
cen = np.mean([centroid(w) for w in wings], 0)
masks = [mask(w, cen) for w in wings]
med = (np.mean(masks, 0) >= 0.5).astype(np.uint8)
keep = [i for i, m in enumerate(masks) if iou(m, med) >= 0.85]
print('wings kept', len(keep), 'of', len(wings), 'ious', np.round([iou(m, med) for m in masks], 2))
masks = [masks[i] for i in keep]
med = (np.mean(masks, 0) >= 0.5).astype(np.uint8)
ys, xs = np.nonzero(med)
ext = np.array([(xs.min() - G / 2) / SC, (ys.min() - G / 2) / SC, (xs.max() - G / 2) / SC, (ys.max() - G / 2) / SC]) + np.array([cen[0], cen[1], cen[0], cen[1]])
print('median wing extent (x0 y0 x1 y1)', ext.round(3))


def wing_poly(p):
    verts = [p[0:2], p[2:4], p[4:6]]
    return rounded(verts, np.abs(p[6:9]))


def wing_cost(p):
    poly = wing_poly(p)
    m = mask(poly, cen)
    return -np.mean([iou(m, k) for k in masks])


# start: the bounding triangle of the median mask
cnt, _ = cv2.findContours(med, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c0 = max(cnt, key=cv2.contourArea)[:, 0, :].astype(float)
tri = cv2.minEnclosingTriangle(c0.astype(np.float32))[1].reshape(-1, 2)
tri = (tri - G / 2) / SC + cen
p0 = np.concatenate([tri.ravel(), [0.05, 0.05, 0.05]])
best = None
for trial in range(6):
    start = p0 + np.random.RandomState(trial).normal(0, 0.01, 9) * (trial > 0)
    r = minimize(wing_cost, start, method='Nelder-Mead', options={'maxiter': 2500, 'xatol': 1e-4, 'fatol': 1e-6})
    if best is None or r.fun < best.fun:
        best = r
pw = best.x.copy()
# The wing is the triangle bounded by three lines. Their positions come from measurements of the photos rather than
# from the mask fit (the masks are shaded darker at the edges):
#  1. the channel across the tip axis is 0.043 of the face radius wide: each wing's side is 0.0215 from the axis;
#  2. the channel towards the edge midpoint tapers: half-width 0.012 at 0.1 and 0.004 at 0.5 along the line;
#  3. the base side lies one hairline from the blade's base line (foot -> edge midpoint).
BLADE_FOOT = 0.38
HAIR_RF = 0.0075 / 2   # half of the gap between a blade and its wing (0.012 model units = 0.0073 face radii)
c60, s60 = np.cos(np.pi / 3), np.sin(np.pi / 3)


def line_through(p, q):
    d = (q - p) / np.linalg.norm(q - p)
    n = np.array([-d[1], d[0]])
    return n, float(n @ p)           # n . x = c


def meet(l1, l2):
    return np.linalg.solve(np.array([l1[0], l2[0]]), np.array([l1[1], l2[1]]))


r_dir = np.array([c60, s60])
n_in = np.array([s60, -c60])         # from the edge-midpoint line into the wing
L_AB = (np.array([0.0, 1.0]), 0.0215)
L_BC = line_through(0.1 * r_dir + 0.012 * n_in, 0.5 * r_dir + 0.004 * n_in)
P = np.array([BLADE_FOOT, 0.0])
Mm = 0.5 * r_dir
nPM, cPM = line_through(P, Mm)
if nPM @ np.zeros(2) - cPM > 0:      # make n point away from the face centre
    nPM, cPM = -nPM, -cPM
L_AC = (nPM, cPM - HAIR_RF)          # one half-gap towards the centre of the blade's base line
Aa, Cc, Bb = meet(L_AB, L_AC), meet(L_BC, L_AC), meet(L_AB, L_BC)
pw[0:2], pw[2:4], pw[4:6] = Aa, Bb, Cc
print('wing triangle', Aa.round(4), Bb.round(4), Cc.round(4))
# keep the apex clear of the cap: cut the apex back so the rounded wing stays 0.01 outside the cap
# ---- cap: equilateral triangle pointing along +90 deg with circumradius R and one trim
capm = []
for c in caps:
    cc = centroid(c)
    capm.append((c - cc))
# the cap triangle's corners point at the tips (90, 210, 330 deg) in the canonical frame (tip up)


def cap_poly(p):
    R, t = p
    ang = np.radians([90, 210, 330])
    verts = [np.array([R * np.cos(a), R * np.sin(a)]) for a in ang]
    return rounded(verts, [abs(t)] * 3)


capmasks = [mask(c) for c in capm]


def cap_cost(p):
    m = mask(cap_poly(p))
    return -np.mean([iou(m, k) for k in capmasks])


rc = minimize(cap_cost, [0.12, 0.05], method='Nelder-Mead', options={'xatol': 1e-4, 'fatol': 1e-6})
print('cap mean IoU', -rc.fun, 'R', rc.x[0].round(4), 'trim', abs(rc.x[1]).round(4))

# ---- keep the wings' inner ends clear of the cap (the photos show a gap of about 0.01 face radii)
CLEAR = 0.010
capr = cap_poly(rc.x)
cap_dense = rounded([np.array([rc.x[0] * np.cos(a), rc.x[0] * np.sin(a)]) for a in np.radians([0, 120, 240])], [abs(rc.x[1])] * 3, 60)
cap_loc = capr  # cap corners point at the tips: in a wing's local frame one corner is on +x, which is how cap_poly is built
for k in range(60):
    wp = rounded([pw[0:2], pw[2:4], pw[4:6]], np.abs(pw[6:9]), 60)
    d = np.min(np.linalg.norm(wp[:, None, :] - cap_dense[None, :, :], axis=2))
    if d >= CLEAR:
        break
    pw[2] += 0.004                     # move the apex out along the tip axis
    pw[6:9] = pw[6:9]
print('apex moved to x =', round(float(pw[2]), 4), 'clearance to the cap', round(float(d), 4))

# ---- write
def f5(a):
    return '[' + ', '.join(f'{x:.5f}' for x in a) + ']'

ts = f'''/**
 * Smooth piece outlines, fitted to traced photos by tools/discrete-pyraminx/fit_outlines.py. Do not edit by hand.
 *
 * Each outline is a triangle whose corners are cut back by a trim and replaced by a cubic Bezier curve (a
 * polynomial, smooth where it joins the straight sides). Lengths are fractions of a face's circumradius.
 * Wing: the local frame has x towards the tip of the wing's half edge and y towards the edge midpoint, origin at the face centre.
 * Cap: corners point at the three tips, circumradius CAP_R, centred on the face centre.
 */
export const WING_VERTS: readonly (readonly [number, number])[] = [[{pw[0]:.5f}, {pw[1]:.5f}], [{pw[2]:.5f}, {pw[3]:.5f}], [{pw[4]:.5f}, {pw[5]:.5f}]];
export const WING_TRIMS: readonly number[] = {f5(np.abs(pw[6:9]))};
export const CAP_R = {rc.x[0]:.5f};
export const CAP_TRIM = {abs(rc.x[1]):.5f};
/** Handle length of the corner curves, as a fraction of the trim; points per corner. */
export const CORNER_K = {K};
export const CORNER_SAMPLES = {SAMPLES};
'''
open('src/discretepyraminx/outlines.ts', 'w').write(ts)

vis = np.full((G, G, 3), 255, np.uint8)
for w in wings:
    cv2.polylines(vis, [np.int32((w - cen) * SC + G / 2)], True, (190, 190, 190), 1)
cv2.polylines(vis, [np.int32((wing_poly(pw) - cen) * SC + G / 2)], True, (0, 0, 220), 2)
open(f'{OUT}/wing_cen.txt', 'w').write(repr(cen.tolist()))
cv2.imwrite(f'{OUT}/outline_fit.png', vis)
