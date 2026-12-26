"""Registers photos of real ZePuzzles Master CTO and flattens every visible face.

Fits a pinhole camera (principal point at image centre) to the outer octahedron corners only,
so cuts and tile shapes remain an independent check.

    python tools/master-cto/register.py
"""

from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTO_DIR = ROOT / "dev-assets" / "master-cto" / "photos"
OUT = ROOT / "fit-out" / "master-cto"

S3 = np.sqrt(3)
S32 = np.sqrt(1.5)
# Rounded-corner support along each vertex axis for ZePuzzles Master CTO (vertexRadiusMm = 3.0 mm at 85 mm edge):
RV = 3.0 * np.sqrt(6) / 85.0
TIP_SCALE = ((1.0 - RV) * S3 + RV) / S3

U, R, F, L, B, D = range(6)
MODEL = np.array([
    [0.0, S3, 0.0],
    [S3, 0.0, 0.0],
    [0.0, 0.0, S3],
    [-S3, 0.0, 0.0],
    [0.0, 0.0, -S3],
    [0.0, -S3, 0.0],
])

FACES = [
    ("UFR", (U, F, R)),
    ("DFR", (F, D, R)),
    ("DFL", (F, L, D)),
    ("UFL", (U, L, F)),
    ("UBR", (U, R, B)),
    ("DBR", (R, D, B)),
    ("DBL", (D, L, B)),
    ("UBL", (U, B, L)),
]
FACE_NAMES = [f[0] for f in FACES]
NORMALS = np.array([
    np.cross(MODEL[b] - MODEL[a], MODEL[c] - MODEL[a]) for _, (a, b, c) in FACES
])
NORMALS = NORMALS / np.linalg.norm(NORMALS, axis=1, keepdims=True)

PHOTOS = {
    "tc_01": (
        "tc_zepuzzles-master-cto_01.jpg",
        [F, L, U, R, D],
        [(374, 422), (833, 196), (704, 756), (186, 615), (288, 93)],
    ),
    "tc_02": (
        "tc_zepuzzles-master-cto_02.png",
        [B, L, D, R, U],
        [(685, 535), (195, 298), (699, 175), (812, 650), (346, 815)],
    ),
    "tc_05": (
        "tc_zepuzzles-master-cto_05.jpg",
        [F, R, D, L, U],
        [(252, 248), (293, 166), (348, 360), (123, 434), (72, 200)],
    ),
    "cubein_03": (
        "cubein_mcto_03.jpg",
        [F, D, L, U, R],
        [(328, 296), (163, 89), (700, 136), (637, 688), (93, 622)],
    ),
}

SIZE = 1000
SIDE = 920.0
H = SIDE * np.sqrt(3) / 2
FACE_2D = np.float32([
    [SIZE / 2, (SIZE - H) / 2],
    [SIZE / 2 - SIDE / 2, (SIZE + H) / 2],
    [SIZE / 2 + SIDE / 2, (SIZE + H) / 2],
])


def photo_corners(name):
    file, _, rough = PHOTOS[name]
    img = cv2.imread(str(PHOTO_DIR / file))
    return img, np.array(rough, float)


def project(p, pts, centre):
    rot, _ = cv2.Rodrigues(p[:3])
    q = pts @ rot.T + p[3:6]
    return p[6] * q[:, :2] / q[:, 2:] + centre


def eye_of(p):
    rot, _ = cv2.Rodrigues(p[:3])
    return -rot.T @ p[3:6]


def fit_camera(entry, corners, shape):
    _, verts, _ = entry
    centre = np.array([shape[1] / 2, shape[0] / 2])
    width = np.ptp(corners[:, 0])
    # Outer tips are rounded by vertexRadiusMm; keep sharp/outer fit accurate.
    pts_fit = MODEL[verts].copy()
    pts_fit[1:] *= TIP_SCALE

    def res(p):
        got = project(p, pts_fit, centre)
        return np.r_[(got - corners).ravel(), 0.005 * width * np.log(max(1.0, p[6]) / (3.5 * width))]

    rng = np.random.default_rng(7)
    best = None
    for _ in range(120):
        rvec = rng.normal(size=3)
        rvec *= rng.uniform(0, np.pi) / (np.linalg.norm(rvec) + 1e-9)
        f = rng.uniform(1.2, 4.0) * width
        x0 = np.r_[rvec, 0, 0, f * 3.5 / width, f]
        r = least_squares(res, x0, x_scale=[1, 1, 1, 1, 1, 5, f], max_nfev=300)
        if r.x[6] > 50 and r.x[5] > 1.5:
            if best is None or r.cost < best.cost:
                best = r
            if r.cost < 5:
                break
    got = project(best.x, pts_fit, centre)
    rms = float(np.sqrt(np.mean((got - corners) ** 2) * 2))
    return best.x, centre, rms


def visible_faces(cam):
    eye = eye_of(cam)
    out = []
    for f, (_, (a, b, c)) in enumerate(FACES):
        center = MODEL[[a, b, c]].mean(axis=0)
        d = eye - center
        if d @ NORMALS[f] / np.linalg.norm(d) > 0.35:
            out.append(f)
    return out


def face_homography(cam, centre, face_idx):
    _, verts = FACES[face_idx]
    pts3d = np.vstack([MODEL[list(verts)], MODEL[list(verts)].mean(axis=0, keepdims=True)])
    img_pts = project(cam, pts3d, centre).astype(np.float32)
    best_h, best_y = None, 1e9
    tri_mean = FACE_2D.mean(axis=0, keepdims=True)
    for shift in range(3):
        cand3 = np.roll(FACE_2D, shift, axis=0)
        cand4 = np.vstack([cand3, tri_mean]).astype(np.float32)
        top_y = img_pts[shift][1]
        if top_y < best_y:
            best_y = top_y
            best_h = cv2.getPerspectiveTransform(cand4, img_pts)
    return best_h


def flatten(img, hom, nearest=False):
    flags = cv2.WARP_INVERSE_MAP | (cv2.INTER_NEAREST if nearest else cv2.INTER_LINEAR)
    return cv2.warpPerspective(img, hom, (SIZE, SIZE), flags=flags)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, entry in PHOTOS.items():
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape)
        vis = visible_faces(cam)
        vis_names = [FACE_NAMES[f] for f in vis]
        print(f"{name:10s} rms={rms:5.2f} px   visible={vis_names}")
        dbg = img.copy()
        proj_all = project(cam, MODEL, centre)
        for pt in proj_all:
            cv2.circle(dbg, tuple(np.int32(np.round(pt))), 5, (0, 255, 0), -1)
        for pt in corners:
            cv2.circle(dbg, tuple(np.int32(np.round(pt))), 7, (0, 0, 255), 2)
        cv2.imwrite(str(OUT / f"cam_{name}.png"), dbg)
        for f in vis:
            hom = face_homography(cam, centre, f)
            flat = flatten(img, hom)
            cv2.imwrite(str(OUT / f"rect_{name}_{FACE_NAMES[f]}.png"), flat)


if __name__ == "__main__":
    main()
