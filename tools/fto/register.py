"""Registers photos of real Face-Turning Octahedra (FTO) and flattens every face they show.

Fits a pinhole camera (principal point at image centre) to the outer octahedron outline only,
so cuts and sticker shapes remain an independent check. Each visible face is warped onto a
canonical equilateral triangle in a 1000x1000 image.

    python tools/fto/register.py
"""

from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTO_DIR = ROOT / "dev-assets" / "fto" / "photos"
OUT = ROOT / "fit-out" / "fto"

S3 = np.sqrt(3)
S32 = np.sqrt(1.5)

VF, VB, VTR, VTL, VBR, VBL = range(6)
MODEL = np.array([
    [0.0, 0.0, S3],
    [0.0, 0.0, -S3],
    [S32, S32, 0.0],
    [-S32, S32, 0.0],
    [S32, -S32, 0.0],
    [-S32, -S32, 0.0],
])

FACES = [
    ("U", (VTL, VF, VTR)),
    ("F", (VF, VBL, VBR)),
    ("R", (VF, VBR, VTR)),
    ("L", (VF, VTL, VBL)),
    ("B", (VTR, VB, VTL)),
    ("D", (VB, VBR, VBL)),
    ("BR", (VTR, VBR, VB)),
    ("BL", (VTL, VB, VBL)),
]
FACE_NAMES = [f[0] for f in FACES]
NORMALS = np.array([
    np.cross(MODEL[b] - MODEL[a], MODEL[c] - MODEL[a]) for _, (a, b, c) in FACES
])
NORMALS = NORMALS / np.linalg.norm(NORMALS, axis=1, keepdims=True)

PHOTOS = {
    "qiyi_00": (
        "scs_qiyi-fto-magnetic-tiled_00.jpg",
        [VBR, VF, VBL, VTL, VB, VTR],
        [(498, 15), (792, 128), (712, 515), (512, 612), (295, 495), (225, 138)],
        False,
    ),
    "qiyi_02": (
        "scs_qiyi-fto-magnetic-tiled_02.jpg",
        [VTL, VBL, VF, VBR, VTR, VB],
        [(511, 17), (788, 136), (754, 510), (503, 611), (289, 439), (235, 135)],
        False,
    ),
    "qiyi_03": (
        "scs_qiyi-fto-magnetic-tiled_03.jpg",
        [VBR, VF, VBL, VTL, VB, VTR],
        [(737, 181), (892, 286), (869, 535), (689, 617), (570, 517), (512, 260)],
        False,
    ),
    "tc_qiyi_00": (
        "tc_qiyi-fto-tiled_00.jpg",
        [VTL, VB, VTR, VBR, VF],
        [(433, 212), (716, 195), (679, 221), (817, 485), (512, 534)],
        False,
    ),
    # LanLan FTO (black body, stickered) - independent manufacturer
    # Left puzzle in tc_lanlan-octahedron_00.jpg: White=U, Purple=L, Orange=BL, Blue=B
    "lanlan_00": (
        "tc_lanlan-octahedron_00.jpg",
        [VTR, VF, VBL, VB, VTL],
        [(114, 73), (464, 152), (362, 560), (14, 412), (100, 315)],
        False,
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
    file, _, rough, _ = PHOTOS[name]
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
    _, verts, _, _ = entry
    centre = np.array([shape[1] / 2, shape[0] / 2])
    width = np.ptp(corners[:, 0])

    def res(p):
        got = project(p, MODEL[verts], centre)
        return np.r_[(got - corners).ravel(), 0.005 * width * np.log(max(1.0, p[6]) / (3.5 * width))]

    rng = np.random.default_rng(7)
    best = None
    for _ in range(100):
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
    got = project(best.x, MODEL[verts], centre)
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


def sticker_mask(flat, dark_thresh=155):
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
    return (gray > dark_thresh) | ((hsv[..., 1] > 70) & (hsv[..., 2] > 55))


def align_to(mask, model, roi):
    # Fast search at 250x250, then apply exact transform at full SIZE
    S_DS = 250
    sc = S_DS / SIZE
    m_ds = cv2.resize(mask.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST)
    mod_ds = cv2.resize((model & roi).astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    roi_ds = cv2.resize(roi.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    cy_ds = FACE_2D[:, 1].mean() * sc
    best = (0.0, (0, 0, 1.0))
    for scale in np.linspace(0.98, 1.02, 9):
        for dx in range(-20, 21, 4):
            for dy in range(-20, 21, 4):
                A = np.float32([[scale, 0, dx * sc + (S_DS / 2) * (1 - scale)], [0, scale, dy * sc + cy_ds * (1 - scale)]])
                m = cv2.warpAffine(m_ds, A, (S_DS, S_DS), flags=cv2.INTER_NEAREST) > 0
                a = m & roi_ds
                s = 2 * (a & mod_ds).sum() / (a.sum() + mod_ds.sum() + 1e-9)
                if s > best[0]:
                    best = (s, (dx, dy, scale))
    dx, dy, scale = best[1]
    A = np.float32([[scale, 0, dx + 500 * (1 - scale)], [0, scale, dy + FACE_2D[:, 1].mean() * (1 - scale)]])
    return cv2.warpAffine(mask.astype(np.uint8), A, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0, (dx, dy, scale)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, entry in PHOTOS.items():
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape)
        vis = visible_faces(cam)
        vis_names = [FACE_NAMES[f] for f in vis]
        print(f"{name:12s} rms={rms:5.2f} px   visible={vis_names}")
        for f in vis:
            hom = face_homography(cam, centre, f)
            flat = flatten(img, hom)
            cv2.imwrite(str(OUT / f"rect_{name}_{FACE_NAMES[f]}.png"), flat)


if __name__ == "__main__":
    main()
