"""Registers photos of real Master Pyraminxes and flattens every face they show.

A photo is described by the approximate pixel position of each vertex it shows. The corners are refined
by fitting a line to each side of the silhouette and intersecting them, then a pinhole camera (pose and
focal length, principal point at the image centre) is fitted so that a solid with rounded edges gives
the same corners. Only the outer outline is used, so the cuts and sticker shapes stay an independent
check. Each visible face is warped onto a fixed equilateral triangle.

    python tools/master-pyraminx/register.py

Reads dev-assets/master-pyraminx/photos/, writes fit-out/master-pyraminx/rect_<photo>_<face>.png.
"""

from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTO_DIR = ROOT / "dev-assets" / "master-pyraminx" / "photos"
OUT = ROOT / "fit-out" / "master-pyraminx"

S2, S6 = np.sqrt(2), np.sqrt(6)
# the model's vertices U, L, R, B (geometry.ts) and faces D, R, L, F: face i is opposite vertex i
MODEL = np.array([[0, 3, 0], [-S6, -1, S2], [S6, -1, S2], [0, -1, -2 * S2]])
NORMALS = -MODEL / 3
FACE_NAMES = "DRLF"
U, L, R, B = range(4)

# name: (file, view, vertices shown, their rough pixel positions, refine the corners from the mask)
# "silhouette" vertices come first, in order round the outline; a corner view adds the near vertex.
PHOTOS = {
    # ShengShou, black, studio photo of one face (TheCubicle)
    "shengshou_face": ("ss_b1.jpg", "face", [U, L, R], [(654, 75), (456, 443), (857, 468)], True),
    # an unidentified black stickered one, two photos by Hydradix (Wikimedia Commons, CC BY-SA 4.0)
    "hydradix_edge": ("hydradix_scrambled.jpg", "edge", [U, R, L, B], [(752, 40), (1393, 600), (720, 1478), (228, 550)], True),
    "hydradix_corner": ("hydradix_solved.jpg", "corner", [L, B, R, U], [(162, 740), (1308, 103), (1265, 1420), (778, 755)], True),
    # QiYi and LeFun, black, studio photos looking at an edge (TheCubicle)
    "qiyi_a": ("qiyi2.jpg", "edge", [U, R, L, B], [(241, 112), (447, 357), (241, 520), (73, 362)], True),
    "qiyi_b": ("qiyi1.jpg", "edge", [U, R, L, B], [(646, 198), (812, 424), (662, 566), (474, 440)], True),
    "lefun": ("lefun.jpg", "edge", [U, R, L, B], [(691, 179), (840, 395), (666, 595), (492, 378)], True),
    # a white-bodied one in Lpele's group photo (Wikimedia Commons, CC BY-SA 4.0); corners by hand
    "white_face": ("lpele_various.jpg", "face", [U, R, L], [(214, 1845), (1166, 2183), (240, 2943)], False),
}

# The canonical face: an equilateral triangle, apex up, in a SIZE x SIZE image.
SIZE = 1000
SIDE = 960.0
H = SIDE * np.sqrt(3) / 2
FACE_2D = np.float32([[SIZE / 2, (SIZE - H) / 2], [SIZE / 2 - SIDE / 2, (SIZE + H) / 2], [SIZE / 2 + SIDE / 2, (SIZE + H) / 2]])

# edge radius of the solid as a share of its inradius, for the first registration
ROUND = 0.1


def ball_points(n=1200):
    i = np.arange(n) + 0.5
    phi = np.arccos(1 - 2 * i / n)
    theta = np.pi * (1 + 5**0.5) * i
    return np.c_[np.sin(phi) * np.cos(theta), np.sin(phi) * np.sin(theta), np.cos(phi)]


def rounded_solid(radius=ROUND):
    """Points on the tetrahedron with rounded edges: balls of `radius` at the shrunk corners."""
    return np.vstack([v * (1 - radius) + radius * ball_points() for v in MODEL])


def silhouette_vertices(entry):
    return entry[2][:3] if entry[1] == "corner" else entry[2]


def mask_of(img, picks):
    """Dark plastic or saturated stickers, near the picked outline only."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 2] < 110) | (hsv[..., 1] > 60)).astype(np.uint8)
    region = np.zeros_like(m)
    mid = picks.mean(axis=0)
    cv2.fillConvexPoly(region, np.int32(mid + (picks - mid) * 1.06), 1)
    m &= region
    k = max(3, int(np.ptp(picks[:, 0]) / 120)) | 1
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, k), cv2.MORPH_OPEN, k)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return max(cnts, key=cv2.contourArea)[:, 0, :].astype(float)


def side_corners(contour, rough, tol=0.035):
    """The corners of a polygon outline near `rough`: lines fitted to the middle of each side, met."""
    n = len(rough)
    lines = []
    for i in range(n):
        a, b = rough[i], rough[(i + 1) % n]
        d = b - a
        length = np.linalg.norm(d)
        d = d / length
        t = (contour - a) @ d / length
        off = (contour - a) @ np.array([-d[1], d[0]])
        sel = (t > 0.12) & (t < 0.88) & (np.abs(off) < tol * length)
        line = cv2.fitLine(contour[sel].astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        lines.append((line[2:], line[:2]))

    def meet(p, q):
        (a, u), (b, v) = p, q
        return a + np.linalg.solve(np.array([u, -v]).T, b - a)[0] * u

    return np.array([meet(lines[i - 1], lines[i]) for i in range(n)])


def photo_corners(name):
    file, _, _, rough, refine = PHOTOS[name]
    img = cv2.imread(str(PHOTO_DIR / file))
    rough = np.array(rough, float)
    if not refine:
        return img, rough
    n = len(silhouette_vertices(PHOTOS[name]))
    found = side_corners(mask_of(img, rough[:n]), rough[:n])
    return img, np.vstack([found, rough[n:]])


def project(p, pts, centre):
    rot, _ = cv2.Rodrigues(p[:3])
    q = pts @ rot.T + p[3:6]
    return p[6] * q[:, :2] / q[:, 2:] + centre


def eye_of(p):
    rot, _ = cv2.Rodrigues(p[:3])
    return -rot.T @ p[3:6]


def outline_corners(p, points, vertices, centre):
    """Where the fitted lines of the projected solid's silhouette meet, for the silhouette vertices."""
    hull = cv2.convexHull(np.float32(project(p, points, centre)))[:, 0, :].astype(float)
    dense = np.vstack([a + (b - a) * np.linspace(0, 1, max(2, int(np.linalg.norm(b - a))), endpoint=False)[:, None] for a, b in zip(hull, np.roll(hull, -1, axis=0))])
    return side_corners(dense, project(p, MODEL[vertices], centre), tol=0.06)


def residuals(p, entry, corners, points, centre, rounded):
    view, vertices = entry[1], entry[2]
    sil = silhouette_vertices(entry)
    got = outline_corners(p, points, sil, centre) if rounded else project(p, MODEL[sil], centre)
    out = (got - corners[: len(sil)]).ravel()
    if view == "corner":
        near = MODEL[vertices[3]] * (1 - 0.5 * ROUND)
        out = np.r_[out, project(p, near[None], centre)[0] - corners[3]]
    width = np.ptp(corners[:, 0])
    # a soft guess at the focal length: three corners alone do not fix it
    return np.r_[out, 0.004 * width * np.log(p[6] / (4 * width))]


def plausible(p, entry):
    """Is the camera on the side of the solid that the view says?"""
    eye = eye_of(p)
    view, vertices = entry[1], entry[2]
    dist = np.linalg.norm(MODEL - eye, axis=1)
    if view == "corner":
        return dist[vertices[3]] == dist.min()
    if view == "edge":
        # silhouette order is top, right, bottom, left: top and bottom are the near edge
        return max(dist[vertices[0]], dist[vertices[2]]) < min(dist[vertices[1]], dist[vertices[3]])
    face = ({0, 1, 2, 3} - set(vertices)).pop()
    d = eye - MODEL[vertices].mean(axis=0)
    return d @ NORMALS[face] / np.linalg.norm(d) > 0.7


def fit_camera(entry, corners, shape, points):
    """The camera under which `points` (the solid) has the photo's corners."""
    centre = np.array([shape[1] / 2, shape[0] / 2])
    width = np.ptp(corners[:, 0])
    rng = np.random.default_rng(1)
    found = []
    for _ in range(60):
        rvec = rng.normal(size=3)
        rvec *= rng.uniform(0, np.pi) / np.linalg.norm(rvec)
        f = 4 * width
        x0 = np.r_[rvec, 0, 0, f * 5 / width, f]
        r = least_squares(residuals, x0, args=(entry, corners, points, centre, False), x_scale=[1, 1, 1, 1, 1, 5, f], max_nfev=200)
        if r.x[6] > 0 and r.x[5] > 0 and plausible(r.x, entry):
            found.append(r)
            if r.cost < 1:
                break
    best = min(found, key=lambda r: r.cost)
    best = least_squares(residuals, best.x, args=(entry, corners, points, centre, True), x_scale=[1, 1, 1, 1, 1, 5, best.x[6]], diff_step=1e-4)
    count = len(corners)
    rms = float(np.sqrt(np.sum(best.fun[: 2 * count] ** 2) / count))
    return best.x, centre, rms


def visible_faces(cam):
    eye = eye_of(cam)
    out = []
    for f in range(4):
        d = eye - MODEL[[v for v in range(4) if v != f]].mean(axis=0)
        if d @ NORMALS[f] / np.linalg.norm(d) > 0.2:
            out.append(f)
    return out


def face_homography(cam, centre, face):
    """Canonical face pixels -> photo pixels."""
    a, b, c = [v for v in range(4) if v != face]
    if np.cross(MODEL[b] - MODEL[a], MODEL[c] - MODEL[a]) @ NORMALS[face] < 0:
        b, c = c, b  # apex, left, right: anticlockwise seen from outside
    pts = MODEL[[a, b, c]]
    mids = [(pts[0] + pts[1]) / 2, (pts[1] + pts[2]) / 2, (pts[0] + pts[2]) / 2, pts.mean(axis=0)]
    src = [FACE_2D[0], FACE_2D[1], FACE_2D[2]]
    src += [(src[0] + src[1]) / 2, (src[1] + src[2]) / 2, (src[0] + src[2]) / 2, sum(src) / 3]
    dst = project(cam, np.vstack([pts, mids]), centre)
    return cv2.findHomography(np.float32(src), np.float32(dst))[0]


def flatten(img, hom, nearest=False):
    flag = cv2.INTER_NEAREST if nearest else cv2.INTER_LINEAR
    return cv2.warpPerspective(img, hom, (SIZE, SIZE), flags=flag | cv2.WARP_INVERSE_MAP)


def sticker_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return (hsv[..., 1] > 110) & (hsv[..., 2] > 70)


# the most a face may be moved after registration: shift as a share of the side, and scale
MAX_SHIFT, MAX_SCALE = 0.025, 0.02


def moved(mask, dx, dy, s):
    cx, cy = FACE_2D.astype(float).mean(axis=0)
    m = np.float32([[s, 0, dx + cx * (1 - s)], [0, s, dy + cy * (1 - s)]])
    return cv2.warpAffine(mask.astype(np.uint8), m, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0


def align_to(mask, model, roi):
    """The small shift and scale under which the photo's mask best fits the model: (mask, (dx, dy, s))."""
    small = lambda a: cv2.resize(a.astype(np.float32), (250, 250), interpolation=cv2.INTER_AREA)
    target = small(model & roi)

    def value(move):
        t = small(moved(mask, *move) & roi)
        return 2 * float((t * target).sum()) / float((t * t).sum() + (target * target).sum())

    limit = np.array([MAX_SHIFT * SIDE, MAX_SHIFT * SIDE, MAX_SCALE])
    best = np.array([0.0, 0.0, 1.0])
    top = value(best)
    for step in ([8, 8, 0.008], [4, 4, 0.004], [2, 2, 0.002], [1, 1, 0.001]):
        improved = True
        while improved:
            improved = False
            for axis in range(3):
                for sign in (1, -1):
                    move = best.copy()
                    move[axis] += sign * step[axis]
                    if np.any(np.abs(move - [0, 0, 1]) > limit + 1e-9):
                        continue
                    v = value(move)
                    if v > top + 1e-9:
                        best, top, improved = move, v, True
    return moved(mask, *best), best


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    points = rounded_solid()
    for name, entry in PHOTOS.items():
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape, points)
        faces = visible_faces(cam)
        width = float(np.ptp(corners[:, 0]))
        print(f"{name:16s} corner residual {rms:5.1f} px of {width:5.0f}, f = {cam[6] / width:4.1f} widths, faces {''.join(FACE_NAMES[f] for f in faces)}")
        for f in faces:
            cv2.imwrite(str(OUT / f"rect_{name}_{FACE_NAMES[f]}.png"), flatten(img, face_homography(cam, centre, f)))


if __name__ == "__main__":
    main()
