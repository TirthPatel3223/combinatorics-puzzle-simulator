"""Shared by dual_fit.py and dual_layover.py. The Dual Octahedron is stickerless: there is no black plastic to
mask, so photos are compared by their lines (seams, colour borders, outline).

Camera: rotation (3), centre x, y, pixels per unit, 1/distance, and how far off the photo's axis the puzzle
stands (2). It is found from the octahedron's own corners (photos/dual.json), which do not depend on the cuts."""
import os, json, math, sys
import numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import proto

HERE = os.path.dirname(os.path.abspath(__file__))
PHOTOS = json.load(open(f'{HERE}/photos/dual.json'))
CORNER_AT = dict(U=(0, 1, 0), D=(0, -1, 0), F=(0, 0, 1), B=(0, 0, -1), R=(1, 0, 0), L=(-1, 0, 0))
WIDTH = 700   # every crop is brought to this width

def load(name):
    p = PHOTOS[name]; img = cv2.imread('dev-assets/octa6/' + p['file']); H, W = img.shape[:2]; c = p['crop']
    x0, y0 = int(c[0] * W), int(c[1] * H); img = img[y0:int(c[3] * H), x0:int(c[2] * W)]
    s = WIDTH / img.shape[1]; img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    picks = {k: ((v[0] - x0) * s, (v[1] - y0) * s) for k, v in p['picks'].items()}
    return p, img, picks

def project(P, c):
    Q = np.asarray(P) @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w], 1), w

def camera_from_picks(picks, tries=60, seed=2):
    names = list(picks); P = np.array([CORNER_AT[n] for n in names], float); t = np.array([picks[n] for n in names])
    rng = np.random.default_rng(seed); c2 = t.mean(0); size = np.ptp(t, axis=0).max() / 2; best = None
    def res(c):
        q, _ = project(P, c); return np.concatenate([(q - t).ravel(), [200 * (c[6] - .12), 40 * c[7], 40 * c[8]]])
    for _ in range(tries):
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * math.acos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * a * (1 if q[0] > 0 else -1)
        r = least_squares(res, [*v, *c2, size, .12, 0, 0], x_scale=[.3, .3, .3, 30, 30, 30, .1, .2, .2], max_nfev=200)
        if best is None or r.cost < best.cost: best = r
    x = best.x; q, _ = project(P, x)
    return x, float(np.sqrt(((q - t) ** 2).sum(1).mean()))

def rotation(axis, degrees):
    k = np.array(axis, float); k /= np.linalg.norm(k); a = math.radians(degrees)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K

def cut_faces(d, turn=None):
    """Faces of all outer pieces: (label, outer face index or None, 3D polygon). Internal faces share label 1."""
    solid = proto.planes(proto.CORNER, 1)
    out = []; label = 1
    for cell in proto.cells(solid, proto.planes(proto.FACE, d)):
        if all(t is None for t, _ in cell): continue
        centre = np.mean([v for _, q in cell for v in q], 0); M = np.eye(3)
        if turn and centre @ np.array(CORNER_AT[turn['axis']], float) > d: M = rotation(CORNER_AT[turn['axis']], turn['degrees'])
        for t, q in cell:
            # Unturned, the faces inside the puzzle are never seen.
            if t is None and not turn: continue
            label += 1
            q = np.array(q) @ M.T
            # Wound anticlockwise seen from outside the piece, so that faces turned away can be left out.
            if np.cross(q[1] - q[0], q[2] - q[1]) @ (q.mean(0) - M @ centre) < 0: q = q[::-1]
            out.append((1 if t is None else label, t, q))
    return out

def zbuffer(faces, cam, shape):
    """Label and nearness (1/camera depth, up to a factor) of what is seen at every pixel."""
    lab = np.zeros(shape, np.int32); near = np.full(shape, -1e9)
    for l, _, q in faces:
        pts, w = project(q, cam)
        d = pts - pts[0]
        # y runs down the screen: a face towards the camera has a negative area here.
        if np.sum(d[:, 0] * np.roll(d[:, 1], -1) - np.roll(d[:, 0], -1) * d[:, 1]) >= 0: continue
        x0, y0 = np.floor(pts.min(0)).astype(int) - 1; x1, y1 = np.ceil(pts.max(0)).astype(int) + 2
        x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(shape[1], x1), min(shape[0], y1)
        if x1 <= x0 or y1 <= y0: continue
        A = np.c_[pts, np.ones(len(pts))]; plane = np.linalg.lstsq(A, w, rcond=None)[0]
        m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillConvexPoly(m, np.round((pts - [x0, y0]) * 16).astype(np.int32), 1, cv2.LINE_8, 4)
        z = plane[0] * np.arange(x0, x1)[None, :] + plane[1] * np.arange(y0, y1)[:, None] + plane[2]
        hit = (m > 0) & (z > near[y0:y1, x0:x1] + 1e-12)
        near[y0:y1, x0:x1][hit] = z[hit]; lab[y0:y1, x0:x1][hit] = l
    return lab, near

def boundaries(lab):
    """Pixels where what is seen changes."""
    b = np.zeros(lab.shape, bool)
    d = lab[1:] != lab[:-1]; b[1:] |= d
    d = lab[:, 1:] != lab[:, :-1]; b[:, 1:] |= d
    return b

def photo_edges(img, low=15, high=40):
    """Lines of the photo: Canny edges on every colour channel and on both colour axes of Lab. The thresholds
    are low because a seam on a red face is faint."""
    soft = cv2.bilateralFilter(img, 5, 30, 3); lab = cv2.cvtColor(soft, cv2.COLOR_BGR2LAB)
    e = np.zeros(img.shape[:2], np.uint8)
    for i in range(3): e |= cv2.Canny(soft[..., i], low, high, L2gradient=True) | cv2.Canny(lab[..., i], low, high, L2gradient=True)
    return e > 0

def inside(picks_cam, shape, shrink=0, turn=None):
    """The puzzle's own silhouette, from the camera and the six corners alone; with a turned layer, the
    silhouette of the octahedron turned as far goes with it."""
    corners = np.array(list(CORNER_AT.values()), float)
    m = np.zeros(shape, np.uint8)
    for M in [np.eye(3)] + ([rotation(CORNER_AT[turn['axis']], turn['degrees'])] if turn else []):
        pts, _ = project(corners @ M.T, picks_cam)
        cv2.fillConvexPoly(m, cv2.convexHull(pts.astype(np.float32)).astype(np.int32), 1)
    if shrink > 0: m = cv2.erode(m, np.ones((2 * shrink + 1,) * 2, np.uint8))
    elif shrink < 0: m = cv2.dilate(m, np.ones((-2 * shrink + 1,) * 2, np.uint8))
    return m > 0
