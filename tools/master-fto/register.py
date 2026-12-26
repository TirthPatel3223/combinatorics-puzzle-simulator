"""Registers photos of the mf8 Master FTO and flattens visible faces."""

from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
PHOTO_DIR = ROOT / "dev-assets" / "master-fto" / "photos"
OUT = ROOT / "fit-out" / "master-fto"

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

# Rough corner picks from debug_grid.png (refined by silhouette / visual inspection):
# tc_01 (black stickered): B top, U (White) front-left, R (Red) front-right
#   VTL=(511,174), VB=(770,127), VTR=(814,154), VBR=(864,399), VF=(610,473)
# scs_00 (stickerless): Peach top, Pink front-left, Green front-right
#   Note we map Peach=B, Pink=U, Green=R (or any cyclic octahedral symmetry; only face shape matters,
#   and we also verify colour scheme on tc_01!)
#   Wait: in scs_00, top face has 4 vertices? No, 3 vertices:
#   VTL=(352,18), VB=(755,56)? Wait: look at scs_00 top face: left-front=(307,100), right=(810,73), back-left=(352,18).
#   Let's check! In scs_00, Peach and Pink share the edge from (307,100) to (810,73)? No!
#   Look at scs_00: Pink's top vertex is (307,100). Pink's bottom-left is (200,500). Pink's bottom-right is (671,599).
#   Green's vertices are (307,100), (810,73), (671,599)!
#   Peach's vertices are (307,100), (810,73), (352,18)!
#   Wait: that means (307,100) is VTR? Let's check:
#   If Green = R (VTR, VF, VBR), Pink = F? Wait: if (307,100) is top-left of Green and top of Pink,
#   then Pink and Green share edge (307,100)-(671,599), and Peach and Green share edge (307,100)-(810,73),
#   and Peach and Pink share edge (307,100)-(hidden back-left? No, (352,18) is the back-left corner, wait:
#   (307,100) to (352,18) is Peach's left edge!).
#   Wait: around (307,100), Peach, Green, and Pink meet? Let's look at scs_00 in debug_grid.png!
#   At (307,100), Pink's top corner touches Green's top-left corner AND Peach's front-left corner,
#   AND on the far left of Pink, there is a thin sliver of an orange face!
#   So (307,100) is a 4-way vertex (Peach, Green, Pink, Orange-sliver)!
#   So around that 4-way vertex (say VF):
#     Top = Peach (U), Right = Green (R), Bottom = Pink? Wait: Pink is bottom-left!
#     Check: U=(VTL, VF, VTR), R=(VF, VBR, VTR), F=(VF, VBL, VBR), L=(VF, VTL, VBL)!
#     If VF = (307, 100):
#       Peach (U) = VTL?, VF=(307,100), VTR=(810,73)! Wait: U and R share edge VF-VTR = (307,100)-(810,73)! YES!
#       R = VF=(307,100), VBR=(671,599), VTR=(810,73)! YES!
#       Wait: Pink shares edge (307,100)-(671,599) with Green (R)!!
#       In our FACES table, R and F share edge VF-VBR!!
#       So Pink = F = (VF=(307,100), VBL=(200,500), VBR=(671,599))!!
#       And Peach = U = (VTL=(352,18)? Wait: (352,18) is top-left, then VTR=(810,73)!)
#       Wait: what about the edge from (352,18) to (810,73)? That's VTL-VTR!
#       Let's check if L=(VF, VTL, VBL) is the sliver on the left: (307,100)-(352,18)-(200,500)! YES, a sliver on the left!
#       Wait: then what is the hidden vertex VB? We don't even need VB; we have 5 visible corners:
#       VF=(307,100), VTR=(810,73), VBR=(671,599), VBL=(200,500), VTL=(352,18)!!
PHOTOS = {
    "tc_01": (
        "tc_mf8-master-fto_01.jpg",
        [VTL, VB, VTR, VBR, VF],
        [(512, 173), (763, 127), (791, 214), (864, 399), (610, 474)],
    ),
    "scs_00": (
        "scs_mf8-master-fto_00.jpg",
        [VTL, VTR, VBR, VBL, VF],
        [(349, 25), (797, 73), (660, 588), (194, 494), (304, 134)],
    ),
    "scs_01": (
        "scs_mf8-master-fto_01.jpg",
        [VTL, VTR, VBR, VBL, VF],
        [(338, 25), (808, 73), (667, 588), (191, 502), (329, 77)],
    ),
    # tc_00: Purple top (U), Yellow right (R), Green bottom-left (F), Red left (L)
    "tc_00": (
        "tc_mf8-master-fto_00.jpg",
        [VTL, VTR, VBR, VBL, VF],
        [(287, 57), (701, 109), (626, 537), (200, 474), (384, 187)],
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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, entry in PHOTOS.items():
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape)
        vis = visible_faces(cam)
        vis_names = [FACE_NAMES[f] for f in vis]
        print(f"{name:10s} rms={rms:5.2f} px   visible={vis_names}")
        # Draw projected vertices onto photo to verify alignment
        dbg = img.copy()
        proj_all = project(cam, MODEL, centre)
        for idx, pt in enumerate(proj_all):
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
