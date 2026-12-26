"""Fix the face scale: a 3D camera fitted to frames that show the centre decagons of 2-3 faces.

The spacing of the face centres is known from the dodecahedron, so the decagon size (in face
apothems) follows from the camera fit with no assumption about the plastic rim.

Run from the repo root:  python tools/sunminx/fit_depth.py
"""
import cv2
import numpy as np
from scipy.optimize import least_squares

PHOTOS = 'dev-assets/sunminx/photos/yt-1NPktGcZvLo-%s.jpg'
# seed pixel on each centre sticker; only fully visible ones
SEEDS = {
    'w560': [(985, 345), (740, 570), (1010, 715)],
    'r464': [(750, 370), (1055, 640)],
    'p536': [(765, 160), (480, 330)],
    'o1014': [(630, 300), (1170, 620)],
}
CENTRE = np.array([699.5, 393.5])   # video centre in screenshot pixels
PHI = (1 + 5 ** 0.5) / 2
APOTHEM = PHI - 1                   # of a face, for inradius 1

V = []
for s1 in (1, -1):
    for s2 in (1, -1):
        V += [(0, s1, s2 * PHI), (s1, s2 * PHI, 0), (s2 * PHI, 0, s1)]
N = np.array(V, float)
N /= np.linalg.norm(N, axis=1)[:, None]
NEIGHBOURS = {i: [j for j in range(12) if abs(N[i] @ N[j] - 5 ** -0.5) < 1e-6] for i in range(12)}


def decagon(face, inradius):
    """Ten corners of the centre decagon of a face; inradius in face apothems."""
    n = N[face]
    u = N[NEIGHBOURS[face][0]] - 5 ** -0.5 * n
    u /= np.linalg.norm(u)
    w = np.cross(n, u)
    a = np.radians(18 + 36 * np.arange(10))
    rad = inradius * APOTHEM / np.cos(np.pi / 10)
    return n + rad * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w)


def hull_of(img, seed):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    x, y = seed
    ref = np.median(lab[y - 6:y + 6, x - 6:x + 6].reshape(-1, 3), axis=0)
    dist = np.sqrt((((lab - ref) * [0.45, 1, 1]) ** 2).sum(axis=2))
    m = ((dist < 22) & (lab[:, :, 0] > 0.6 * ref[0])).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    _, labels = cv2.connectedComponents(m)
    comp = (labels == labels[y, x]).astype(np.uint8)
    cs, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    hull = cv2.convexHull(max(cs, key=cv2.contourArea))[:, 0].astype(float)
    # resample the outline evenly so every side weighs the same
    closed = np.vstack([hull, hull[:1]])
    seg = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    t = np.concatenate([[0], np.cumsum(seg)])
    s = np.linspace(0, t[-1], 80, endpoint=False)
    return np.stack([np.interp(s, t, closed[:, 0]), np.interp(s, t, closed[:, 1])], 1)


def project(pts, rvec, tvec, f):
    R = cv2.Rodrigues(rvec)[0]
    c = pts @ R.T + tvec
    return f * c[:, :2] / c[:, 2:] + CENTRE


def outline_distance(pts, poly):
    a, b = poly, np.roll(poly, -1, axis=0)
    d = b - a
    t = np.clip(((pts[:, None] - a) * d).sum(-1) / (d * d).sum(-1), 0, 1)
    return np.linalg.norm(pts[:, None] - (a + t[..., None] * d), axis=-1).min(axis=1)


def initial_pose(hulls, faces_seen):
    """Look at face 0 from the front, then spin until the other centres line up."""
    best = None
    main = hulls[0].mean(0)
    size = np.sqrt(cv2.contourArea(hulls[0].astype(np.float32)))
    f = 1500.0
    dist = f * (2 * 0.45 * APOTHEM) / size
    n = N[0]
    others = [h.mean(0) for h in hulls[1:]]
    rng = np.random.default_rng(1)
    for _ in range(4000):
        q = rng.normal(size=4)
        q /= np.linalg.norm(q)
        w, x, y, z = q
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        nc = R @ n
        if nc[2] > -0.35:
            continue
        ray = np.append((main - CENTRE) / f, 1.0)
        tvec = ray * dist - R @ n
        cost, faces = 0.0, [0]
        for o in others:
            cands = []
            for face in NEIGHBOURS[0]:
                c = R @ N[face] + tvec
                if (R @ N[face]) @ c < 0 and face not in faces:
                    cands.append((np.linalg.norm(f * c[:2] / c[2] + CENTRE - o), face))
            if not cands:
                cost = 1e9
                break
            d, face = min(cands)
            cost += d
            faces.append(face)
        d0 = outline_distance(hulls[0], project(decagon(0, 0.45), cv2.Rodrigues(R)[0], tvec, f)).mean()
        cost += 6 * d0
        if best is None or cost < best[0]:
            best = (cost, cv2.Rodrigues(R)[0][:, 0], tvec, faces)
    return best[1], best[2], best[3]


def fit(name):
    img = cv2.imread(PHOTOS % name)
    hulls = [hull_of(img, s) for s in SEEDS[name]]
    rvec, tvec, faces = initial_pose(hulls, len(hulls))

    def residual(p):
        r_, t_, f, size = p[:3], p[3:6], p[6] * 1000, p[7]
        return np.concatenate([outline_distance(h, project(decagon(face, size), r_, t_, f))
                               for h, face in zip(hulls, faces)])

    best = None
    for f0 in (1.1, 1.5, 2.2):
        p0 = np.concatenate([rvec, tvec * (f0 / 1.5) if False else tvec, [f0, 0.45]])
        p0[5] = tvec[2] * f0 / 1.5
        res = least_squares(residual, p0, loss='soft_l1', f_scale=2.0, x_scale=[0.2] * 3 + [0.3] * 3 + [0.3, 0.03],
                            max_nfev=400)
        if best is None or res.cost < best.cost:
            best = res
    rms = np.sqrt(np.mean(residual(best.x) ** 2))
    return best.x[7], best.x[6] * 1000, rms, best.x, faces


if __name__ == '__main__':
    sizes = []
    for name in SEEDS:
        size, f, rms, p, faces = fit(name)
        sizes.append(size)
        print('%-6s decagon inradius %.4f apothem   focal %.0f px   rms %.2f px   faces %s' % (name, size, f, rms, faces))
    print('median %.4f' % np.median(sizes))
