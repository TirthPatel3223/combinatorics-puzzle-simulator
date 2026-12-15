"""Project the app's 3D CSG bodies + stickers in perspective with an exact per-pixel Z-buffer.

    npx vitest run -c tools/sunflower/vitest.config.ts export_mesh
    python -u -I tools/sunflower/perspective_check.py

Writes fit-out/sunflower/perspective_cubezz1.png and perspective_ziicube3_turned.png.
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "sunflower" / "photos"
OUT = ROOT / "fit-out" / "sunflower"

FACE_BGR = {
    "U": (240, 244, 244),
    "D": (0, 213, 255),
    "F": (71, 158, 0),
    "B": (173, 70, 0),
    "R": (58, 30, 196),
    "L": (0, 88, 255),
}


def raster_zbuf(
    img: np.ndarray,
    mask: np.ndarray,
    zbuf: np.ndarray,
    uv: np.ndarray,
    zs: np.ndarray,
    tris: np.ndarray,
    col: tuple[int, int, int],
    is_sticker: bool,
    z_bias: float = 0.0,
) -> None:
    """Exact per-pixel barycentric Z-buffer rasterizer for visible triangles."""
    h, w = zbuf.shape
    p0 = uv[tris[:, 0]]
    p1 = uv[tris[:, 1]]
    p2 = uv[tris[:, 2]]
    z0 = zs[tris[:, 0]] + z_bias
    z1 = zs[tris[:, 1]] + z_bias
    z2 = zs[tris[:, 2]] + z_bias

    areas = (p1[:, 0] - p0[:, 0]) * (p2[:, 1] - p0[:, 1]) - (p2[:, 0] - p0[:, 0]) * (p1[:, 1] - p0[:, 1])
    keep = np.abs(areas) > 0.05
    p0, p1, p2 = p0[keep], p1[keep], p2[keep]
    z0, z1, z2 = z0[keep], z1[keep], z2[keep]
    areas = areas[keep]

    for i in range(len(areas)):
        x0, y0 = p0[i]
        x1, y1 = p1[i]
        x2, y2 = p2[i]
        xmin = max(0, int(np.floor(min(x0, x1, x2))))
        xmax = min(w - 1, int(np.ceil(max(x0, x1, x2))))
        ymin = max(0, int(np.floor(min(y0, y1, y2))))
        ymax = min(h - 1, int(np.ceil(max(y0, y1, y2))))
        if xmin > xmax or ymin > ymax:
            continue
        area = areas[i]
        xs = np.arange(xmin, xmax + 1, dtype=np.float32)[None, :]
        ys = np.arange(ymin, ymax + 1, dtype=np.float32)[:, None]
        w0 = ((x1 - xs) * (y2 - ys) - (x2 - xs) * (y1 - ys)) / area
        w1 = ((x2 - xs) * (y0 - ys) - (x0 - xs) * (y2 - ys)) / area
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-3) & (w1 >= -1e-3) & (w2 >= -1e-3)
        if not np.any(inside):
            continue
        zp = w0 * z0[i] + w1 * z1[i] + w2 * z2[i]
        sub_z = zbuf[ymin : ymax + 1, xmin : xmax + 1]
        hit = inside & (zp < sub_z)
        if not np.any(hit):
            continue
        sub_z[hit] = zp[hit]
        img[ymin : ymax + 1, xmin : xmax + 1][hit] = col
        mask[ymin : ymax + 1, xmin : xmax + 1][hit] = 255 if is_sticker else 0


def project_scene(
    stickers: list[dict],
    bodies: dict,
    mats_key: str,
    rvec: np.ndarray,
    tvec: np.ndarray,
    K: np.ndarray,
    w: int,
    h: int,
    rot_world: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Render both black CSG bodies and colored CSG stickers using exact per-pixel Z-buffering."""
    R_cam, _ = cv2.Rodrigues(rvec)
    rw = rot_world

    img = np.full((h, w, 3), 245, np.uint8)
    mask = np.zeros((h, w), np.uint8)
    zbuf = np.full((h, w), np.inf, np.float32)

    shape_verts = [np.array(sb["verts"]) for sb in bodies["shapes"]]
    shape_tris = [np.array(sb["tris"]) for sb in bodies["shapes"]]

    for s_idx, mat_flat in zip(bodies["pieceShapes"], bodies[mats_key]):
        m = np.array(mat_flat).reshape(3, 3)
        pts3 = (shape_verts[s_idx] @ m.T) @ rw.T
        cam_pts = pts3 @ R_cam.T + tvec.reshape(1, 3)
        tris = shape_tris[s_idx]
        p0, p1, p2 = cam_pts[tris[:, 0]], cam_pts[tris[:, 1]], cam_pts[tris[:, 2]]
        n = np.cross(p1 - p0, p2 - p0)
        vis = np.einsum("ij,ij->i", n, -p0) > 0
        if not np.any(vis):
            continue
        proj, _ = cv2.projectPoints(pts3, rvec, tvec, K, None)
        raster_zbuf(img, mask, zbuf, proj.reshape(-1, 2), cam_pts[:, 2], tris[vis], (24, 24, 28), False)

    for s in stickers:
        pts3 = np.array(s["verts"]) @ rw.T
        cam_pts = pts3 @ R_cam.T + tvec.reshape(1, 3)
        tris = np.array(s["tris"])
        p0, p1, p2 = cam_pts[tris[:, 0]], cam_pts[tris[:, 1]], cam_pts[tris[:, 2]]
        n = np.cross(p1 - p0, p2 - p0)
        vis = np.einsum("ij,ij->i", n, -p0) > 0
        if not np.any(vis):
            continue
        proj, _ = cv2.projectPoints(pts3, rvec, tvec, K, None)
        raster_zbuf(
            img, mask, zbuf, proj.reshape(-1, 2), cam_pts[:, 2], tris[vis], FACE_BGR[s["face"]], True, z_bias=-0.002,
        )

    return img, mask > 0


def fit_pnp_best_focal(obj_pts: np.ndarray, img_pts: np.ndarray, w: int, h: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    best = (1e9, None, None, None)
    for mult in np.linspace(1.2, 4.5, 34):
        f = float(w * mult)
        K = np.array([[f, 0, w / 2.0], [0, f, h / 2.0], [0, 0, 1.0]], float)
        ok, rv, tv = cv2.solvePnP(obj_pts, img_pts, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
        if not ok:
            continue
        proj, _ = cv2.projectPoints(obj_pts, rv, tv, K, None)
        err = float(np.sqrt(np.mean(np.sum((proj.reshape(-1, 2) - img_pts) ** 2, axis=1))))
        if err < best[0]:
            best = (err, rv, tv, K)
    return best[1], best[2], best[3]


def make_compare(photo: np.ndarray, render: np.ndarray, mask: np.ndarray) -> np.ndarray:
    blend = cv2.addWeighted(photo, 0.45, render, 0.55, 0)
    outlined = photo.copy()
    ctrs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(outlined, ctrs, -1, (0, 255, 255), 1)
    return np.hstack([photo, render, blend, outlined])


def dice(a: np.ndarray, b: np.ndarray) -> float:
    return float(2 * np.logical_and(a, b).sum() / max(1, a.sum() + b.sum()))


def main() -> None:
    stickers_solved = json.loads((OUT / "stickers.json").read_text())
    stickers_jumble = json.loads((OUT / "stickers_jumbled.json").read_text())
    bodies = json.loads((OUT / "bodies.json").read_text())

    # 1) Solved 3-face perspective check: cubezz_1.jpg (450x450: Top=Blue(-z), Left=Orange(-x), Right=White(+y))
    cz1 = cv2.imread(str(PHOTOS / "cubezz_1.jpg"))
    h, w = cz1.shape[:2]
    R_cz = np.array([[0.0, 1.0, 0.0], [0.0, 0.0, -1.0], [-1.0, 0.0, 0.0]])
    obj_cz = np.array([
        [ 1,  1,  1],
        [-1,  1,  1],
        [ 1,  1, -1],
        [-1,  1, -1],
        [-1, -1,  1],
        [ 1, -1, -1],
        [ 1, -1,  1],
    ], float)
    img_cz = np.array([
        [223.0, 134.0],
        [ 15.0,  75.0],
        [435.0,  68.0],
        [225.0,  16.0],
        [ 22.0, 344.0],
        [424.0, 342.0],
        [223.0, 434.0],
    ], float)
    rv_cz, tv_cz, K_cz = fit_pnp_best_focal(obj_cz, img_cz, w, h)
    ren_cz, msk_cz = project_scene(stickers_solved, bodies, "solvedMats", rv_cz, tv_cz, K_cz, w, h, R_cz)

    hsv = cv2.cvtColor(cz1, cv2.COLOR_BGR2HSV)
    sil = cv2.morphologyEx((hsv[:, :, 2] < 225).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    sil = cv2.erode(sil, np.ones((5, 5), np.uint8)) > 0
    photo_fg_cz = ((hsv[:, :, 2] > 140) | (hsv[:, :, 1] > 80)) & sil
    d_cz = dice(msk_cz & sil, photo_fg_cz)
    print(f"cubezz_1.jpg 3-face perspective Dice = {d_cz:.4f} (f={K_cz[0,0]:.1f})")
    cv2.imwrite(str(OUT / "perspective_cubezz1.png"), make_compare(cz1, ren_cz, msk_cz))

    # 2) Post-move 3D perspective check: ziicube_orig_3.jpg (900x900)
    z3 = cv2.imread(str(PHOTOS / "ziicube_orig_3.jpg"))
    hz, wz = z3.shape[:2]
    R_vis = np.eye(3)
    recolor = {"U": "R", "F": "D", "R": "B", "D": "L", "B": "U", "L": "F"}
    sj_col = [{**s, "face": recolor[s["face"]]} for s in stickers_jumble]

    obj_z3 = np.array([
        [-1,  1,  1],
        [ 1,  1, -1],
        [-1,  1, -1],
        [-1, -1,  1],
        [ 1, -1, -1],
        [ 1, -1,  1],
    ], float)
    img_z3 = np.array([
        [ 63.0, 180.0],
        [835.0, 146.0],
        [392.0,  54.0],
        [ 78.0, 748.0],
        [818.0, 738.0],
        [520.0, 856.0],
    ], float)
    rv3, tv3, K3 = fit_pnp_best_focal(obj_z3, img_z3, wz, hz)
    ren_z3, msk_z3 = project_scene(sj_col, bodies, "jumbledMats", rv3, tv3, K3, wz, hz, R_vis)

    hsv3 = cv2.cvtColor(z3, cv2.COLOR_BGR2HSV)
    mask_z3 = (hsv3[:, :, 1] > 75) & (hsv3[:, :, 2] > 70)
    valid_z3 = np.ones((hz, wz), bool)
    valid_z3[int(hz * 0.72) : int(hz * 0.78), :] = False
    d3 = dice(msk_z3[valid_z3], mask_z3[valid_z3])
    print(f"ziicube_orig_3.jpg turned-state 3D Dice = {d3:.4f} (f={K3[0,0]:.1f})")
    cv2.imwrite(str(OUT / "perspective_ziicube3_turned.png"), make_compare(z3, ren_z3, msk_z3))


if __name__ == "__main__":
    main()
