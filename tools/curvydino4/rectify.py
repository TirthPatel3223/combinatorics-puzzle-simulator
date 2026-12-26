"""Straighten the front face of a photo (for looking at, and for start values). python tools/curvydino4/rectify.py"""
from model import *
S = 900
def rectify(name, S=S):
    fn, px, _, face = PHOTOS[name]; im = cv2.imread(P + fn); c = corners(face); n = F[face]
    v = c.sum(0) - 5 * n; j = 0; y = c[0] - n; y /= np.linalg.norm(y); x = np.cross(y, n)
    q = np.stack([(c - n) @ x, (c - n) @ y], 1); s = S * .5 / .72
    dst = np.stack([S / 2 + s * q[:, 0], S / 2 - s * q[:, 1]], 1)
    H, _ = cv2.findHomography(np.array(px[:5], float), dst); return cv2.warpPerspective(im, H, (S, S), flags=cv2.INTER_CUBIC), s, H, q
if __name__ == '__main__':
    out = []
    for n in list(PHOTOS)[:2]:
        a, s, H, q = rectify(n); print(np.hypot(*q.T)); out.append(a)
    cv2.imwrite(OUT + 'rect.png', np.hstack(out))
