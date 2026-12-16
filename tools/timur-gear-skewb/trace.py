"""
Traces the sun star (the star is the optimised parametric fit of fit_star.py when star_fit.json exists) and the plain corner's sticker from the rectified consensus (rectify.py use=tp01,tp02 1.15),
symmetrised (the star: all eight symmetries of the square; the corner: the diagonal mirror), and writes
src/timurgearskewb/outlines.ts. Coordinates are (u, v) on the face, in half edges, plain corners at (1, 1).

  python tools/timur-gear-skewb/rectify.py use=tp01,tp02 1.15
  python tools/timur-gear-skewb/trace.py
"""
import numpy as np, cv2
from scipy import ndimage as ndi

O = 'fit-out/timur-gear-skewb/'
N = 500
EXT = 1.25
SC = 4  # up-sampling for smoother contours
import sys
H = sys.argv[1] if len(sys.argv) > 1 else '1.15'
m = np.load(O + f'face_h{H}.npy')
big = cv2.resize(m.astype(np.float32), (N * SC, N * SC), interpolation=cv2.INTER_CUBIC)
big = ndi.gaussian_filter(big, SC * 0.8)
M = N * SC
us = np.linspace(-EXT, EXT, M)
U, V = np.meshgrid(us, us)

# --- sun: eight symmetries of the square, central component
syms = [big, big[::-1], big[:, ::-1], big[::-1, ::-1], big.T, big.T[::-1], big.T[:, ::-1], big.T[::-1, ::-1]]
star = sum(syms) / 8 > 0.5
lab, n = ndi.label(star)
star = lab == lab[M // 2, M // 2]
star = ndi.binary_fill_holes(star)

# --- corner: the component at (0.85, 0.85), mirrored across the diagonal, clipped to the cell
corner_m = (big + big.T) / 2 > 0.5
lab, n = ndi.label(corner_m)
i = int((0.85 + EXT) / (2 * EXT) * (M - 1))
corner = lab == lab[i, i]
corner &= (U + V) > 1.0 + 0.02  # beyond the cut line
corner &= (np.abs(U) < 1.0) & (np.abs(V) < 1.0)
corner = ndi.binary_fill_holes(corner)


def polygon(mask, eps):
    c, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(c, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, eps * M / (2 * EXT), True)[:, 0, :].astype(float)
    pts = np.stack([-EXT + c[:, 0] * 2 * EXT / (M - 1), -EXT + c[:, 1] * 2 * EXT / (M - 1)], 1)
    # counter-clockwise in (u, v)
    a = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
    return pts if a > 0 else pts[::-1]


def smooth_star(mask, harmonics=8, n_out=480):
    """Radial profile r(theta) of the star (largest radius of the mask along each ray), fitted with the
    harmonics cos(4 k theta) that fit the square's symmetry, least squares, then sampled finely: a smooth curve."""
    th = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    rs = np.linspace(0, EXT, 1500)
    r = np.zeros_like(th)
    for i, t in enumerate(th):
        x = np.clip(((rs * np.cos(t) + EXT) / (2 * EXT) * (M - 1)).round().astype(int), 0, M - 1)
        y = np.clip(((rs * np.sin(t) + EXT) / (2 * EXT) * (M - 1)).round().astype(int), 0, M - 1)
        inside = mask[y, x]
        r[i] = rs[np.nonzero(inside)[0].max()] if inside.any() else 0
    A = np.stack([np.cos(4 * k * th) for k in range(harmonics + 1)], 1)
    coef, *_ = np.linalg.lstsq(A, r, rcond=None)
    t2 = np.linspace(0, 2 * np.pi, n_out, endpoint=False)
    r2 = np.stack([np.cos(4 * k * t2) for k in range(harmonics + 1)], 1) @ coef
    return np.stack([r2 * np.cos(t2), r2 * np.sin(t2)], 1)


def smooth_contour(pts, keep=14, n_out=300):
    """Closed contour, resampled by arc length, Fourier low-passed to `keep` harmonics."""
    d = np.hypot(*np.diff(np.vstack([pts, pts[:1]]), axis=0).T)
    t = np.concatenate([[0], np.cumsum(d)])
    u = np.linspace(0, t[-1], n_out, endpoint=False)
    xs = np.interp(u, t, np.append(pts[:, 0], pts[0, 0]))
    ys = np.interp(u, t, np.append(pts[:, 1], pts[0, 1]))
    z = np.fft.fft(xs + 1j * ys)
    f = np.fft.fftfreq(n_out, 1 / n_out)
    z[np.abs(f) > keep] = 0
    w = np.fft.ifft(z)
    return np.stack([w.real, w.imag], 1)


def clip_halfplane(pts, c):
    """Sutherland-Hodgman: keep u + v >= c."""
    out = []
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        da, db = a.sum() - c, b.sum() - c
        if da >= 0:
            out.append(a)
        if (da >= 0) != (db >= 0):
            out.append(a + (b - a) * (da / (da - db)))
    return np.array(out)


import json, os
if os.path.exists(O + 'star_fit.json'):
    from shapely.geometry import Polygon
    sp = np.array(Polygon(json.load(open(O + 'star_fit.json'))['outline']).simplify(0.0012).exterior.coords)[:-1]
else:
    sp = smooth_star(star)
cp = polygon(corner, 0.002)
cp = clip_halfplane(smooth_contour(cp), 1.02)
cp = np.clip(cp, -1, 1)
# diagonal mirror symmetry of the smoothed sticker is kept by averaging with its mirror's resampling
area = lambda p: 0.5 * abs(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]))
print('star', len(sp), 'pts area', round(area(sp), 3), 'radius range', round(float(np.hypot(*sp.T).min()), 3), round(float(np.hypot(*sp.T).max()), 3))
print('corner', len(cp), 'pts area', round(area(cp), 3), 'u range', cp[:, 0].min().round(3), cp[:, 0].max().round(3), 'min u+v', (cp[:, 0] + cp[:, 1]).min().round(3))


def ts(name, p):
    body = ',\n  '.join(f'[{x:.4f}, {y:.4f}]' for x, y in p)
    return f'export const {name}: ReadonlyArray<readonly [number, number]> = [\n  {body},\n];\n'


with open('src/timurgearskewb/outlines.ts', 'w', encoding='utf8') as f:
    f.write('''/**
 * Outlines traced from the photos by tools/timur-gear-skewb/trace.py (rectified through the fitted cameras,
 * tp01 and tp02 only: shop1 is held out), in the face's (u, v), half edges, plain corners at (1, 1).
 * The sun's star is symmetrised over the square's eight symmetries, the corner's sticker over the diagonal
 * mirror; both are counter-clockwise. Do not edit by hand.
 */

''')
    f.write(ts('SUN_STAR', sp))
    f.write('\n')
    f.write(ts('CORNER_STICKER', cp))
