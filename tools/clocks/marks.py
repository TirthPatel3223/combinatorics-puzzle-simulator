"""Angles of the red marks on the pins of the scrambled photos, and which step between stops fits them best (the tooth count of a pin's gear)."""
import sys; sys.path.insert(0, 'tools/clocks')
from fit import *
for name in ('cube4you-4x4-uni-wheel-clock', 'cube4you-hexagram-37-clock'):
    r = fit(name, PHOTOS[name][0]); D = np.array(L[name]['dials']); P = np.array(L[name]['pins']); T = 220; w = .22; s = T / 2 / w
    def mark(p, w, cap_r):
        s = T / 2 / w
        M = r['H'] @ np.array([[1 / s, 0, p[0] - w], [0, -1 / s, p[1] + w], [0, 0, 1.]])
        f = cv2.warpPerspective(r['im'].astype(np.uint8), M, (T, T), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC).astype(float)
        red = (f[..., 0] - np.maximum(f[..., 1], f[..., 2])) > 30
        lab, n = ndimage.label(red)
        if not n: return None
        sizes = ndimage.sum(red, lab, range(1, n + 1)); com = ndimage.center_of_mass(red, lab, range(1, n + 1))
        score = [z if np.hypot(c[0] - T / 2, c[1] - T / 2) < cap_r * s else 0 for z, c in zip(sizes, com)]
        m = lab == int(np.argmax(score)) + 1
        y, x = np.nonzero(m); q = np.c_[x, -y].astype(float); c = q.mean(0); _, _, v = np.linalg.svd(q - c, full_matrices=False)
        purple = (np.linalg.norm(f - r['dial'], axis=2) < 70) | m
        lab, n = ndimage.label(ndimage.binary_opening(purple, iterations=6)); k = lab[int(-c[1]), int(c[0])] or 1
        yy, xx = np.nonzero(lab == k); cap = np.array([xx.mean(), -yy.mean()])
        d = v[0] * np.sign(v[0] @ (c - cap))
        return np.degrees(np.arctan2(*d)) % 360
    a = np.array([x for x in (mark(p, .22, .2) for p in P) if x is not None])
    print(name, len(a), np.sort(a).round().astype(int).tolist())
    for n in range(4, 17): print(f'  {n:2d} teeth, {360 / n:5.1f}: agreement {abs(np.exp(1j * np.radians(a) * n).mean()):.2f} offset {np.degrees(np.angle(np.exp(1j * np.radians(a) * n).mean())) / n:.1f}')
