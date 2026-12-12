"""3D perspective & jumble pose verification for LanLan Flower Copter.

    npx vitest run -c tools/flowercopter/vitest.config.ts export_scene
    python -u tools/flowercopter/perspective_check.py
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "flower-copter" / "photos"
OUT = ROOT / "fit-out" / "flowercopter"

W, H = 560, 560


def rot_y(deg: float) -> np.ndarray:
    a = np.deg2rad(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_x(deg: float) -> np.ndarray:
    a = np.deg2rad(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_z(deg: float) -> np.ndarray:
    a = np.deg2rad(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def raster_mesh(
    mesh: dict,
    R_world: np.ndarray,
    fov_deg: float = 28.0,
    cam_dist: float = 7.2,
    cx: float = W / 2,
    cy: float = H / 2,
) -> tuple[np.ndarray, np.ndarray]:
    """Painter's algorithm perspective rasterizer over 3D triangles."""
    v = np.asarray(mesh["verts"], dtype=np.float64).reshape(-1, 3) @ R_world.T
    tris = np.asarray(mesh["tris"], dtype=np.int32).reshape(-1, 3)
    cols = np.asarray(mesh["colors"], dtype=np.float64).reshape(-1, 4)

    p0 = v[tris[:, 0]]
    p1 = v[tris[:, 1]]
    p2 = v[tris[:, 2]]
    n = np.cross(p1 - p0, p2 - p0)
    nlen = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.maximum(nlen, 1e-12)
    cen = (p0 + p1 + p2) / 3.0
    is_sticker = cols[:, 3] > 0.5

    view_dir = np.array([0.0, 0.0, cam_dist]) - cen
    facing = np.sum(n * view_dir, axis=1) > 0
    tris_f = tris[facing]
    cols_f = cols[facing, :3]
    n_f = n[facing]
    z_key = cen[facing, 2] + np.where(is_sticker[facing], 0.025, 0.0)
    z_order = np.argsort(z_key)

    light = np.array([0.35, 0.65, 0.85])
    light /= np.linalg.norm(light)
    shade = np.clip(0.38 + 0.62 * np.maximum(0.0, n_f @ light), 0.18, 1.0)

    f_px = (H / 2.0) / np.tan(np.deg2rad(fov_deg / 2.0))
    zc = cam_dist - v[:, 2]
    proj = np.column_stack([cx + (v[:, 0] * f_px) / zc, cy - (v[:, 1] * f_px) / zc])

    img = np.full((H, W, 3), 245, np.uint8)
    sil = np.zeros((H, W), np.uint8)
    for idx in z_order:
        tri = tris_f[idx]
        pts = np.round(proj[tri] * 16).astype(np.int32)
        bgr = tuple(int(np.clip(c * shade[idx], 0, 255)) for c in cols_f[idx])
        cv2.fillConvexPoly(img, pts, bgr, cv2.LINE_AA, 4)
        cv2.fillConvexPoly(sil, pts, 255, cv2.LINE_8, 4)
    return img, sil


def make_comparison(photo: np.ndarray, render: np.ndarray, sil: np.ndarray, title: str) -> np.ndarray:
    blend = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    edges = cv2.Canny(render, 50, 140)
    outline = photo.copy()
    outline[edges > 0] = (0, 255, 255)
    cnts, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(outline, cnts, -1, (0, 220, 0), 2)
    row = np.hstack([photo, render, blend, outline])
    cv2.putText(row, title, (16, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (20, 20, 20), 3, cv2.LINE_AA)
    cv2.putText(row, title, (16, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 1, cv2.LINE_AA)
    return row


def main() -> None:
    poses = json.loads((OUT / "poses.json").read_text())

    # 1. cubicle_1.jpg: Top=Blue(-Z), Front-Left=Yellow(-Y), Front-Right=Orange(-X)
    # In BOY: +X=Red, +Y=White, +Z=Green; -X=Orange, -Y=Yellow, -Z=Blue.
    # Rotate (-Z)->+Y (rot_x(+90)) => -Y goes to +Z, -X stays -X.
    # Then rot_y(-45) puts -Y (Yellow) Front-Left and -X (Orange) Front-Right!Wait:
    # Let's check: rot_y(theta) sends +X -> (cos, 0, -sin), +Z -> (sin, 0, cos).
    # So -Z (Yellow? No, after rot_x(+90): (x, y, z) -> (x, -z, y)):
    #   -Z(Blue) -> +Y(Up); -Y(Yellow) -> -Z(Back); +Y(White) -> +Z(Front); -X(Orange) -> -X(Left)!
    # We want -Z(Blue)->+Y(Up), -Y(Yellow)->Front-Left, -X(Orange)->Front-Right:
    # rot_x(90) then rot_y(135):
    #   -Y(Yellow, at (0,0,-1)) -> rot_y(135) -> (-0.707, 0, +0.707) = Front-Left? No:
    #   rot_y(135) * (0,0,-1) = (-sin135, 0, -cos135) = (-0.707, 0, +0.707) -> Front-Left!
    #   rot_y(135) * (-1,0,0) = (-cos135, 0, +sin135) = (+0.707, 0, +0.707) -> Front-Right!
    R_cub = rot_x(25) @ rot_y(135) @ rot_x(90)
    cub = cv2.imread(str(PHOTOS / "cubicle_1.jpg"))
    # Cube occupies x in [450..845], y in [95..500]
    cub_sq = cv2.resize(cub[95:505, 445:855], (W, H), interpolation=cv2.INTER_AREA)
    r_cub, s_cub = raster_mesh(poses["solved"], R_cub, fov_deg=26.0, cam_dist=7.3, cy=H * 0.50)
    row1 = make_comparison(cub_sq, r_cub, s_cub, "cubicle_1 (Solved 3D perspective)")

    # 2. cubezz_7.jpg: Top=Blue(-Z), Front-Left=Red(+X), Front-Right=Yellow(-Y)
    # After rot_x(+90): Blue->+Y, Yellow->(0,0,-1), Red->(+1,0,0).
    # rot_y(-135) sends +X(Red)->(-0.707, 0, +0.707) Front-Left and (0,0,-1)(Yellow)->(+0.707, 0, +0.707) Front-Right!
    R_cz7 = rot_x(26) @ rot_y(-135) @ rot_x(90)
    cz7 = cv2.resize(cv2.imread(str(PHOTOS / "cubezz_7.jpg")), (W, H), interpolation=cv2.INTER_AREA)
    r_cz7, s_cz7 = raster_mesh(poses["solved"], R_cz7, fov_deg=27.0, cam_dist=7.2, cy=H * 0.51)
    row2 = make_comparison(cz7, r_cz7, s_cz7, "cubezz_7 (Solved 3D perspective)")

    # 3. Jumble pose showcase: [ufr_60 | uf_jumble | thorn (UFR- DF UFR+) | solved corner]
    R_view = rot_x(26) @ rot_y(-38)
    r_60, _ = raster_mesh(poses["ufr_60"], R_view, fov_deg=28.0, cam_dist=7.6)
    r_uf, _ = raster_mesh(poses["uf_jumble"], R_view, fov_deg=28.0, cam_dist=7.6)
    r_th, _ = raster_mesh(poses["thorn"], R_view, fov_deg=28.0, cam_dist=7.6)
    r_sl, _ = raster_mesh(poses["solved"], R_view, fov_deg=28.0, cam_dist=7.6)
    for im_p, lbl in [(r_60, "UFR- (60 deg)"), (r_uf, "UF+ (70.53 deg)"), (r_th, "UFR- DF UFR+ (thorns)"), (r_sl, "Solved")]:
        cv2.putText(im_p, lbl, (16, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (20, 20, 20), 2, cv2.LINE_AA)
    row3 = np.hstack([r_sl, r_60, r_uf, r_th])

    cv2.imwrite(str(OUT / "perspective_layover.png"), np.vstack([row1, row2, row3]))
    print("Saved", OUT / "perspective_layover.png")


if __name__ == "__main__":
    main()
