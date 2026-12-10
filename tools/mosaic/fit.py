"""Fit the cut surfaces to the product photos.

One pinhole camera per photo (rotation, position, focal length, principal point) plus the shared cut
parameters are solved together: every photo pixel is cast onto the cube, the model says whether that
point is sticker or plastic, and the difference from the photo is minimised. So all visible faces of all
photos have to agree at once.

Two cut families per corner (a shallow "small" one and a deep "wide" one), each either a sphere or a
cone about the corner's body diagonal; run with `--kind cone` to compare.

Writes fit-out/mosaic/fit-<kind>.json.
"""
import argparse
import itertools
import json
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "mosaic" / "photos"
OUT = ROOT / "fit-out" / "mosaic"

# Rough pixel picks: the vertex where the three visible faces meet (near), its neighbours along the cube
# edges (a left, b below, c right) and the far corners of the three faces.
PICKS = {
    "pm-012165.1534168743": dict(near=(306, 306), a=(34, 139), b=(306, 637), c=(607, 150),
                                 ab=(54, 452), bc=(582, 470), ac=(330, 3)),
    "pm-012165-17199": dict(near=(312, 303), a=(33, 139), b=(312, 637), c=(609, 150),
                            ab=(57, 457), bc=(590, 457), ac=(330, 3)),
    "cubicle": dict(near=(653, 269), a=(456, 197), b=(655, 517), c=(831, 193),
                    ab=(461, 430), bc=(827, 430), ac=(631, 114)),
}
CUBE = {  # the same seven vertices on the cube [-1, 1]^3
    "near": (1, 1, 1), "a": (-1, 1, 1), "b": (1, -1, 1), "c": (1, 1, -1),
    "ab": (-1, -1, 1), "bc": (1, -1, -1), "ac": (-1, 1, -1),
}


def project(p, X):
    R = cv2.Rodrigues(p[:3])[0]
    Y = X @ R.T + p[3:6]
    return focal(p) * Y[:, :2] / Y[:, 2:] + p[7:9]


def focal(p):
    """Focal length along x and y: a shop photo may have been resized unevenly."""
    return np.exp(p[6]) * np.array([1.0, np.exp(p[9])])


def priors(p, centre):
    """Keep a camera plausible: a product shot's distance, and an optical centre near the cube itself
    (some photos are crops or composites, so not the image centre). Neither is well fixed by pixels."""
    dist = np.linalg.norm(p[3:6])
    return np.r_[60 * np.log(dist / 14), (p[7:9] - centre) / 12, 300 * p[9]]


def camera_from_picks(name, size):
    X = np.array([CUBE[k] for k in PICKS[name]], float)
    uv = np.array([PICKS[name][k] for k in PICKS[name]], float)
    centre = uv.mean(0)
    best = None
    for view in itertools.product((1, -1), repeat=3):
        eye = np.array(view, float) / np.sqrt(3) * 14
        z = -eye / np.linalg.norm(eye)
        x = np.cross(z, (0, 1, 0))
        x /= np.linalg.norm(x)
        R = np.stack([x, np.cross(z, x), z])
        spread = np.linalg.norm(uv - uv.mean(0), axis=1).max()
        p0 = np.r_[cv2.Rodrigues(R)[0].ravel(), -R @ eye, np.log(spread * 14 / 1.7), uv.mean(0), 0.0]
        res = lambda p: np.r_[(project(p, X) - uv).ravel(), priors(p, centre) / 10]
        sol = least_squares(res, p0, x_scale=[.3, .3, .3, 1, 1, 5, .2, 50, 50, .05], max_nfev=300)
        if best is None or sol.cost < best.cost:
            best = sol
    return best.x


def sticker_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    s, v = hsv[..., 1].astype(float), hsv[..., 2].astype(float)
    colour = np.clip((s - 65) / 25, 0, 1) * np.clip((v - 50) / 25, 0, 1)  # dark green is dim
    white = np.clip((v - 150) / 30, 0, 1)
    return cv2.GaussianBlur(np.maximum(colour, white).astype(np.float32), (0, 0), 0.7)


class Photo:
    def __init__(self, name, step):
        self.name = name
        self.img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
        self.mask = sticker_mask(self.img)
        self.cam = camera_from_picks(name, self.img.shape[:2])
        self.centre = np.mean([PICKS[name][k] for k in PICKS[name]], 0)
        self.step = step
        self.sample()

    def sample(self, rim=0.985):
        """Fix the pixel set from the current camera: those that fall on the cube, clear of its edges."""
        h, w = self.mask.shape
        ys, xs = np.mgrid[0:h:self.step, 0:w:self.step]
        px = np.stack([xs.ravel(), ys.ravel()], 1).astype(float)
        face, uv, hit = cast(self.cam, px)
        keep = hit & (np.max(np.abs(uv), axis=1) < rim)
        self.px = px[keep]
        self.obs = map_coordinates(self.mask, [self.px[:, 1], self.px[:, 0]], order=1)


def cast(p, px):
    """Ray-cast pixels onto the cube: (face axis, in-face coordinates, hit)."""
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
    return axis, np.take_along_axis(X, others, 1), hit


def cut_distance(uv, kind, a, b):
    """Signed distance (negative = inside) from face points to the four corner cuts of one family.

    sphere: centre (a, a, a) times the corner signs, radius b.
    cone:   apex (a, a, a) times the corner signs, axis the body diagonal, half angle b radians.
    """
    out = []
    for su, sv in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        vec = np.c_[su * uv[:, 0] - a, sv * uv[:, 1] - a, np.full(len(uv), 1 - a)]
        r = np.linalg.norm(vec, axis=1)
        if kind == "sphere":
            out.append(r - b)
        else:
            cos = np.clip(-vec.sum(1) / (np.sqrt(3) * r), -1, 1)
            out.append((np.arccos(cos) - b) * r)
    return np.stack(out, 1)


def sticker_sdf(uv, shape, kind):
    """Signed distance (positive = on a sticker) in cube half-edges."""
    cs, bs, cw, bw, margin, edge, rnd = shape
    small = cut_distance(uv, kind, cs, bs)
    wide = cut_distance(uv, kind, cw, bw)
    in_small = small < 0
    in_wide = wide < 0
    # a corner or petal (inside a small cut), or an edge piece (inside two wide cuts, no small one)
    stickered = in_small.any(1) | (in_wide.sum(1) == 2)
    cuts = np.abs(np.c_[small, wide])
    # the corner's own wide cut lies outside its small cut, so it never bounds a sticker from inside
    own = np.c_[np.zeros((len(uv), 4), bool), in_small]
    cuts = np.where(own, 10.0, cuts)
    q = np.c_[np.where(stickered[:, None], cuts - margin, -cuts - margin), 1 - np.abs(uv) - edge]
    # rounded intersection of the half-spaces q > 0
    short = np.sqrt((np.maximum(rnd - q, 0) ** 2).sum(1))
    inner = q.min(1)
    return np.where(inner < rnd, rnd - short, inner)


def predict(cam, px, shape, kind, blur=0.8):
    axis, uv, hit = cast(cam, px)
    sd = sticker_sdf(uv, shape, kind)
    sharp = np.exp(cam[6]) / np.linalg.norm(cam[3:6]) / blur  # pixels per half-edge, over the blur
    return 1 / (1 + np.exp(-np.clip(sd * sharp, -30, 30)))


START = [1.0, 0.98, 1.0, 1.42, 0.06, 0.09, 0.05]
# The app's own numbers (src/mosaic/config.ts), in cube half-edges of 28.5 mm.
# the layover renders and compares at this multiple of the photo's size
SCALE = 3
DESIGN = [1.0, 1.0, 1.0, np.sqrt(2), 1.85 / 28.5, 2.1 / 28.5, 1.4 / 28.5]
SCALE_CAM = [.02, .02, .02, .1, .1, .5, .02, 4, 4, .02]
N_CAM = len(SCALE_CAM)


def cone_start(radius, apex=2.0):
    """The cone closest to the circle of this radius around a face corner, so cones get a fair start."""
    t = np.linspace(0, np.pi / 2, 40)
    uv = np.c_[1 - radius * np.cos(t), 1 - radius * np.sin(t)]
    sol = least_squares(lambda p: cut_distance(uv, "cone", p[0], p[1])[:, 0], [apex, 0.6])
    return sol.x


def fit(kind, step):
    photos = [Photo(n, step) for n in PICKS]
    shape = np.array(START)
    if kind == "cone":
        shape[:2] = cone_start(shape[1])
        shape[2:4] = cone_start(shape[3])
        print("cone start", np.round(shape[:4], 3))
    for ph in photos:
        print(ph.name, "start", np.round(np.mean((ph.obs > 0.5) == (predict(ph.cam, ph.px, shape, kind) > 0.5)), 3))

    def camera_pass(ph, blur=0.8):
        obs = map_coordinates(cv2.GaussianBlur(ph.mask, (0, 0), blur), [ph.px[:, 1], ph.px[:, 0]], order=1)
        res = lambda c: np.r_[predict(c, ph.px, shape, kind, blur) - obs, priors(c, ph.centre)]
        ph.cam = least_squares(res, ph.cam, loss="soft_l1", f_scale=0.3, x_scale=SCALE_CAM,
                               diff_step=1e-6, max_nfev=60).x

    # blurred first, so that a rough start still slides into place
    for ph in photos:
        for blur in (6.0, 3.0, 1.5):
            camera_pass(ph, blur)
            ph.sample()

    def shape_pass():
        res = lambda s: np.concatenate([predict(ph.cam, ph.px, s, kind) - ph.obs for ph in photos])
        return least_squares(res, shape, loss="soft_l1", f_scale=0.3, diff_step=1e-6,
                             x_scale=[.05, .02, .05, .02, .01, .01, .01], max_nfev=60)

    for round_ in range(4):
        for ph in photos:
            camera_pass(ph)
            ph.sample()
        sol = shape_pass()
        shape = sol.x
        print(round_, "cost", round(float(sol.cost), 1), "shape", np.round(shape, 4))

    # everything at once
    n = len(photos)
    p0 = np.r_[np.concatenate([ph.cam for ph in photos]), shape]

    def res(p):
        return np.concatenate([np.r_[predict(p[N_CAM * i:N_CAM * (i + 1)], ph.px, p[N_CAM * n:], kind) - ph.obs,
                                     priors(p[N_CAM * i:N_CAM * (i + 1)], ph.centre)]
                               for i, ph in enumerate(photos)])

    sol = least_squares(res, p0, loss="soft_l1", f_scale=0.3, diff_step=1e-6,
                        x_scale=SCALE_CAM * n + [.05, .02, .05, .02, .01, .01, .01], max_nfev=80)
    shape = sol.x[N_CAM * n:]
    result = {"kind": kind, "cost": float(sol.cost),
              "shape": dict(zip(["cs", "bs", "cw", "bw", "margin", "edge", "round"], shape.tolist())),
              "cameras": {}}
    for i, ph in enumerate(photos):
        cam = sol.x[N_CAM * i:N_CAM * (i + 1)]
        got = predict(cam, ph.px, shape, kind) > 0.5
        want = ph.obs > 0.5
        dice = 2 * (got & want).sum() / (got.sum() + want.sum())
        result["cameras"][ph.name] = {"p": cam.tolist(), "dice": float(dice)}
        print(ph.name, "dice", round(float(dice), 4))
    print("joint cost", round(float(sol.cost), 1), "shape", np.round(shape, 4))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"fit-{kind}.json").write_text(json.dumps(result, indent=1))


# the third picture is a composite: the cube is to the right of its box
LEFT_OF_CUBE = {"cubicle": 440}


def silhouette(name, img):
    """The photo's outline of the cube: the contour of everything that is not the white backdrop."""
    fg = (img.min(axis=2) < 232).astype(np.uint8)
    fg[:, : LEFT_OF_CUBE.get(name, 0)] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5)))
    return max(cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0]


def rounded_cube(radius):
    """Points on the cube's rounded corners, whose projections' convex hull is the model's outline."""
    t = np.linspace(0, np.pi / 2, 7)
    octant = np.array([(np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)) for a in t for b in t])
    return np.vstack([np.array(s) * (1 - radius + radius * octant) for s in itertools.product((1, -1), repeat=3)])


CUBE_SKIN = rounded_cube(0.9 / 28.5)


def outline_error(cam, contour):
    """Signed distance in pixels from the photo's outline points to the model's outline."""
    hull = cv2.convexHull(project(cam, CUBE_SKIN).astype(np.float32))
    return np.array([cv2.pointPolygonTest(hull, (float(x), float(y)), True) for x, y in contour])


def fit_cameras():
    """The layover's cameras: the model is held at the app's design values and only each camera is
    fitted, so nothing about the puzzle can bend to suit a photo. Writes fit-out/mosaic/cameras.json,
    read by render.gen.ts."""
    shape = np.array(DESIGN)
    out = []
    for name in PICKS:
        ph = Photo(name, 2)
        contour = silhouette(name, ph.img)[::5]
        for blur in (6.0, 3.0, 1.5, 0.8, 0.8):
            obs = map_coordinates(cv2.GaussianBlur(ph.mask, (0, 0), blur), [ph.px[:, 1], ph.px[:, 0]], order=1)
            res = lambda c: np.r_[predict(c, ph.px, shape, "sphere", blur) - obs, priors(c, ph.centre),
                                  0.6 * outline_error(c, contour)]
            ph.cam = least_squares(res, ph.cam, loss="soft_l1", f_scale=0.3, x_scale=SCALE_CAM,
                                   diff_step=1e-6, max_nfev=150).x
            ph.sample()
        c = ph.cam
        h, w = ph.mask.shape
        out.append({"name": name, "width": SCALE * w, "height": SCALE * h, "R": cv2.Rodrigues(c[:3])[0].ravel().tolist(),
                    "t": c[3:6].tolist(), "f": (SCALE * focal(c)).tolist(), "c": (SCALE * c[7:9]).tolist()})
        print(name, "camera fitted, distance", round(float(np.linalg.norm(c[3:6])), 1),
              "outline error px", round(float(np.median(np.abs(outline_error(c, contour)))), 2))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "cameras.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cameras", action="store_true", help="fit only the cameras, for the layover")
    ap.add_argument("--kind", default="sphere", choices=["sphere", "cone"])
    ap.add_argument("--step", type=int, default=2)
    args = ap.parse_args()
    if args.cameras:
        fit_cameras()
    else:
        fit(args.kind, args.step)
