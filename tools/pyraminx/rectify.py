"""Registers the edge-on Pyraminx photos and flattens their two visible faces.

Each photo looks along an edge's midpoint: two faces show, and the silhouette is the quadrilateral of
the four vertices (top, right, bottom, left). The four lines of that silhouette are fitted to the
puzzle's outline and intersected, and a pinhole camera (pose + focal length, principal point at the
image centre) is fitted so that the silhouette of a tetrahedron with rounded edges gives the same four
corners. Only the outer outline is used, so the cuts and sticker shapes stay an independent check. Each
face plane of the fitted tetrahedron is then warped onto a fixed equilateral triangle.

The rounding matters: a sharp tetrahedron fitted to a rounded silhouette puts its face planes inside the
real ones, and the parallax shifts every sticker towards the outline. ROUND is the edge radius as a
share of the inradius; at 0.107 the black margin comes out the same beside the central edge and beside
the outline (tools/pyraminx/rims.py).

    python tools/pyraminx/rectify.py

Reads dev-assets/pyraminx/photos/, writes fit-out/pyraminx/rect_<photo>_<L|R>.png and cameras.json.
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "pyraminx" / "photos"
OUT = ROOT / "fit-out" / "pyraminx"

# cubemeister.com's photos of a Meffert's Pyraminx (Wikimedia Commons, CC BY-SA 3.0).
NAMES = ["solved", "green_red", "blue_yellow", "red_blue", "yellow_red", "scrambled", "centres_oriented"]

# The canonical face: an equilateral triangle, apex up, in a SIZE x SIZE image.
SIZE = 1000
SIDE = 960.0
H = SIDE * np.sqrt(3) / 2
FACE_2D = np.float32([[SIZE / 2, (SIZE - H) / 2], [SIZE / 2 - SIDE / 2, (SIZE + H) / 2], [SIZE / 2 + SIDE / 2, (SIZE + H) / 2]])

# A regular tetrahedron: A and B are the ends of the edge the camera looks at (top, bottom), C and D
# the other two vertices (left, right).
s = 1 / np.sqrt(2)
VERTS = {
    "top": np.array([0, 1, s]),
    "bottom": np.array([0, -1, s]),
    "left": np.array([-1, 0, -s]),
    "right": np.array([1, 0, -s]),
}
ORDER = ["top", "right", "bottom", "left"]

# Edge radius of the real puzzle as a share of its inradius (tools/pyraminx/rims.py).
ROUND = 0.099
INRADIUS = float(np.linalg.norm(sum(VERTS.values()) / 4 - (VERTS["top"] + VERTS["bottom"] + VERTS["left"]) / 3))


def rounded_points(radius):
    """Points on the surface of the rounded tetrahedron: balls of `radius` at the shrunk corners."""
    i = np.arange(1500) + 0.5
    phi = np.arccos(1 - 2 * i / 1500)
    theta = np.pi * (1 + 5**0.5) * i
    ball = np.c_[np.sin(phi) * np.cos(theta), np.sin(phi) * np.sin(theta), np.cos(phi)]
    centre = sum(VERTS.values()) / 4
    shrink = 1 - radius / INRADIUS
    return np.vstack([centre + (v - centre) * shrink + radius * ball for v in VERTS.values()])


def silhouette_corners(p, points, centre):
    """The four corners `corners` finds on the outline of the projected solid."""
    hull = cv2.convexHull(np.float32(project(p, points, centre)))[:, 0, :].astype(float)
    dense = np.vstack([a + (b - a) * np.linspace(0, 1, max(2, int(np.linalg.norm(b - a))), endpoint=False)[:, None] for a, b in zip(hull, np.roll(hull, -1, axis=0))])
    return corners(dense)


def photo_path(name):
    return PHOTOS / f"Pyraminx_{name}_cubemeister_com.jpg"


def puzzle_mask(img):
    """The puzzle against a pale grey background: dark plastic or saturated stickers."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m = (((hsv[..., 2] < 110) | (hsv[..., 1] > 130)).astype(np.uint8)) * 255
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    cnts, _ = cv2.findContours((lab == big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return max(cnts, key=cv2.contourArea)[:, 0, :].astype(float)


def corners(contour):
    """The four ideal vertices: lines fitted to the middle of each silhouette side, intersected."""
    top = contour[np.argmin(contour[:, 1])]
    bottom = contour[np.argmax(contour[:, 1])]
    left = contour[np.argmin(contour[:, 0])]
    right = contour[np.argmax(contour[:, 0])]
    quad = [top, right, bottom, left]
    lines = []
    for i in range(4):
        a, b = quad[i], quad[(i + 1) % 4]
        d = b - a
        L = np.linalg.norm(d)
        d = d / L
        n = np.array([-d[1], d[0]])
        t = (contour - a) @ d / L
        off = (contour - a) @ n
        sel = (t > 0.12) & (t < 0.88) & (np.abs(off) < 0.06 * L)
        line = cv2.fitLine(contour[sel].astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        lines.append((line[2:], line[:2]))

    def meet(p, q):
        (a, u), (b, v) = p, q
        t = np.linalg.solve(np.array([u, -v]).T, b - a)[0]
        return a + t * u

    # corner i (top, right, bottom, left) is where side i-1 meets side i
    return np.array([meet(lines[i - 1], lines[i]) for i in range(4)])


def project(p, pts, centre):
    rvec, tvec, f = p[:3], p[3:6], p[6]
    R, _ = cv2.Rodrigues(rvec)
    q = pts @ R.T + tvec
    return f * q[:, :2] / q[:, 2:] + centre


def fit_camera(image_corners, shape, radius=None):
    centre = np.array([shape[1] / 2, shape[0] / 2])
    pts = np.array([VERTS[n] for n in ORDER])
    width = np.ptp(image_corners[:, 0])
    best = None
    for f in (2 * width, 5 * width, 12 * width):
        # model y up, z towards the camera -> camera y down, z forward: a half turn about x
        x0 = np.array([np.pi, 0, 0, 0, 0, 2 * f / width, f])
        r = least_squares(lambda p: (project(p, pts, centre) - image_corners).ravel(), x0, x_scale=[1, 1, 1, 1, 1, 5, f])
        if best is None or r.cost < best.cost:
            best = r
    # refine against the outline of the rounded solid, found the same way as the photo's
    points = rounded_points((ROUND if radius is None else radius) * INRADIUS)
    best = least_squares(
        lambda p: (silhouette_corners(p, points, centre) - image_corners).ravel(), best.x, x_scale=[1, 1, 1, 1, 1, 5, best.x[6]], diff_step=1e-4
    )
    rms = float(np.sqrt(2 * best.cost / 4))
    return best.x, centre, rms


def face_homography(cam, centre, face):
    """Canonical face pixels -> photo pixels, for the left ('L') or right ('R') face."""
    # apex = the top vertex, then the face's other two, left to right as seen from outside
    others = ["left", "bottom"] if face == "L" else ["bottom", "right"]
    pts = np.array([VERTS["top"], VERTS[others[0]], VERTS[others[1]]])
    a, b, c = pts
    inner = [(a + b) / 2, (b + c) / 2, (a + c) / 2, (a + b + c) / 3]
    src = [FACE_2D[0], FACE_2D[1], FACE_2D[2]]
    src += [(src[0] + src[1]) / 2, (src[1] + src[2]) / 2, (src[0] + src[2]) / 2, sum(src) / 3]
    dst = project(cam, np.vstack([pts, inner]), centre)
    return cv2.findHomography(np.float32(src), np.float32(dst))[0]


def main(radius=None):
    OUT.mkdir(parents=True, exist_ok=True)
    cameras = {}
    for name in NAMES:
        path = photo_path(name)
        if not path.exists():
            print("missing", path.name, file=sys.stderr)
            continue
        img = cv2.imread(str(path))
        c = corners(puzzle_mask(img))
        cam, centre, rms = fit_camera(c, img.shape, radius)
        width = float(np.ptp(c[:, 0]))
        print(f"{name:18s} corner residual {rms:6.1f} px of {width:.0f} px wide, f = {cam[6] / width:.1f} widths")
        cameras[name] = {"cam": cam.tolist(), "centre": centre.tolist(), "corners": c.tolist(), "rms": rms, "faces": {}}
        for face in "LR":
            Hm = face_homography(cam, centre, face)
            cameras[name]["faces"][face] = Hm.tolist()
            rect = cv2.warpPerspective(img, Hm, (SIZE, SIZE), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP)
            cv2.imwrite(str(OUT / f"rect_{name}_{face}.png"), rect)
    (OUT / "cameras.json").write_text(json.dumps(cameras, indent=1))


if __name__ == "__main__":
    main()
