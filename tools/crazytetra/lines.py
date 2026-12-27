"""Groove lines of the crazy tetrahedra as circles in space, and the photos' groove pixels. Frame: a face's ball-shaped side
is 1 from the centre in its middle; y up, face F to the front (+z side), then R, L and D as in src/tetra/directions.ts."""
import numpy as np, cv2
def skeletonize(m):
    """Zhang and Suen's thinning."""
    I = np.pad(m.astype(np.uint8), 1)
    while True:
        gone = 0
        for step in (0, 1):
            n = [np.roll(I, s, (0, 1)) for s in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]; B = sum(q.astype(int) for q in n); T = sum(((n[k] == 0) & (n[(k + 1) % 8] == 1)).astype(int) for k in range(8)); a, b, c, d = n[0], n[2], n[4], n[6]
            off = (I == 1) & (B >= 2) & (B <= 6) & (T == 1) & ((a & b & c) == 0 if not step else (a & b & d) == 0) & ((b & c & d) == 0 if not step else (a & c & d) == 0); gone += off.sum(); I[off] = 0
        if not gone: return I[1:-1, 1:-1] > 0
S = np.sqrt
V = np.array([[0, 1, 0], [-S(6) / 3, -1 / 3, S(2) / 3], [S(6) / 3, -1 / 3, S(2) / 3], [0, -1 / 3, -2 * S(2) / 3]])  # U L R B
N = -V  # faces opposite U L R B: D R L F
def on_circle(c, a, r, n=160):
    a = a / np.linalg.norm(a); u = np.cross(a, [1, 0, 0] if abs(a[0]) < .8 else [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(a, u); t = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
    return c + r * (np.cos(t) * u + np.sin(t) * w)
def groove(i, j, R, h, k, b=0.):
    """Where the cut round axis j, at height h + k x (distance from the axis) + b x (distance squared), meets the ball of face i: found by Newton steps along the face."""
    m = N[j] - (N[j] @ N[i]) * N[i]; m /= np.linalg.norm(m); u = np.linspace(-1.75, 1.75, 90)[:, None]; w = np.cross(N[i], m); t = np.zeros((90, 1))
    def at(t): q = t * m + u * w; r = np.maximum(R * R - (q * q).sum(1, keepdims=True), 1e-6); return q + (1 - R + np.sqrt(r)) * N[i]
    def off(t): P = at(t); z = P @ N[j]; q = np.maximum((P * P).sum(1) - z * z, 1e-9); return (z - h - k * np.sqrt(q) - b * q)[:, None]
    for _ in range(5): f = off(t); t = np.clip(t - f * 1e-4 / np.where(np.abs(off(t + 1e-4) - f) < 1e-7, 1e-7, off(t + 1e-4) - f), -1.8, 1.8)
    P = at(t); return P[np.abs(off(t)[:, 0]) < 1e-3]
def curves(R, h, k, b, rs, skip=()):
    """Points on every groove and edge: list of (points, faces they lie on)."""
    C = N * (1 - R); inside = lambda P, own: np.all([np.linalg.norm(P - C[q], axis=1) < R + 1e-6 for q in range(4) if q not in own], 0); out = []
    for i in range(4):
        for j in range(4):
            if j == i: continue
            P = groove(i, j, R, h, k, b); out.append((P[inside(P, (i,))], (i,), 'line'))
            if j > i: D = C[j] - C[i]; L = np.linalg.norm(D); P = on_circle((C[i] + C[j]) / 2, D, np.sqrt(R * R - L * L / 4), int(110 * R)); out.append((P[inside(P, (i, j))], (i, j), 'edge'))
        if i in skip: continue
        for r in rs: z = 1 - R + np.sqrt(R * R - r * r); P = on_circle(z * N[i], N[i], r, 110); out.append((P[inside(P, (i,))], (i,), 'ring'))
    return out, C
def rot(v):
    t = np.linalg.norm(v)
    if t < 1e-12: return np.eye(3)
    k = v / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def project(P, cam, size):
    """cam: rotation vector, shift, log distance, log focal length; in shares of the picture's width."""
    w, h = size; Q = P @ rot(np.array(cam[:3])).T; d = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * w
    return np.c_[w / 2 + f * (Q[:, 0] / d + cam[3]), h / 2 - f * (Q[:, 1] / d + cam[4])], Q
def seen(cam, geo, size, skip=(), limit=.06):
    out, C = curves(*geo, skip); R = rot(np.array(cam[:3])); eye = R.T @ [0, 0, np.exp(cam[5])]; pts = []
    for P, own, kind in out:
        if not len(P): continue
        vis = np.zeros(len(P), bool)
        for i in own: n = P - C[i]; e = eye - P; vis |= (n * e).sum(1) / np.linalg.norm(n, axis=1) / np.linalg.norm(e, axis=1) > (limit if kind != 'edge' else 0)
        pts.append(project(P[vis], cam, size)[0])
    return np.vstack(pts)
def grooves(im, kind, crop=None):
    """Groove pixels of a photo. kind: 'pale' thin dark lines on plain plastic; 'pink', 'dark' = the middle of the plastic between stickers."""
    if kind == 'edges':
        g = cv2.bilateralFilter(im, 9, 30, 5); m = np.zeros(im.shape[:2], bool)
        for q in cv2.split(cv2.cvtColor(g, cv2.COLOR_BGR2LAB)): m |= cv2.Canny(q, 25, 60) > 0
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0; body = np.ones(im.shape[:2])
    elif kind == 'pale':
        L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); g = cv2.GaussianBlur(L[..., 0], (0, 0), .8); hat = sum(cv2.morphologyEx(cv2.GaussianBlur(L[..., q], (0, 0), .8), op, np.ones((9, 9))).astype(float) for q in range(3) for op in (cv2.MORPH_BLACKHAT,)); m = hat > 9
        lab = L.astype(int); back = (np.abs(lab - [250, 128, 128]).sum(2) < 14).astype(np.uint8); n, l, s, _ = cv2.connectedComponentsWithStats(back, connectivity=4); bg = np.isin(l, [q for q in range(1, n) if s[q, 0] == 0 or s[q, 1] == 0]); body = ~bg
    else:
        hsv = cv2.cvtColor(cv2.bilateralFilter(im, 7, 40, 5), cv2.COLOR_BGR2HSV).astype(int); H, Sa, Va = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        if kind == 'pink': m = (H > 160) & (H < 177) & (Sa > 100) & (Va > 60); body = (Sa > 70) & (Va > 40)
        else: m = (Va < 90); body = m | (Sa > 90)
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))) > 0
    body = cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))); n, l, s, _ = cv2.connectedComponentsWithStats(body)
    if crop is not None: body[:] = 0; cv2.fillPoly(body, [np.array(crop, int)], 1)
    elif n > 1: body = (l == 1 + np.argmax(s[1:, 4])).astype(np.uint8)
    cs, _ = cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); body[:] = 0; c = max(cs, key=cv2.contourArea); cv2.drawContours(body, [c], -1, 1, -1)
    m &= body > 0; sk = skeletonize(m); keep = cv2.erode(body, np.ones((7, 7))) > 0; sk &= keep; n, l, s, _ = cv2.connectedComponentsWithStats(sk.astype(np.uint8), connectivity=8); sk &= s[l, 4] >= 12
    return np.argwhere(sk)[:, ::-1].astype(float), c[:, 0].astype(float), body
