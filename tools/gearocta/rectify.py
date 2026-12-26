"""Rectify photo faces onto one canonical triangle (corner A at the top, B left, C right; ccw from outside)."""
import json, os, sys
import numpy as np, cv2
from pose import V, PH, OUT, proj
S, M = 900, 40            # side of the square, margin
H = (S - 2 * M) * np.sqrt(3) / 2
TRI = np.array([[S / 2, M], [M, M + H], [S - M, M + H]])     # px of A, B, C
FACES = {'GearOctahedronPhoto': ['xyz', 'xzY', 'xYZ', 'xZy'], 'jaap': ['zYx', 'xYZ', 'YXZ', 'zXY'], 'jr272': ['xyz', 'xZy'], 'jr320': ['xyz', 'xzY']}
def tag(face): return ''.join(c if c.islower() else 'n' + c.lower() for c in face)   # Windows file names ignore case
def grid(face):
    A, B, C = (np.array(V[k], float) for k in face)
    n = np.cross(B - A, C - A); assert n @ A > 0, face
    v, u = np.mgrid[0:S, 0:S].astype(float)
    T = np.vstack([TRI.T, np.ones(3)]); bary = np.linalg.solve(T, np.vstack([u.ravel(), v.ravel(), np.ones(S * S)]))
    return bary.T @ np.vstack([A, B, C])
def rectify(name, face, p, c, img=None):
    im = cv2.imread(f'{PH}/{name}.jpg') if img is None else img
    q = proj(p, grid(face)) + c
    m = q.reshape(S, S, 2).astype(np.float32)
    return cv2.remap(im, m[..., 0], m[..., 1], cv2.INTER_CUBIC, borderValue=(255, 0, 255))
if __name__ == '__main__':
    P = json.load(open(f'{OUT}/{sys.argv[1] if len(sys.argv) > 1 else "poses0.json"}'))
    row = []
    for n, fs in FACES.items():
        for f in fs:
            r = rectify(n, f, P[n]['p'], np.array(P[n]['c'])); cv2.putText(r, f'{n[:6]} {f}', (5, 40), 0, 1.2, (0, 0, 255), 3)
            cv2.imwrite(f'{OUT}/rect_{n}_{tag(f)}.png', r); row.append(cv2.resize(r, (420, 420), interpolation=cv2.INTER_AREA))
    cv2.imwrite(f'{OUT}/rects.png', np.vstack([np.hstack(row[i:i + 4]) for i in range(0, 12, 4)]))
