"""3D render-over-photo layover verification for MF8 Sun Cube and MF8 Bandaged Sun Cube."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

ROOT = Path(__file__).resolve().parents[2]
MESH_DIR = ROOT / "dev-assets" / "sun" / "mesh_export"
PHOTO_DIR = ROOT / "dev-assets" / "sun" / "photos"
OUT_DIR = ROOT / "dev-assets" / "sun" / "layovers"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_mesh(name: str) -> dict:
    with open(MESH_DIR / f"{name}.json", "r", encoding="utf-8") as f:
        return json.load(f)


def dice_iou(a: np.ndarray, b: np.ndarray) -> tuple[float, float]:
    ab = a > 0
    bb = b > 0
    inter = int(np.count_nonzero(ab & bb))
    sa = int(np.count_nonzero(ab))
    sb = int(np.count_nonzero(bb))
    union = sa + sb - inter
    dice = (2.0 * inter) / max(1, sa + sb)
    iou = inter / max(1, union)
    return dice, iou


def extract_sticker_mask_bgr(img_bgr: np.ndarray) -> np.ndarray:
    """Separate colored/white stickers from black ABS plastic gaps."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    s = hsv[:, :, 1].astype(np.int32)
    b, g, r = cv2.split(img_bgr)
    max_c = np.maximum(np.maximum(b, g), r).astype(np.int32)
    mask = ((s > 68) & (max_c > 65)) | (max_c > 125)
    out = mask.astype(np.uint8) * 255
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return out


def ortho_face_mask_and_render(
    mesh: dict,
    face: str,
    size: int = 440,
    rot_k: int = 0,
) -> tuple[np.ndarray, np.ndarray, list[np.ndarray]]:
    """Render all stickers on `face` into [0, size)^2 with optional C4 rotation (`rot_k * 90deg`)."""
    img = np.full((size, size, 3), (28, 30, 34), dtype=np.uint8)
    mask = np.zeros((size, size), dtype=np.uint8)
    polys_2d: list[np.ndarray] = []

    def project_pt(p: list[float]) -> tuple[float, float]:
        x, y, z = p
        if face == "F":
            u, v = x, y
        elif face == "U":
            u, v = x, -z
        elif face == "R":
            u, v = -z, y
        elif face == "L":
            u, v = z, y
        elif face == "D":
            u, v = x, z
        else:
            u, v = -x, y
        px = (u + 1.0) * 0.5 * (size - 1)
        py = (1.0 - v) * 0.5 * (size - 1)
        return px, py

    for st in mesh["stickers"]:
        if st["face"] != face:
            continue
        pts = np.asarray([project_pt(p) for p in st["poly3d"]], dtype=np.float32)
        polys_2d.append(pts)
        hex_col = st["color"]
        bgr = (hex_col & 0xFF, (hex_col >> 8) & 0xFF, (hex_col >> 16) & 0xFF)
        ipts = np.round(pts).astype(np.int32).reshape(-1, 1, 2)
        cv2.fillPoly(img, [ipts], bgr, lineType=cv2.LINE_AA)
        cv2.fillPoly(mask, [ipts], 255)

    if rot_k % 4 != 0:
        img = np.rot90(img, k=rot_k % 4).copy()
        mask = np.rot90(mask, k=rot_k % 4).copy()
        rotated: list[np.ndarray] = []
        for p in polys_2d:
            q = p.copy()
            for _ in range(rot_k % 4):
                nx = q[:, 1]
                ny = (size - 1.0) - q[:, 0]
                q = np.stack([nx, ny], axis=-1)
            rotated.append(q)
        polys_2d = rotated

    return img, mask, polys_2d


def rot_matrix(yaw: float, pitch: float, roll: float) -> np.ndarray:
    yr, pr, rr = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(yr), 0, np.sin(yr)], [0, 1, 0], [-np.sin(yr), 0, np.cos(yr)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pr), -np.sin(pr)], [0, np.sin(pr), np.cos(pr)]])
    Rz = np.array([[np.cos(rr), -np.sin(rr), 0], [np.sin(rr), np.cos(rr), 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


def project_perspective(pts: np.ndarray, params: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    R = rot_matrix(yaw, pitch, roll)
    p = pts @ R.T
    depth = np.maximum(0.25, dist - p[:, 2])
    px = cx + fpx * p[:, 0] / depth
    py = cy - fpx * p[:, 1] / depth
    return np.stack([px, py], axis=-1), depth, R


def rasterize_tri_zbuf(
    img: np.ndarray,
    zbuf: np.ndarray,
    sil: np.ndarray | None,
    p0: np.ndarray,
    p1: np.ndarray,
    p2: np.ndarray,
    z0: float,
    z1: float,
    z2: float,
    color: tuple[int, int, int],
) -> None:
    h, w = zbuf.shape
    minx = max(0, int(np.floor(min(p0[0], p1[0], p2[0]))))
    maxx = min(w - 1, int(np.ceil(max(p0[0], p1[0], p2[0]))))
    miny = max(0, int(np.floor(min(p0[1], p1[1], p2[1]))))
    maxy = min(h - 1, int(np.ceil(max(p0[1], p1[1], p2[1]))))
    if maxx < minx or maxy < miny:
        return

    area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
    if abs(area) < 1e-6:
        return
    inv_area = 1.0 / area

    xs = np.arange(minx, maxx + 1, dtype=np.float64)[None, :] + 0.5
    ys = np.arange(miny, maxy + 1, dtype=np.float64)[:, None] + 0.5

    w0 = ((p1[0] - xs) * (p2[1] - ys) - (p1[1] - ys) * (p2[0] - xs)) * inv_area
    w1 = ((p2[0] - xs) * (p0[1] - ys) - (p2[1] - ys) * (p0[0] - xs)) * inv_area
    w2 = 1.0 - w0 - w1

    inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
    if not np.any(inside):
        return

    # Perspective-correct depth interpolation (linear in 1/z across screen space)
    inv_z = w0 / z0 + w1 / z1 + w2 / z2
    depth = 1.0 / np.maximum(inv_z, 1e-9)
    sub_z = zbuf[miny : maxy + 1, minx : maxx + 1]
    hit = inside & (depth < sub_z)
    if not np.any(hit):
        return

    sub_z[hit] = depth[hit]
    sub_img = img[miny : maxy + 1, minx : maxx + 1]
    sub_img[hit] = color
    if sil is not None:
        sub_sil = sil[miny : maxy + 1, minx : maxx + 1]
        sub_sil[hit] = 255


def render_perspective_zbuf(
    mesh: dict,
    w: int,
    h: int,
    params: np.ndarray,
    black_body: bool = True,
) -> tuple[np.ndarray, list[np.ndarray], np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    img = np.full((h, w, 3), (235, 232, 234), dtype=np.uint8)
    zbuf = np.full((h, w), np.inf, dtype=np.float64)
    sil = np.zeros((h, w), dtype=np.uint8)
    R = rot_matrix(yaw, pitch, roll)

    light = np.array([-0.25, 0.72, 0.65])
    light /= np.linalg.norm(light)
    base_col = np.array([30, 32, 36] if black_body else [224, 226, 230], dtype=float)

    for body in mesh["bodies"]:
        Vw = np.asarray(body["verts"], dtype=np.float64) @ R.T
        depth = dist - Vw[:, 2]
        px = cx + fpx * Vw[:, 0] / depth
        py = cy - fpx * Vw[:, 1] / depth
        for i0, i1, i2 in body["tris"]:
            p0, p1, p2 = Vw[i0], Vw[i1], Vw[i2]
            n = np.cross(p1 - p0, p2 - p0)
            v_ray = np.array([-p0[0], -p0[1], dist - p0[2]])
            if np.dot(n, v_ray) <= 0:
                continue
            nn = np.linalg.norm(n)
            shade = 0.72 + 0.28 * max(0.0, float(np.dot(n / (nn + 1e-12), light)))
            col = tuple(int(np.clip(c * shade, 0, 255)) for c in base_col)
            rasterize_tri_zbuf(
                img, zbuf, sil,
                np.array([px[i0], py[i0]]), np.array([px[i1], py[i1]]), np.array([px[i2], py[i2]]),
                float(depth[i0]), float(depth[i1]), float(depth[i2]),
                col,
            )

    outlines = []
    for st in mesh["stickers"]:
        p3 = np.asarray(st["poly3d"], dtype=np.float64) @ R.T
        if len(p3) < 3:
            continue
        # Compute robust planar normal across the polygon (first 3 collinear fillet pts can near-vanish)
        n = np.cross(p3[len(p3) // 3] - p3[0], p3[(2 * len(p3)) // 3] - p3[0])
        v_ray = np.array([-p3[0][0], -p3[0][1], dist - p3[0][2]])
        if np.dot(n, v_ray) <= 0:
            continue
        dp = dist - p3[:, 2]
        outlines.append(np.stack([cx + fpx * p3[:, 0] / dp, cy - fpx * p3[:, 1] / dp], axis=-1))

        hex_col = st["color"]
        bgr = (hex_col & 0xFF, (hex_col >> 8) & 0xFF, (hex_col >> 16) & 0xFF)
        for tri in st["tris3d"]:
            tw = np.asarray(tri, dtype=np.float64) @ R.T
            td = dist - tw[:, 2]
            tp2 = np.stack([cx + fpx * tw[:, 0] / td, cy - fpx * tw[:, 1] / td], axis=-1)
            rasterize_tri_zbuf(
                img, zbuf, None,
                tp2[0], tp2[1], tp2[2],
                float(td[0]) - 5e-4, float(td[1]) - 5e-4, float(td[2]) - 5e-4,
                bgr,
            )

    return img, outlines, sil


def segment_foreground(img_bgr: np.ndarray) -> np.ndarray:
    """Segment the dark-bodied puzzle cube from ZiiCube light-gray studio background."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    fg = ((hsv[:, :, 2] < 105) | (hsv[:, :, 1] > 55)).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    num, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    if num <= 1:
        return fg
    best = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    comp = (lab == best).astype(np.uint8) * 255
    cnts, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return comp
    sil = np.zeros_like(comp)
    cv2.drawContours(sil, [max(cnts, key=cv2.contourArea)], -1, 255, thickness=cv2.FILLED)
    return sil


def fit_perspective(
    img_bgr: np.ndarray,
    mesh: dict,
    real_sil: np.ndarray,
    p0: np.ndarray,
    use_stickers: bool = True,
) -> tuple[np.ndarray, float, float, np.ndarray, list[np.ndarray], np.ndarray]:
    h, w = img_bgr.shape[:2]
    scale = 0.5
    sh, sw = int(h * scale), int(w * scale)
    real_sil_s = cv2.resize(real_sil, (sw, sh), interpolation=cv2.INTER_NEAREST)
    real_stk_s = (
        cv2.resize(extract_sticker_mask_bgr(img_bgr) & real_sil, (sw, sh), interpolation=cv2.INTER_NEAREST)
        if use_stickers
        else None
    )

    piece_hulls = [np.asarray(b["verts"], dtype=np.float64)[::2] for b in mesh["bodies"]]
    all_pts = np.concatenate(piece_hulls, axis=0)
    piece_lens = [len(p) for p in piece_hulls]

    sticker_polys = [np.asarray(st["poly3d"], dtype=np.float64) for st in mesh["stickers"]]

    def loss_fn(params: np.ndarray) -> float:
        yaw, pitch, roll, dist, fpx, cx, cy = params
        if dist < 4.5 or dist > 11.0 or fpx < w * 0.9 or fpx > w * 2.4:
            return 1e6
        proj, _, R = project_perspective(all_pts, params)
        proj_s = proj * scale
        pred_sil = np.zeros((sh, sw), dtype=np.uint8)
        idx = 0
        for n in piece_lens:
            sub = proj_s[idx : idx + n]
            idx += n
            hull = cv2.convexHull(sub.astype(np.float32)).astype(np.int32)
            cv2.fillConvexPoly(pred_sil, hull, 255)
        sil_dice, _ = dice_iou(real_sil_s, pred_sil)
        if real_stk_s is None:
            return 1.0 - sil_dice

        pred_stk = np.zeros((sh, sw), dtype=np.uint8)
        for p_loc in sticker_polys:
            p3 = p_loc @ R.T
            if len(p3) < 3:
                continue
            nrm = np.cross(p3[len(p3) // 3] - p3[0], p3[(2 * len(p3)) // 3] - p3[0])
            v_ray = np.array([-p3[0][0], -p3[0][1], dist - p3[0][2]])
            if np.dot(nrm, v_ray) <= 0:
                continue
            dp = np.maximum(0.25, dist - p3[:, 2])
            px = (cx + fpx * p3[:, 0] / dp) * scale
            py = (cy - fpx * p3[:, 1] / dp) * scale
            ipts = np.round(np.stack([px, py], axis=-1)).astype(np.int32).reshape(-1, 1, 2)
            cv2.fillPoly(pred_stk, [ipts], 255)
        stk_dice, _ = dice_iou(real_stk_s, pred_stk)
        return 0.45 * (1.0 - sil_dice) + 0.55 * (1.0 - stk_dice)

    # Explicit well-scaled initial simplex in physical camera parameter steps
    steps = np.array([8.0, 6.0, 4.0, 1.0, w * 0.25, w * 0.04, h * 0.04])
    simplex = np.tile(p0, (len(p0) + 1, 1))
    for i in range(len(p0)):
        simplex[i + 1, i] += steps[i]

    res = optimize.minimize(
        loss_fn,
        p0,
        method="Nelder-Mead",
        options={"initial_simplex": simplex, "maxiter": 380, "xatol": 0.2, "fatol": 1e-4},
    )
    best_params = res.x
    rend, outlines, pred_sil = render_perspective_zbuf(mesh, w, h, best_params, black_body=True)
    dice, iou = dice_iou(real_sil, pred_sil)
    return best_params, dice, iou, rend, outlines, pred_sil


def build_faceon_comparison(
    img_bgr: np.ndarray,
    mesh: dict,
    params: np.ndarray,
    faces: list[tuple[str, str, list[list[float]]]],
    out_filename: str,
    title: str,
) -> list[tuple[str, float, float]]:
    """Rectify each visible face using the 3D-fitted quad + fine corner refinement, compare stickers."""
    size = 440
    dst_pts = np.array([[0, 0], [size - 1, 0], [size - 1, size - 1], [0, size - 1]], dtype=np.float32)
    rows = []
    metrics: list[tuple[str, float, float]] = []

    for face, face_label, corners3d in faces:
        proj0, _, _ = project_perspective(np.asarray(corners3d, dtype=np.float64), params)
        ortho_img, ortho_mask, polys = ortho_face_mask_and_render(mesh, face, size=size, rot_k=0)

        def corner_loss(flat: np.ndarray) -> float:
            src = flat.reshape(4, 2).astype(np.float32)
            H = cv2.getPerspectiveTransform(src, dst_pts)
            warped = cv2.warpPerspective(img_bgr, H, (size, size), flags=cv2.INTER_LINEAR)
            real_mask = extract_sticker_mask_bgr(warped)
            d, _ = dice_iou(real_mask, ortho_mask)
            return 1.0 - d

        p0_flat = proj0.flatten()
        simplex = np.tile(p0_flat, (9, 1))
        for i in range(8):
            simplex[i + 1, i] += 4.0  # ±4 px local corner polish around exact 3D fit
        res = optimize.minimize(
            corner_loss,
            p0_flat,
            method="Nelder-Mead",
            options={"initial_simplex": simplex, "maxiter": 260, "xatol": 0.25, "fatol": 1e-4},
        )
        src_best = res.x.reshape(4, 2).astype(np.float32)
        H = cv2.getPerspectiveTransform(src_best, dst_pts)
        warped = cv2.warpPerspective(img_bgr, H, (size, size), flags=cv2.INTER_LINEAR)
        real_mask = extract_sticker_mask_bgr(warped)
        dice, iou = dice_iou(real_mask, ortho_mask)

        blend = cv2.addWeighted(warped, 0.5, ortho_img, 0.5, 0)
        outlined = warped.copy()
        for poly in polys:
            pts = np.round(poly).astype(np.int32).reshape(-1, 1, 2)
            cv2.polylines(outlined, [pts], True, (0, 235, 255), 1, lineType=cv2.LINE_AA)

        row = np.hstack([warped, ortho_img, blend, outlined])
        tag = f"Face {face} ({face_label}) | Sticker Dice={dice:.4f}, IoU={iou:.4f}"
        cv2.putText(row, tag, (12, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.68, (20, 225, 40), 2, cv2.LINE_AA)
        rows.append(row)
        metrics.append((face, dice, iou))

    sheet = np.vstack(rows)
    header = np.full((42, sheet.shape[1], 3), (24, 26, 30), dtype=np.uint8)
    cv2.putText(
        header,
        f"{title}   |   Col 1: Rectified Real   Col 2: 3D Ortho   Col 3: 50/50 Blend   Col 4: Real + 3D Outlines",
        (14, 28),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (235, 235, 235),
        2,
        cv2.LINE_AA,
    )
    sheet = np.vstack([header, sheet])
    out_path = OUT_DIR / out_filename
    cv2.imwrite(str(out_path), sheet)
    print(f"Saved {out_path}: " + ", ".join(f"{f}={d:.4f}" for f, d, _ in metrics))
    return metrics


def save_3d_panel(
    img_bgr: np.ndarray,
    rend: np.ndarray,
    outlines: list[np.ndarray],
    dice: float,
    iou: float,
    params: np.ndarray,
    label: str,
    filename: str,
) -> None:
    blend = cv2.addWeighted(img_bgr, 0.5, rend, 0.5, 0)
    outlined = img_bgr.copy()
    for poly in outlines:
        pts = np.round(poly).astype(np.int32).reshape(-1, 1, 2)
        cv2.polylines(outlined, [pts], True, (0, 235, 255), 1, lineType=cv2.LINE_AA)
    row = np.hstack([img_bgr, rend, blend, outlined])
    cv2.putText(
        row,
        f"{label}  |  Silhouette Dice={dice:.4f}, IoU={iou:.4f}",
        (16, 34),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.82,
        (20, 220, 40),
        2,
        cv2.LINE_AA,
    )
    out_path = OUT_DIR / filename
    cv2.imwrite(str(out_path), row)
    print(f"Saved {out_path}: Silhouette Dice={dice:.4f}, IoU={iou:.4f}, params={np.round(params, 2)}")


def main() -> None:
    sun_solved = load_mesh("sun_solved")
    sun_f_plus = load_mesh("sun_f_plus")
    ban_solved = load_mesh("bandaged_solved")
    ban_f_plus = load_mesh("bandaged_f_plus")

    face_quads = [
        ("F", "Front White/Green-Yellow", [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]]),
        ("U", "Top Blue/White", [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]),
        ("R", "Right Red/Orange", [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]]),
    ]

    # Standard Sun Cube Solved (mf8-Sun-3x3-03.jpg)
    im_sun_03 = cv2.imread(str(PHOTO_DIR / "sun" / "mf8-Sun-3x3-03.jpg"))
    h, w = im_sun_03.shape[:2]
    sil_sun_03 = segment_foreground(im_sun_03)
    p0_solved = np.array([-34.0, 26.0, 0.0, 6.2, w * 1.55, w * 0.49, h * 0.48])
    params_sun_03, d, iou, rend, outl, _ = fit_perspective(im_sun_03, sun_solved, sil_sun_03, p0_solved)
    save_3d_panel(
        im_sun_03, rend, outl, d, iou, params_sun_03,
        "MF8 Sun 3x3-03 (Solved 3D)", "layover_3d_sun_solved_03.png",
    )
    build_faceon_comparison(
        im_sun_03, sun_solved, params_sun_03, face_quads,
        "layover_faceon_sun.png", "MF8 Sun Cube (122 pieces, 25 stickers/face)",
    )

    # Standard Sun Cube 45deg F+ (mf8-Sun-3x3-08.jpg)
    im_sun_08 = cv2.imread(str(PHOTO_DIR / "sun" / "mf8-Sun-3x3-08.jpg"))
    sil_sun_08 = segment_foreground(im_sun_08)
    p0_fplus = np.array([-44.0, 26.0, 10.0, 6.0, w * 1.50, w * 0.50, h * 0.50])
    params_sun_08, d, iou, rend, outl, _ = fit_perspective(
        im_sun_08, sun_f_plus, sil_sun_08, p0_fplus, use_stickers=True,
    )
    save_3d_panel(
        im_sun_08, rend, outl, d, iou, params_sun_08,
        "MF8 Sun 3x3-08 (F+ 45deg 3D)", "layover_3d_sun_fplus_08.png",
    )

    # Bandaged Sun Cube Solved (mf8-Sun-Bandaged-03.jpg)
    im_ban_03 = cv2.imread(str(PHOTO_DIR / "bandaged" / "mf8-Sun-Bandaged-03.jpg"))
    sil_ban_03 = segment_foreground(im_ban_03)
    params_ban_03, d, iou, rend, outl, _ = fit_perspective(im_ban_03, ban_solved, sil_ban_03, p0_solved)
    save_3d_panel(
        im_ban_03, rend, outl, d, iou, params_ban_03,
        "MF8 Sun Bandaged-03 (3D)", "layover_3d_bandaged_solved_03.png",
    )
    build_faceon_comparison(
        im_ban_03, ban_solved, params_ban_03, face_quads,
        "layover_faceon_bandaged.png", "MF8 Bandaged Sun Cube (98 pieces, 21 stickers/face)",
    )

    # Bandaged Sun Cube 45deg F+ (mf8-Sun-Bandaged-08.jpg)
    im_ban_08 = cv2.imread(str(PHOTO_DIR / "bandaged" / "mf8-Sun-Bandaged-08.jpg"))
    sil_ban_08 = segment_foreground(im_ban_08)
    params_ban_08, d, iou, rend, outl, _ = fit_perspective(
        im_ban_08, ban_f_plus, sil_ban_08, p0_fplus, use_stickers=True,
    )
    save_3d_panel(
        im_ban_08, rend, outl, d, iou, params_ban_08,
        "MF8 Sun Bandaged-08 (F+ 45deg 3D)", "layover_3d_bandaged_fplus_08.png",
    )


if __name__ == "__main__":
    main()
