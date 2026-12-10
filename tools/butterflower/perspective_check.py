"""3D perspective & post-move overlay verification for LanLan Butterflower Cube.

Compares rendered 3D CSG body+sticker meshes (perspective camera + directional shading)
against solved, mid-turn (UF 90 deg), and post-move (UBR 120 deg + BL 180 deg) photos.

    npx vitest run -c tools/butterflower/vitest.config.ts export_scene
    python -u tools/butterflower/perspective_check.py
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SCRATCH = Path(r"C:\Users\tirth\.gemini\antigravity-cli\brain\39c20ee7-2873-4d42-b918-72584f2382f9\scratch")
OUT = ROOT / "fit-out" / "butterflower"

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
    fov_deg: float = 34.0,
    cam_dist: float = 6.2,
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

    # Camera at (0, 0, +cam_dist) looking toward origin
    view_dir = np.array([0.0, 0.0, cam_dist]) - cen
    facing = np.sum(n * view_dir, axis=1) > 0
    tris_f = tris[facing]
    cols_f = cols[facing, :3]
    n_f = n[facing]
    # Offset sticker triangles slightly toward the camera in depth sort so flat decals never z-fight their host body.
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


def crop_square(path: Path, box_pad: float = 0.08) -> np.ndarray:
    im = cv2.imread(str(path))
    assert im is not None, f"Missing {path}"
    h, w = im.shape[:2]
    s = min(h, w)
    y0 = (h - s) // 2
    x0 = (w - s) // 2
    sq = im[y0 : y0 + s, x0 : x0 + s]
    return cv2.resize(sq, (W, H), interpolation=cv2.INTER_AREA)


def make_comparison(photo: np.ndarray, render: np.ndarray, sil: np.ndarray, title: str) -> np.ndarray:
    blend = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    edges = cv2.Canny(render, 50, 140)
    outline = photo.copy()
    outline[edges > 0] = (0, 255, 255)
    # Silhouette outer border in green
    cnts, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(outline, cnts, -1, (0, 220, 0), 2)

    row = np.hstack([photo, render, blend, outline])
    cv2.putText(row, title, (16, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (20, 20, 20), 3, cv2.LINE_AA)
    cv2.putText(row, title, (16, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 1, cv2.LINE_AA)
    return row


def main() -> None:
    poses = json.loads((OUT / "poses.json").read_text())

    # Use proper rotation from BOY: rot_z(-90) sends -X(Orange) -> +Y(Up), -Y(Yellow) -> (-1,0,0), -Z(Blue) -> (0,0,-1).
    # Then rot_y(135) sends Yellow (-1,0,0) -> Front-Right (+0.707, 0, +0.707) and Blue (0,0,-1) -> Front-Left (-0.707, 0, +0.707).
    R_6171 = rot_x(21) @ rot_y(135) @ rot_z(-90)
    p_6171 = crop_square(SCRATCH / "6171_main.jpg")
    r_6171, s_6171 = raster_mesh(poses["solved"], R_6171, fov_deg=24.0, cam_dist=8.3, cy=H * 0.50)
    row1 = make_comparison(p_6171, r_6171, s_6171, "6171_main (Solved 3D perspective)")

    # 2. pc_2_crop.jpg (DL -90 deg mid-turn): Front=Yellow(-Y), Top=Orange(-X)
    # rot_z(-90) sends -X(Orange)->+Y(Up), -Y(Yellow)->(-1,0,0). rot_y(90) sends (-1,0,0)->(0,0,+1) (Front!).
    R_pc2 = rot_x(18) @ rot_y(90) @ rot_z(-90)
    p_pc2 = crop_square(SCRATCH / "pc_2_crop.jpg")
    r_pc2, s_pc2 = raster_mesh(poses["uf_90"], R_pc2, fov_deg=22.0, cam_dist=9.5, cy=H * 0.54)
    row2 = make_comparison(p_pc2, r_pc2, s_pc2, "pc_2_crop (DL -90 deg mid-turn)")

    # 3. puzzlemad_7 & puzzlemad_16: Top=Blue(-Z), Front-Left=White(+Y), Front-Right=Red(+X)
    R_pm = rot_x(27) @ rot_y(-45) @ rot_x(90)
    p_pm7 = crop_square(SCRATCH / "puzzlemad_7.jpg")
    r_pm7, s_pm7 = raster_mesh(poses["solved"], R_pm, fov_deg=27.0, cam_dist=7.3, cy=H * 0.505)
    row3 = make_comparison(p_pm7, r_pm7, s_pm7, "puzzlemad_7 (Solved corner perspective)")

    p_pm16 = crop_square(SCRATCH / "puzzlemad_16.jpg")
    r_pm16, s_pm16 = raster_mesh(poses["pm_post"], R_pm, fov_deg=27.0, cam_dist=7.3, cy=H * 0.505)
    row4 = make_comparison(p_pm16, r_pm16, s_pm16, "puzzlemad_16 (After UBR 120 + BL 180)")

    grid = np.vstack([row1, row2, row3, row4])
    cv2.imwrite(str(OUT / "perspective_layover.png"), grid)
    print("Saved", OUT / "perspective_layover.png")


if __name__ == "__main__":
    main()
