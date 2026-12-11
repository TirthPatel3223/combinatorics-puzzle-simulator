"""Fit a pinhole camera to each reference photo, for the layover check.

Photos (Wikimedia Commons, see docs/square-1.md) go in dev-assets/square1/, which git ignores:
solved.jpg, half-slice.jpg, scrambled.jpg. Writes fit-out/square1/cameras.json, the solved cube's
faces rectified to squares, and each photo's silhouette.

  python -I tools/square1/fit.py
"""
import json
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "square1"
OUT = ROOT / "fit-out" / "square1"
OUT.mkdir(parents=True, exist_ok=True)
MID = 0.28  # half the middle layer's height; checked by these fits
R15 = 1 / np.cos(np.radians(15))


def project(p, X):
    """p = [focal, rodrigues x3, translation x3, centre x2]"""
    P = X @ cv2.Rodrigues(p[1:4])[0].T + p[4:7]
    return p[0] * P[:, :2] / P[:, 2:] + p[7:9]


def fit(model, pixels, size):
    X, x = np.array(model, float), np.array(pixels, float)
    W, H = size
    best = None
    for focal in (900, 1500, 3000):
        K = np.array([[focal, 0, W / 2], [0, focal, H / 2], [0, 0, 1]], float)
        _, rv, tv = cv2.solvePnP(X, x, K, None, flags=cv2.SOLVEPNP_SQPNP)
        # the pictures are cropped, so the optical centre is free, but not far from the middle
        res = lambda p: np.r_[(project(p, X) - x).ravel(), (p[7:9] - [W / 2, H / 2]) * 0.05]
        sol = least_squares(res, np.r_[focal, rv.ravel(), tv.ravel(), W / 2, H / 2], loss="soft_l1")
        if best is None or sol.cost < best.cost:
            best = sol
    return best.x, np.linalg.norm(project(best.x, X) - x, axis=1)


def silhouette(img):
    """The puzzle: everything not reached by a flood of the white background."""
    near_white = (img.min(axis=2) > 244).astype(np.uint8)
    n, labels = cv2.connectedComponents(near_white, connectivity=4)
    edge = set(np.r_[labels[0], labels[-1], labels[:, 0], labels[:, -1]]) - {0}
    return (~(np.isin(labels, list(edge)) & (near_white > 0))).astype(np.uint8) * 255


def stickers(img):
    """Sticker pixels: strongly coloured, or bright enough to be a white one; the plastic is black."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    sat, val = hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    mask = (((sat > 105) & (val > 48)) | (val > 150)) & (silhouette(img) > 0)
    return cv2.morphologyEx(mask.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def solved_points(img):
    """The six corners of the outline (each the meeting of two lines fitted to its sides) and the
    front corner of the cube, read off the picture."""
    H, W = img.shape[:2]
    cont = max(cv2.findContours(silhouette(img), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    cont = cont[:, 0, :].astype(float)
    rough = {"T": (293, 24), "UR": (545, 161), "LR": (499, 389), "B": (293, 577), "LL": (82, 394), "UL": (40, 159)}
    order = ["T", "UR", "LR", "B", "LL", "UL"]
    lines = []
    for i, a in enumerate(order):
        p, q = np.array(rough[a], float), np.array(rough[order[(i + 1) % 6]], float)
        d = (q - p) / np.linalg.norm(q - p)
        n = np.array([-d[1], d[0]])
        outward = n if (p - [W / 2, H / 2]) @ n > 0 else -n
        t = (cont - p) @ d / np.linalg.norm(q - p)
        pts = cont[(t > 0.08) & (t < 0.92) & (np.abs((cont - p) @ n) < 9)]
        for _ in range(4):  # keep the outermost run: the gaps between layers notch the outline
            vx, vy, x0, y0 = cv2.fitLine(pts.astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
            ln = np.array([-vy, vx])
            ln = ln if ln @ outward > 0 else -ln
            pts = pts[(pts - [x0, y0]) @ ln > -1.2]
        lines.append((np.array([x0, y0]), np.array([vx, vy])))
    corners = {}
    for i in range(6):
        (p, d), (q, e) = lines[i], lines[(i + 1) % 6]
        corners[order[(i + 1) % 6]] = p + np.linalg.solve(np.array([d, -e]).T, q - p)[0] * d
    corners["C"] = np.array([294.0, 348.5])
    # photo frame: top +y, the face with the split middle +z, the other +x
    model = {"T": (-1, 1, -1), "UL": (-1, 1, 1), "UR": (1, 1, -1), "C": (1, 1, 1),
             "LL": (-1, -1, 1), "LR": (1, -1, -1), "B": (1, -1, 1)}
    return [model[n] for n in corners], [corners[n] for n in corners]


def at(angle, y, r=R15):
    """A point of the outline: `angle` degrees on the top view, 0 to the right, 90 to the back."""
    a = np.radians(angle)
    return (r * np.cos(a), y, -r * np.sin(a))


# Points read off the other two pictures, as (model point in the photo's own frame, pixel).
# half-slice.jpg: the still half is on the left. Its top layer is a corner and four edges.
HALF = [
    (at(105, 1), (199, 91)), (at(135, 1, np.sqrt(2)), (83, 116)), (at(165, 1), (95, 209)),
    (at(195, 1), (108, 287)), (at(225, 1), (176, 354)), (at(255, 1), (276, 377)),
    (at(285, 1), (374, 357)), (at(225, MID), (194, 416)), (at(255, MID), (278, 440)),
    (at(285, MID), (373, 424)),
]
# scrambled.jpg: the top layer reads, clockwise from the back: corner, two edges, corner, two edges,
# corner, two edges. Angles are in the top layer's own frame.
SCRAMBLED = [
    # outline of the top face, from the back-right corner piece, clockwise seen from above
    (at(90, 1), (278, 67)), (at(60, 1, np.sqrt(2)), (381, 35)), (at(30, 1), (439, 108)),
    (at(0, 1), (489, 171)), (at(-30, 1), (495, 245)), (at(-60, 1, np.sqrt(2)), (502, 357)),
    (at(-90, 1), (350, 345)), (at(-120, 1), (238, 343)), (at(-150, 1), (153, 295)),
    (at(180, 1, np.sqrt(2)), (46, 229)), (at(150, 1), (136, 147)), (at(120, 1), (197, 91)),
    # feet of the upright edges of the top layer's front faces
    (at(-60, MID, np.sqrt(2)), (478, 437)), (at(-90, MID), (345, 428)), (at(-120, MID), (239, 411)),
]


def face_points(face, u, v):
    """u to the right, v down, both in [-1, 1], looking straight at the face."""
    one = np.ones_like(u)
    return {"front": np.stack([u, -v, one], -1), "right": np.stack([one, -v, -u], -1),
            "top": np.stack([u, one, v], -1)}[face]


def main():
    cameras = {}
    for name in ("solved", "half-slice", "scrambled"):
        img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
        H, W = img.shape[:2]
        if name == "solved":
            model, pixels = solved_points(img)
        else:
            model, pixels = zip(*(HALF if name == "half-slice" else SCRAMBLED))
        p, err = fit(model, pixels, (W, H))
        print(f"{name}: focal {p[0]:.0f} px, reprojection error median {np.median(err):.1f} px, max {err.max():.1f} px")
        cameras[name] = {"width": W, "height": H, "f": p[0], "R": cv2.Rodrigues(p[1:4])[0].ravel().tolist(),
                         "t": p[4:7].tolist(), "c": p[7:9].tolist(), "errors": err.round(2).tolist()}
        (OUT / f"{name}.silhouette").write_bytes(silhouette(img).tobytes())
        mask = stickers(img)
        (OUT / f"{name}.stickers").write_bytes(mask.tobytes())
        cv2.imwrite(str(OUT / f"{name}-stickers.png"), mask)
        if name == "solved":
            S = 600
            g = (np.arange(S) + 0.5) / S * 2 - 1
            u, v = np.meshgrid(g, g)
            for face in ("front", "right", "top"):
                uv = project(p, face_points(face, u, v).reshape(-1, 3)).reshape(S, S, 2).astype(np.float32)
                cv2.imwrite(str(OUT / f"face-{face}.png"), cv2.remap(img, uv[..., 0], uv[..., 1], cv2.INTER_CUBIC))
    (OUT / "cameras.json").write_text(json.dumps(cameras))


if __name__ == "__main__":
    main()
