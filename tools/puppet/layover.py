"""3D render-over-photo layover verification for MoYu Puppet Cube I & II."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "dev-assets" / "puppet"
MESH_DIR = ASSET_DIR / "mesh_export"
PHOTO_DIR = ASSET_DIR / "photos" / "ziicube"
OUT_DIR = ASSET_DIR / "layovers"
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


def rot_matrix(yaw: float, pitch: float, roll: float) -> np.ndarray:
    yr, pr, rr = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(yr), 0, np.sin(yr)], [0, 1, 0], [-np.sin(yr), 0, np.cos(yr)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pr), -np.sin(pr)], [0, np.sin(pr), np.cos(pr)]])
    Rz = np.array([[np.cos(rr), -np.sin(rr), 0], [np.sin(rr), np.cos(rr), 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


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


def project_perspective(pts: np.ndarray, params: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    R = rot_matrix(yaw, pitch, roll)
    p = pts @ R.T
    depth = np.maximum(0.25, dist - p[:, 2])
    px = cx + fpx * p[:, 0] / depth
    py = cy - fpx * p[:, 1] / depth
    return np.stack([px, py], axis=-1), depth, R


def render_perspective_zbuf(
    mesh: dict,
    w: int,
    h: int,
    params: np.ndarray,
    bg=(240, 240, 242),
) -> tuple[np.ndarray, list[np.ndarray], np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    img = np.full((h, w, 3), bg, dtype=np.uint8)
    zbuf = np.full((h, w), np.inf, dtype=np.float64)
    sil = np.zeros((h, w), dtype=np.uint8)
    R = rot_matrix(yaw, pitch, roll)

    light = np.array([-0.25, 0.72, 0.65])
    light /= np.linalg.norm(light)
    base_col = np.array([26, 28, 34], dtype=float)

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
            shade = 0.70 + 0.30 * max(0.0, float(np.dot(n / (nn + 1e-12), light)))
            col = tuple(int(np.clip(c * shade, 0, 255)) for c in base_col)
            rasterize_tri_zbuf(
                img, zbuf, sil,
                np.array([px[i0], py[i0]]), np.array([px[i1], py[i1]]), np.array([px[i2], py[i2]]),
                float(depth[i0]), float(depth[i1]), float(depth[i2]),
                col,
            )

    outlines = []
    for st in mesh["stickers"]:
        if not st["exterior"] and len(st["tris3d"]) == 0:
            continue
        p3 = np.asarray(st["poly3d"], dtype=np.float64) @ R.T
        if len(p3) >= 3:
            n = np.cross(p3[1] - p3[0], p3[2] - p3[0])
            v_ray = np.array([-p3[0][0], -p3[0][1], dist - p3[0][2]])
            if np.dot(n, v_ray) > 0:
                dp = dist - p3[:, 2]
                outlines.append(np.stack([cx + fpx * p3[:, 0] / dp, cy - fpx * p3[:, 1] / dp], axis=-1))

        hex_col = st["color"]
        bgr = (hex_col & 0xFF, (hex_col >> 8) & 0xFF, (hex_col >> 16) & 0xFF)
        for tri in st["tris3d"]:
            tw = np.asarray(tri, dtype=np.float64) @ R.T
            n_tri = np.cross(tw[1] - tw[0], tw[2] - tw[0])
            v_ray = np.array([-tw[0][0], -tw[0][1], dist - tw[0][2]])
            if np.dot(n_tri, v_ray) <= 0:
                continue
            shade = 0.84 + 0.16 * max(0.0, float(np.dot(n_tri / (np.linalg.norm(n_tri) + 1e-12), light))) if False else 1.0
            td = dist - tw[:, 2]
            tp2 = np.stack([cx + fpx * tw[:, 0] / td, cy - fpx * tw[:, 1] / td], axis=-1)
            rasterize_tri_zbuf(
                img, zbuf, None,
                tp2[0], tp2[1], tp2[2],
                float(td[0]) - 8e-4, float(td[1]) - 8e-4, float(td[2]) - 8e-4,
                bgr,
            )

    return img, outlines, sil


def ortho_face_render_and_masks(
    mesh: dict,
    face: str,
    size: int = 600,
    rot_k: int = 0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, list[np.ndarray]]:
    """Orthographic Z-buffered 3D render of `face` from real body + sticker meshes."""
    # Rotate cube so `face` points along +Z
    face_rots = {
        "F": rot_matrix(0, 0, 0),
        "B": rot_matrix(180, 0, 0),
        "R": rot_matrix(-90, 0, 0),
        "L": rot_matrix(90, 0, 0),
        "U": rot_matrix(0, 90, 0),
        "D": rot_matrix(0, -90, 0),
    }
    R = face_rots[face]
    img = np.full((size, size, 3), (240, 240, 242), dtype=np.uint8)
    zbuf = np.full((size, size), np.inf, dtype=np.float64)
    body_mask = np.zeros((size, size), dtype=np.uint8)
    stk_mask = np.zeros((size, size), dtype=np.uint8)

    def to_px(pt):
        return np.array([(pt[0] + 1.0) * 0.5 * (size - 1), (1.0 - pt[1]) * 0.5 * (size - 1)], dtype=np.float64)

    light = np.array([-0.2, 0.4, 0.9])
    light /= np.linalg.norm(light)
    base_col = np.array([26, 28, 34], dtype=float)

    for body in mesh["bodies"]:
        Vw = np.asarray(body["verts"], dtype=np.float64) @ R.T
        for i0, i1, i2 in body["tris"]:
            p0, p1, p2 = Vw[i0], Vw[i1], Vw[i2]
            n = np.cross(p1 - p0, p2 - p0)
            if n[2] <= 0:
                continue
            nn = np.linalg.norm(n)
            shade = 0.72 + 0.28 * max(0.0, float(n[2] / (nn + 1e-12)))
            col = tuple(int(np.clip(c * shade, 0, 255)) for c in base_col)
            rasterize_tri_zbuf(
                img, zbuf, body_mask,
                to_px(p0), to_px(p1), to_px(p2),
                2.0 - p0[2], 2.0 - p1[2], 2.0 - p2[2],
                col,
            )

    polys_2d = []
    for st in mesh["stickers"]:
        if not st["exterior"]:
            continue
        p3 = np.asarray(st["poly3d"], dtype=np.float64) @ R.T
        if np.mean(p3[:, 2]) < 0.9:
            continue
        pts2 = np.asarray([to_px(q) for q in p3], dtype=np.float32)
        polys_2d.append(pts2)
        hex_col = st["color"]
        bgr = (hex_col & 0xFF, (hex_col >> 8) & 0xFF, (hex_col >> 16) & 0xFF)
        for tri in st["tris3d"]:
            tw = np.asarray(tri, dtype=np.float64) @ R.T
            n_tri = np.cross(tw[1] - tw[0], tw[2] - tw[0])
            if n_tri[2] <= 0:
                continue
            rasterize_tri_zbuf(
                img, zbuf, stk_mask,
                to_px(tw[0]), to_px(tw[1]), to_px(tw[2]),
                2.0 - tw[0, 2] - 1e-3, 2.0 - tw[1, 2] - 1e-3, 2.0 - tw[2, 2] - 1e-3,
                bgr,
            )

    if rot_k % 4 != 0:
        img = np.rot90(img, k=rot_k % 4).copy()
        body_mask = np.rot90(body_mask, k=rot_k % 4).copy()
        stk_mask = np.rot90(stk_mask, k=rot_k % 4).copy()
        rotated = []
        for p in polys_2d:
            q = p.copy()
            for _ in range(rot_k % 4):
                nx = q[:, 1]
                ny = (size - 1.0) - q[:, 0]
                q = np.stack([nx, ny], axis=-1)
            rotated.append(q)
        polys_2d = rotated

    return img, body_mask, stk_mask, polys_2d


def rectify(fn: str, corners: list[list[int]], size: int = 600) -> np.ndarray:
    img = cv2.imread(str(PHOTO_DIR / fn))
    src = np.array(corners, dtype=np.float32)
    dst = np.array([[0, 0], [size - 1, 0], [size - 1, size - 1], [0, size - 1]], dtype=np.float32)
    H = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, H, (size, size), flags=cv2.INTER_CUBIC)


def photo_seam_mask(rect_bgr: np.ndarray) -> np.ndarray:
    """Detect dark internal piece seams in a rectified stickerless face photo."""
    gray = cv2.cvtColor(rect_bgr, cv2.COLOR_BGR2GRAY).astype(np.float64)
    local_bg = cv2.GaussianBlur(gray, (21, 21), 5)
    trough = local_bg - gray
    seams = (trough > 10.0).astype(np.uint8) * 255
    seams[:16, :] = 0
    seams[-16:, :] = 0
    seams[:, :16] = 0
    seams[:, -16:] = 0
    return cv2.dilate(seams, np.ones((5, 5), np.uint8))


def build_ortho_sheet(mesh: dict, cases: list[tuple[str, str, list[list[int]], str, int]], out_name: str):
    rows = []
    for label, fn, corners, face, rot_k in cases:
        real = rectify(fn, corners, 600)
        rend, body_mask, stk_mask, polys_2d = ortho_face_render_and_masks(mesh, face, 600, rot_k)

        # Measure piece-seam overlap (dilated photo seams vs rendered internal black gaps between stickers!)
        p_seams = photo_seam_mask(real)
        r_seams = ((body_mask > 0) & (stk_mask == 0)).astype(np.uint8) * 255
        r_seams[:18, :] = 0; r_seams[-18:, :] = 0; r_seams[:, :18] = 0; r_seams[:, -18:] = 0
        # Fraction of real dark seam pixels captured inside our 3D rendered internal gaps:
        seam_recall = float(np.count_nonzero((p_seams > 0) & (r_seams > 0))) / max(1, int(np.count_nonzero(p_seams > 0)))

        # Face-body coverage Dice (real rectified face vs 3D face body mask)
        real_face = np.full((600, 600), 255, dtype=np.uint8)
        body_dice, body_iou = dice_iou(real_face, body_mask)

        blend = cv2.addWeighted(real, 0.5, rend, 0.5, 0)
        outline_img = real.copy()
        for p in polys_2d:
            ipts = np.round(p).astype(np.int32).reshape(-1, 1, 2)
            cv2.polylines(outline_img, [ipts], True, (0, 255, 255), 2, lineType=cv2.LINE_AA)

        for panel, txt in [
            (real, f"{label} (Real)"),
            (rend, f"3D Black+Stickers ({face})"),
            (blend, f"50/50 | BodyDice={body_dice:.3f}"),
            (outline_img, f"3D Outlines | SeamHit={seam_recall*100:.0f}%"),
        ]:
            cv2.putText(panel, txt, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.68, (0, 0, 0), 4)
            cv2.putText(panel, txt, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.68, (0, 255, 255), 2)

        print(f"  [Ortho {label}] BodyDice={body_dice:.4f}, SeamHit={seam_recall:.4f}")
        rows.append(np.hstack([real, rend, blend, outline_img]))

    sheet = np.vstack(rows)
    cv2.imwrite(str(OUT_DIR / out_name), sheet)
    print(f"Saved {OUT_DIR / out_name}")


def segment_cube_mask(img_bgr: np.ndarray, mode: str) -> np.ndarray:
    h, w = img_bgr.shape[:2]
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    if mode == "white_bg_clean":
        # Exclude top watermark/box region if requested, keep bright saturated or cube silhouette
        fg = ((hsv[:, :, 1] > 45) | (hsv[:, :, 2] < 210)).astype(np.uint8) * 255
    elif mode in ("p04", "p14", "p05"):
        # Use GrabCut initialized from a generous cube ROI + saturated stickers as sure foreground
        gc_mask = np.full((h, w), cv2.GC_BGD, dtype=np.uint8)
        if mode == "p04":
            x0, y0, x1, y1 = 60, 65, 835, 865
        elif mode == "p14":
            x0, y0, x1, y1 = 125, 130, 765, 745
        else:  # p05
            x0, y0, x1, y1 = 60, 70, 825, 855
        gc_mask[y0:y1, x0:x1] = cv2.GC_PR_BGD
        # Shrink slightly for probable FG
        px0, py0, px1, py1 = x0 + 30, y0 + 25, x1 - 30, y1 - 25
        gc_mask[py0:py1, px0:px1] = cv2.GC_PR_FGD
        sure_fg = (hsv[:, :, 1] > 80) & (hsv[:, :, 2] > 75)
        if mode == "p14":
            sure_fg[:200, 440:] = False  # removed center cap sitting on top
        gc_mask[sure_fg & (gc_mask >= 2)] = cv2.GC_FGD
        bgd_model = np.zeros((1, 65), np.float64)
        fgd_model = np.zeros((1, 65), np.float64)
        cv2.grabCut(img_bgr, gc_mask, None, bgd_model, fgd_model, 4, cv2.GC_INIT_WITH_MASK)
        fg = np.where((gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    elif mode == "dark_p20":
        # MY-Puppet-20 has dark blue tech background + glowing cube in y=480..1070, x=190..720
        fg = ((hsv[:, :, 1] > 55) & (hsv[:, :, 2] > 65)) | ((hsv[:, :, 1] < 45) & (hsv[:, :, 2] > 135))
        fg = fg.astype(np.uint8) * 255
        roi = np.zeros_like(fg)
        cv2.rectangle(roi, (190, 475), (725, 1080), 255, -1)
        fg &= roi
    else:
        fg = ((hsv[:, :, 1] > 55) | (hsv[:, :, 2] < 215)).astype(np.uint8) * 255

    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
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


def fit_camera_to_sil(img_bgr: np.ndarray, mesh: dict, real_sil: np.ndarray, p0: np.ndarray) -> np.ndarray:
    h, w = img_bgr.shape[:2]
    scale = 0.5
    sh, sw = int(h * scale), int(w * scale)
    real_s = cv2.resize(real_sil, (sw, sh), interpolation=cv2.INTER_NEAREST) > 0
    piece_hulls = [np.asarray(b["verts"], dtype=np.float64)[::3] for b in mesh["bodies"]]
    all_pts = np.concatenate(piece_hulls, axis=0)
    lens = [len(p) for p in piece_hulls]

    def loss(params):
        yaw, pitch, roll, dist, fpx, cx, cy = params
        if (
            dist < 5.5
            or dist > 20.0
            or fpx < w * 1.0
            or fpx > w * 2.4
            or abs(yaw - p0[0]) > 18.0
            or abs(pitch - p0[1]) > 14.0
            or abs(roll - p0[2]) > 12.0
        ):
            return 1e6
        proj, _, _ = project_perspective(all_pts, params)
        proj_s = proj * scale
        pred = np.zeros((sh, sw), dtype=np.uint8)
        idx = 0
        for n in lens:
            sub = proj_s[idx : idx + n]
            idx += n
            hull = cv2.convexHull(np.round(sub).astype(np.int32))
            cv2.fillConvexPoly(pred, hull, 255)
        pred_b = pred > 0
        inter = int(np.count_nonzero(pred_b & real_s))
        union = int(np.count_nonzero(pred_b | real_s))
        return 1.0 - inter / max(1, union)

    res = optimize.minimize(
        loss, p0, method="Nelder-Mead",
        options={"maxiter": 380, "xatol": 0.25, "fatol": 1e-4},
    )
    return res.x


def build_persp_sheet(entries: list[tuple[str, str, dict, str, np.ndarray, tuple[int,int,int]]], out_name: str):
    rows = []
    for label, fn, mesh, seg_mode, p0, bg in entries:
        img = cv2.imread(str(PHOTO_DIR / fn))
        h, w = img.shape[:2]
        real_sil = segment_cube_mask(img, seg_mode)
        params = fit_camera_to_sil(img, mesh, real_sil, p0)
        rend, outlines, rend_sil = render_perspective_zbuf(mesh, w, h, params, bg=bg)
        dice, iou = dice_iou(real_sil, rend_sil)
        blend = cv2.addWeighted(img, 0.5, rend, 0.5, 0)
        outline_img = img.copy()
        for poly in outlines:
            ipts = np.round(poly).astype(np.int32).reshape(-1, 1, 2)
            cv2.polylines(outline_img, [ipts], True, (0, 255, 255), 2, lineType=cv2.LINE_AA)

        # Resize width to 450px per column for clean viewing
        tw = 450
        th = int(round(h * (tw / w)))
        cols = [cv2.resize(c, (tw, th)) for c in [img, rend, blend, outline_img]]
        for c, txt in zip(cols, [
            f"{label} (Real)",
            "3D Black+Stickers",
            f"50/50 | SilDice={dice:.3f}",
            f"3D Sticker Outlines | IoU={iou:.3f}",
        ]):
            cv2.putText(c, txt, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (0, 0, 0), 3)
            cv2.putText(c, txt, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (0, 255, 255), 1)
        print(f"  [Persp {label}] SilDice={dice:.4f}, SilIoU={iou:.4f}, params={np.round(params, 2).tolist()}")
        rows.append(np.hstack(cols))

    # Pad rows to same width (all 1800)
    sheet = np.vstack(rows)
    cv2.imwrite(str(OUT_DIR / out_name), sheet)
    print(f"Saved {OUT_DIR / out_name}")


def main():
    m_v1 = load_mesh("v1_solved")
    m_v2 = load_mesh("v2_solved")
    m_v2_u45 = load_mesh("v2_u45")
    m_v2_s32 = load_mesh("v2_s32")

    print("=== 1. Rectified 2D Ortho Face Layovers ===")
    build_ortho_sheet(
        m_v1,
        [
            ("V1 Red (p02)", "MY-Puppet-02.jpg", [[48, 148], [275, 208], [277, 461], [60, 382]], "R", 0),
            ("V1 Yellow (p02)", "MY-Puppet-02.jpg", [[275, 208], [430, 130], [418, 365], [277, 461]], "B", 0),
            ("V1 Blue (p02)", "MY-Puppet-02.jpg", [[206, 63], [430, 130], [275, 208], [48, 148]], "U", 1),
        ],
        "ortho_v1_faces.png",
    )
    build_ortho_sheet(
        m_v2,
        [
            ("V2 Orange (p14)", "MY-Puppet-14.jpg", [[142, 224], [522, 335], [522, 725], [158, 590]], "L", 0),
            ("V2 Yellow (p02)", "MY-Puppet-02.jpg", [[457, 125], [630, 192], [631, 447], [465, 361]], "B", 0),
            ("V2 Blue (p02)", "MY-Puppet-02.jpg", [[670, 58], [835, 134], [630, 192], [457, 125]], "U", 2),
        ],
        "ortho_v2_faces.png",
    )

    print("\n=== 2. Full 3D Perspective Layovers (Solved & Mid-Turn) ===")
    build_persp_sheet(
        [
            # V1 solved MY-Puppet-04: F(White) left, R(Red) right, U(Blue) top -> yaw ~ -42, pitch ~ 25
            ("V1 Solved (p04)", "MY-Puppet-04.jpg", m_v1, "p04",
             np.array([-42.0, 26.0, 0.0, 7.0, 1750.0, 465.0, 465.0]), (235, 235, 237)),
            # V2 solved MY-Puppet-14: L(Orange) left, F(White) right, U(Blue) top -> yaw ~ +45, pitch ~ 26
            ("V2 Solved (p14)", "MY-Puppet-14.jpg", m_v2, "p14",
             np.array([45.0, 26.0, 0.0, 7.0, 1850.0, 470.0, 420.0]), (235, 235, 237)),
            # V2 mid-turn U at 225 deg MY-Puppet-20: F(White) left, R(Red) right, U(Blue) top
            ("V2 Mid-Turn U (p20)", "MY-Puppet-20.jpg", m_v2_u45, "dark_p20",
             np.array([-44.0, 28.0, 0.0, 7.5, 1650.0, 460.0, 770.0]), (20, 24, 34)),
            # V2 mid-turn S-slice MY-Puppet-05: L(Orange) left, F(White) right, U(Blue) top -> yaw ~ +45
            ("V2 Mid-Turn S (p05)", "MY-Puppet-05.jpg", m_v2_s32, "p05",
             np.array([45.0, 26.0, 0.0, 7.0, 1750.0, 460.0, 450.0]), (235, 235, 237)),
        ],
        "persp_layover_sheet.png",
    )


if __name__ == "__main__":
    main()
