"""Fit the cut offset and the sticker margins to photos of the real MF8 Elite Skewb.

One camera per photo (a pinhole camera for the three-face views, a homography for the face-on frame)
plus the shared shape are solved together: every photo pixel is cast onto the cube, the model says
whether that point is sticker or plastic, and the difference from the photo is minimised.

Shape: t        cut offset; the cuts of each body diagonal d are d.x = -t, 0, +t (cube [-1,1]^3)
       margin   black plastic from a cut line to the sticker, the same on every cut side
       edge     black plastic from a cube edge to the sticker (only the triangles have such a side)
       round    sticker corner radius
       tri_round
                corner radius of the small triangle stickers (the corner and edge pieces)
all in half-edges (33 mm on the 66 mm puzzle).

    python tools/elite-skewb/fit.py             # free fit: what the photos say
    python tools/elite-skewb/fit.py --cameras   # app's values frozen, cameras only (for the layover)

Writes fit-out/elite-skewb/.
"""
import argparse
import itertools
import json
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "elite-skewb" / "photos"
OUT = ROOT / "fit-out" / "elite-skewb"

HALF_MM = 33.0
# the app's own numbers (src/eliteskewb/config.ts): t, margin, edge, round, tri_round
DESIGN = [0.5, *(v / HALF_MM for v in (1.2, 2.3, 1.7, 1.0))]
NAMES = ["t", "margin", "edge", "round", "tri_round"]
STEPS = [.03, .008, .008, .01, .008]
# the layover renders and compares at this multiple of the photo's size
SCALE = 2

# Rough pixel picks on the three-face views: the vertex where the faces meet (near), its neighbours
# along the cube edges (a upper left, b below, c upper right) and the far corners of the three faces.
PICKS = {
    "yt-pete-corner": dict(near=(322, 400), a=(62, 215), b=(368, 718), c=(645, 205),
                           ab=(125, 525), bc=(672, 545), ac=(400, 48)),
    "cubicle-corner": dict(near=(380, 350), a=(15, 160), b=(385, 768), c=(718, 148),
                           ab=(25, 545), bc=(700, 545), ac=(355, 14)),
}
# Where the lens centre falls in each picture's pixels: the middle of the whole video frame or shop
# photo it was cropped from, which for these crops is far from the middle of the crop.
LENS_CENTRE = {"yt-pete-corner": (685, 137), "cubicle-corner": (-8, 357)}
CUBE = {  # the same seven vertices on the cube [-1, 1]^3
    "near": (1, 1, 1), "a": (-1, 1, 1), "b": (1, -1, 1), "c": (1, 1, -1),
    "ab": (-1, -1, 1), "bc": (1, -1, -1), "ac": (-1, 1, -1),
}
# The face-on frame: the four corners of the centre sticker's cell, in face coordinates of +-(1 - t),
# top left, top right, bottom right, bottom left.
FACE_PHOTO = "yt-gic9-orange-face"
FACE_PICKS = [(425, 415), (662, 390), (668, 640), (414, 664)]
# Only pixels inside this outline are compared: the rest of the face is under a thumb or taken off.
FACE_REGION = [(95, 600), (440, 205), (665, 170), (1095, 455), (975, 640), (855, 720), (720, 787),
               (420, 787), (400, 690), (330, 640), (240, 650), (170, 705)]


# ---------------------------------------------------------------- the model on one face

def clip(poly, n, d):
    """The part of a convex polygon with n.x >= d."""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        fa, fb = np.dot(n, a) - d, np.dot(n, b) - d
        if fa >= 0:
            out.append(a)
        if (fa >= 0) != (fb >= 0):
            out.append(a + (b - a) * fa / (fa - fb))
    return out


@lru_cache(maxsize=4096)
def cell_outline(lines, ku, kv, margin, edge, rnd):
    """The app's sticker before its corners are rounded: the cell with every side moved in by its black
    border plus the corner radius. ku, kv index the cell's bands along u = p + q and v = p - q."""
    bounds = np.r_[-2.0, lines, 2.0]
    poly = [np.array(v, float) for v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for normal, k in ((np.array([1.0, 1.0]), ku), (np.array([1.0, -1.0]), kv)):
        poly = clip(poly, normal / np.sqrt(2), bounds[k] / np.sqrt(2))
        if poly:
            poly = clip(poly, -normal / np.sqrt(2), -bounds[k + 1] / np.sqrt(2))
    if len(poly) < 3:
        return None
    # move each side in by its own border: wider where the side is a cube edge
    sides = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        if np.linalg.norm(b - a) < 1e-9:
            continue
        on_edge = any(abs(abs(a[k]) - 1) < 1e-9 and abs(a[k] - b[k]) < 1e-9 for k in (0, 1))
        inward = np.array([-(b - a)[1], (b - a)[0]]) / np.linalg.norm(b - a)
        sides.append((inward, np.dot(inward, a) + (edge if on_edge else margin) + rnd))
    for n, d in sides:
        poly = clip(poly, n, d)
        if len(poly) < 3:
            return None
    return np.array(poly)


def rounded_sdf(points, poly, rnd):
    """Signed distance (positive inside) to the polygon grown by a disc of radius rnd."""
    a = poly
    ab = np.roll(poly, -1, axis=0) - a
    length = np.maximum(np.linalg.norm(ab, axis=1), 1e-12)
    rel = points[:, None, :] - a[None]
    cross = (ab[None, :, 0] * rel[..., 1] - ab[None, :, 1] * rel[..., 0]) / length
    t = np.clip((rel * ab[None]).sum(2) / length**2, 0, 1)
    dist = np.linalg.norm(rel - t[..., None] * ab[None], axis=2).min(1)
    inside = (cross >= -1e-12).all(1)
    return rnd + np.where(inside, dist, -dist)


def sticker_sdf(uv, shape):
    """Signed distance (positive = on a sticker) at face points uv in [-1, 1]^2."""
    t, margin, edge, rnd, tri_round = (float(v) for v in shape)
    lines = np.array([-1 - t, -1, -1 + t, 1 - t, 1, 1 + t])
    ku = np.searchsorted(lines, uv[:, 0] + uv[:, 1])
    kv = np.searchsorted(lines, uv[:, 0] - uv[:, 1])
    out = np.full(len(uv), -1.0)
    code = ku * 7 + kv
    for c in np.unique(code):
        i, j = divmod(int(c), 7)
        # bands from the middle out: corner triangles and the small triangles beside an edge's middle
        low, high = sorted((abs(i - 3), abs(j - 3)))
        triangle = high == 3 or (low == 1 and high == 2)
        r = tri_round if triangle else rnd
        poly = cell_outline(tuple(lines), i, j, margin, edge, r)
        at = code == c
        if poly is not None:
            out[at] = rounded_sdf(uv[at], poly, r)
    return out


# ---------------------------------------------------------------- three-face views

def focal(p):
    """Focal length along x and y: a shop photo may have been resized unevenly."""
    return np.exp(p[6]) * np.array([1.0, np.exp(p[9])])


def project(p, X):
    R = cv2.Rodrigues(p[:3])[0]
    Y = X @ R.T + p[3:6]
    return focal(p) * Y[:, :2] / Y[:, 2:] + p[7:9]


def cast(p, px):
    """Ray-cast pixels onto the cube: (face coordinates, hit, pixels per half-edge)."""
    R = cv2.Rodrigues(p[:3])[0]
    origin = -R.T @ p[3:6]
    d = np.c_[(px - p[7:9]) / focal(p), np.ones(len(px))] @ R
    d = np.where(np.abs(d) < 1e-12, 1e-12, d)
    t1, t2 = (-1 - origin) / d, (1 - origin) / d
    near = np.minimum(t1, t2)
    t_in = near.max(1)
    hit = t_in < np.maximum(t1, t2).min(1)
    axis = near.argmax(1)
    X = origin + t_in[:, None] * d
    others = np.array([[1, 2], [0, 2], [0, 1]])[axis]
    scale = np.exp(p[6]) / np.linalg.norm(p[3:6])
    return np.take_along_axis(X, others, 1), hit, scale


def priors(p, centre):
    """Keep a camera plausible: a hand-held or shop shot's distance, an optical centre near the cube."""
    dist = np.linalg.norm(p[3:6])
    return np.r_[20 * np.log(dist / 12), (p[7:9] - centre) / 60, 100 * p[9]]


def camera_from_picks(name):
    X = np.array([CUBE[k] for k in PICKS[name]], float)
    uv = np.array([PICKS[name][k] for k in PICKS[name]], float)
    centre = uv.mean(0)
    best = None
    for view in itertools.product((1, -1), repeat=3):
        eye = np.array(view, float) / np.sqrt(3) * 12
        z = -eye / np.linalg.norm(eye)
        x = np.cross(z, (0, 1, 0))
        x /= np.linalg.norm(x)
        R = np.stack([x, np.cross(z, x), z])
        spread = np.linalg.norm(uv - uv.mean(0), axis=1).max()
        p0 = np.r_[cv2.Rodrigues(R)[0].ravel(), -R @ eye, np.log(spread * 12 / 1.7), uv.mean(0), 0.0]
        res = lambda p: np.r_[(project(p, X) - uv).ravel(), priors(p, centre) / 10]
        sol = least_squares(res, p0, x_scale=[.3, .3, .3, 1, 1, 5, .2, 50, 50, .05], max_nfev=300)
        if best is None or sol.cost < best.cost:
            best = sol
    return best.x


def colour_mask(img):
    """1 on a sticker, 0 on black plastic, for the black-bodied puzzles (colours and white)."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    s, v = hsv[..., 1].astype(float), hsv[..., 2].astype(float)
    colour = np.clip((s - 80) / 40, 0, 1) * np.clip((v - 80) / 40, 0, 1)
    white = np.clip((v - 120) / 40, 0, 1) * np.clip((80 - s) / 30, 0, 1)
    return cv2.GaussianBlur(np.maximum(colour, white).astype(np.float32), (0, 0), 0.6)


def video_mask(img):
    """The same for the video frame, whose blur tints the black gaps with the stickers' colour: halfway
    between a sticker's own brightness (red and yellow near 255, green near 145) and the gaps'."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = (hsv[..., i].astype(float) for i in range(3))
    green = (h > 45) & (h < 100)
    mask = np.clip((s - 80) / 40, 0, 1) * np.where(green, np.clip((v - 90) / 30, 0, 1), np.clip((v - 190) / 40, 0, 1))
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 0.6)


MASKS = {"yt-pete-corner": video_mask}


class CornerPhoto:
    kind = "corner"
    n = 10
    x_scale = [.02, .02, .02, .1, .1, .5, .02, 4, 4, .02]

    def __init__(self, name, step=2):
        self.name = name
        self.img = cv2.imread(str(PHOTOS / f"{name}.png"))
        self.mask = MASKS.get(name, colour_mask)(self.img)
        self.p = camera_from_picks(name)
        self.centre = np.array(LENS_CENTRE[name], float)
        self.step = step
        self.sample()

    def sample(self, rim=0.975):
        """Fix the pixel set from the current camera: those on the cube, clear of its edges."""
        h, w = self.mask.shape
        ys, xs = np.mgrid[0:h:self.step, 0:w:self.step]
        px = np.stack([xs.ravel(), ys.ravel()], 1).astype(float)
        uv, hit, _ = cast(self.p, px)
        self.px = px[hit & (np.max(np.abs(uv), axis=1) < rim)]
        self.obs = map_coordinates(self.mask, [self.px[:, 1], self.px[:, 0]], order=1)

    def predict(self, p, shape, blur=0.8):
        uv, _, scale = cast(p, self.px)
        return 1 / (1 + np.exp(-np.clip(sticker_sdf(uv, shape) * scale / blur, -30, 30)))

    def extra(self, p):
        return priors(p, self.centre)


# ---------------------------------------------------------------- the face-on frame

class FacePhoto:
    kind = "face"
    n = 8
    x_scale = [3, 3, 3, 3, 3, 3, 3, 3]

    def __init__(self, name, step=3):
        self.name = name
        self.img = cv2.imread(str(PHOTOS / f"{name}.png"))
        hsv = cv2.cvtColor(self.img, cv2.COLOR_BGR2HSV)
        h, s, v = (hsv[..., i].astype(float) for i in range(3))
        orange = (h > 3) & (h < 25) & (s > 150) & (v > 140)
        self.mask = cv2.GaussianBlur(orange.astype(np.float32), (0, 0), 0.8)
        region = np.zeros(self.mask.shape, np.uint8)
        cv2.fillPoly(region, [np.array(FACE_REGION)], 1)
        ys, xs = np.mgrid[0:self.mask.shape[0]:step, 0:self.mask.shape[1]:step]
        keep = region[ys, xs].astype(bool)
        self.px = np.stack([xs[keep], ys[keep]], 1).astype(float)
        self.obs = map_coordinates(self.mask, [self.px[:, 1], self.px[:, 0]], order=1)
        # The photo shows the face turned about 45 degrees: the image's rows and columns run along the
        # cut lines. Corners of the centre cell in face coordinates (p, q) = ((a + b) / 2, (a - b) / 2).
        a = 0.5
        cell = np.float32([self.face_point(i, j) for i, j in ((-a, a), (a, a), (a, -a), (-a, -a))])
        H = cv2.getPerspectiveTransform(cell, np.float32(FACE_PICKS))
        self.p = (H / H[2, 2]).ravel()[:8]

    @staticmethod
    def face_point(right, up):
        """Face coordinates of the point `right` along u = p + q and `up` along v = p - q."""
        return ((right + up) / 2, (right - up) / 2)

    @staticmethod
    def homography(p):
        return np.r_[p, 1.0].reshape(3, 3)

    def sample(self):
        pass

    def uv(self, p, px):
        inv = np.linalg.inv(self.homography(p))
        q = np.c_[px, np.ones(len(px))] @ inv.T
        return q[:, :2] / q[:, 2:]

    def predict(self, p, shape, blur=0.8):
        uv = self.uv(p, self.px)
        scale = np.linalg.norm(self.uv(p, self.px[:1] + [1, 0]) - self.uv(p, self.px[:1]))
        inside = 1 - np.abs(uv).max(1)
        sd = np.minimum(sticker_sdf(uv, shape), inside)
        return 1 / (1 + np.exp(-np.clip(sd / scale / blur, -30, 30)))

    def extra(self, p):
        return np.zeros(0)


def dice(a, b):
    return float(2 * (a & b).sum() / (a.sum() + b.sum()))


def load_photos():
    return [CornerPhoto("yt-pete-corner"), CornerPhoto("cubicle-corner"), FacePhoto(FACE_PHOTO)]


def camera_pass(ph, shape, blurs):
    for blur in blurs:
        obs = map_coordinates(cv2.GaussianBlur(ph.mask, (0, 0), blur), [ph.px[:, 1], ph.px[:, 0]], order=1)
        res = lambda c: np.r_[ph.predict(c, shape, blur) - obs, ph.extra(c)]
        ph.p = least_squares(res, ph.p, loss="soft_l1", f_scale=0.3, x_scale=ph.x_scale,
                             diff_step=1e-6, max_nfev=80).x
        ph.sample()


def free_fit():
    photos = load_photos()
    shape = np.array(DESIGN)
    for ph in photos:
        camera_pass(ph, shape, (8.0, 4.0, 2.0, 1.0, 0.8))
        print(f"{ph.name:22s} dice at design shape {dice(ph.predict(ph.p, shape) > .5, ph.obs > .5):.4f}")

    def shape_pass(chosen):
        res = lambda s: np.concatenate([ph.predict(ph.p, s) - ph.obs for ph in chosen])
        return least_squares(res, shape, loss="soft_l1", f_scale=0.3, diff_step=1e-6,
                             x_scale=STEPS, max_nfev=60)

    for round_ in range(5):
        shape = shape_pass(photos).x
        for ph in photos:
            camera_pass(ph, shape, (0.8,))
        print(f"round {round_}: t {shape[0]:.4f}  " +
              "  ".join(f"{n} {v * HALF_MM:.2f}" for n, v in zip(NAMES[1:], shape[1:])) + "  (mm)")

    result = {"shape": dict(zip(NAMES, shape.tolist())), "photos": {}}
    for ph in photos:
        d = dice(ph.predict(ph.p, shape) > .5, ph.obs > .5)
        own = least_squares(lambda s: ph.predict(ph.p, s) - ph.obs, shape, loss="soft_l1", f_scale=0.3,
                            diff_step=1e-6, x_scale=STEPS, max_nfev=60).x
        result["photos"][ph.name] = {"dice": d, "alone": dict(zip(NAMES, own.tolist()))}
        print(f"{ph.name:22s} dice {d:.4f}   from this photo alone: t {own[0]:.4f}  " +
              "  ".join(f"{n} {v * HALF_MM:.2f}" for n, v in zip(NAMES[1:], own[1:])) + "  (mm)")
    # what other offsets do to the fit, cameras refitted each time
    for t in (0.40, 0.45, 0.50, 0.55, 0.60):
        s = shape.copy()
        s[0] = t
        total = []
        for ph in photos:
            keep = ph.p.copy()
            camera_pass(ph, s, (2.0, 0.8))
            total.append(dice(ph.predict(ph.p, s) > .5, ph.obs > .5))
            ph.p = keep
        print(f"  t = {t:.2f}: dice " + " ".join(f"{d:.4f}" for d in total))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "fit.json").write_text(json.dumps(result, indent=1))


def fit_cameras():
    """The layover's cameras: the model is held at the app's values and only each camera is fitted, so
    nothing about the puzzle can bend to suit a photo. Read by render.gen.ts."""
    shape = np.array(DESIGN)
    out = []
    for ph in load_photos():
        camera_pass(ph, shape, (8.0, 4.0, 2.0, 1.0, 0.8, 0.8))
        h, w = ph.mask.shape
        cam = {"name": ph.name, "kind": ph.kind, "width": SCALE * w, "height": SCALE * h}
        if ph.kind == "corner":
            p = ph.p
            cam.update(R=cv2.Rodrigues(p[:3])[0].ravel().tolist(), t=p[3:6].tolist(),
                       f=(SCALE * focal(p)).tolist(), c=(SCALE * p[7:9]).tolist())
        else:
            H = np.diag([SCALE, SCALE, 1.0]) @ ph.homography(ph.p)
            cam.update(H=H.ravel().tolist(), region=[[SCALE * x, SCALE * y] for x, y in FACE_REGION])
        out.append(cam)
        print(f"{ph.name:22s} camera fitted, dice {dice(ph.predict(ph.p, shape) > .5, ph.obs > .5):.4f}")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "cameras.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cameras", action="store_true", help="fit only the cameras, for the layover")
    args = ap.parse_args()
    fit_cameras() if args.cameras else free_fit()
