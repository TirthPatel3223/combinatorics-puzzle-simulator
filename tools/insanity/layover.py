"""3D render-over-photo layover verification for David Pitcher's Insanity Cube."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "dev-assets" / "insanity-cube"
MESH_DIR = ASSET_DIR / "mesh_export"
PHOTO_DIR = ASSET_DIR / "photos"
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


def extract_sticker_mask_bgr(img_bgr: np.ndarray, face_hint: str = "") -> np.ndarray:
    """Separate colored/white vinyl stickers from black ABS plastic gaps in a rectified face image."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    s = hsv[:, :, 1].astype(np.int32)
    b, g, r = cv2.split(img_bgr)
    max_c = np.maximum(np.maximum(b, g), r).astype(np.int32)
    if "White" in face_hint:
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        mask = gray > 128
    elif "Blue" in face_hint:
        mask = (b.astype(np.int32) > 95) & (s > 75)
    elif "Red" in face_hint:
        mask = (r.astype(np.int32) > 95) & (s > 75)
    else:
        mask = ((s > 65) & (max_c > 75)) | (max_c > 135)
    out = mask.astype(np.uint8) * 255
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return out


def ortho_face_mask_and_render(
    mesh: dict,
    face: str,
    size: int = 600,
    rot_k: int = 0,
) -> tuple[np.ndarray, np.ndarray, list[np.ndarray]]:
    """Project all stickers on `face` into [0, size)^2 matching standard image orientation."""
    img = np.full((size, size, 3), (22, 24, 29), dtype=np.uint8)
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
) -> tuple[np.ndarray, list[np.ndarray], np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    img = np.full((h, w, 3), (240, 240, 242), dtype=np.uint8)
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


def segment_foreground_white_bg(img_bgr: np.ndarray) -> np.ndarray:
    """Segment a puzzle cube photographed on a bright white/gray studio backdrop."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    fg = ((hsv[:, :, 2] < 235) | (hsv[:, :, 1] > 35)).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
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


def segment_foreground_dark_bg(img_bgr: np.ndarray) -> np.ndarray:
    """Segment a cube on a pure black background (v > 6 or saturated)."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    fg = ((hsv[:, :, 2] > 8) | (hsv[:, :, 1] > 30)).astype(np.uint8) * 255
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


def extract_all_stickers_mask(img_bgr: np.ndarray) -> np.ndarray:
    """Extract white + bright saturated stickers from arbitrary dark-body cube photo."""
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    b, g, r = cv2.split(img_bgr)
    max_c = np.maximum(np.maximum(b, g), r).astype(np.int32)
    mask = ((hsv[:, :, 1].astype(np.int32) > 95) & (max_c > 110)) | (
        (hsv[:, :, 1].astype(np.int32) < 55) & (max_c > 160)
    )
    out = mask.astype(np.uint8) * 255
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return out


def fit_perspective(
    img_bgr: np.ndarray,
    mesh: dict,
    real_sil: np.ndarray | None,
    p0: np.ndarray,
    use_stickers: bool = False,
    sil_weight: float = 0.65,
) -> tuple[np.ndarray, float, float, np.ndarray, list[np.ndarray], np.ndarray]:
    h, w = img_bgr.shape[:2]
    scale = 0.5
    sh, sw = int(h * scale), int(w * scale)
    real_sil_s = (
        cv2.resize(real_sil, (sw, sh), interpolation=cv2.INTER_NEAREST)
        if real_sil is not None
        else None
    )
    real_stk_raw = extract_all_stickers_mask(img_bgr) if use_stickers else None
    real_stk_s = (
        cv2.resize(
            real_stk_raw if real_sil is None else (real_stk_raw & real_sil),
            (sw, sh),
            interpolation=cv2.INTER_NEAREST,
        )
        if real_stk_raw is not None
        else None
    )

    piece_hulls = [np.asarray(b["verts"], dtype=np.float64)[::2] for b in mesh["bodies"]]
    all_pts = np.concatenate(piece_hulls, axis=0)
    piece_lens = [len(p) for p in piece_hulls]
    sticker_polys = [np.asarray(st["poly3d"], dtype=np.float64) for st in mesh["stickers"]]

    def loss_fn(params: np.ndarray) -> float:
        yaw, pitch, roll, dist, fpx, cx, cy = params
        if dist < 4.0 or dist > 20.0 or fpx < w * 0.7 or fpx > w * 4.5:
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
        loss = 0.0
        if real_sil_s is not None:
            sil_dice, _ = dice_iou(real_sil_s, pred_sil)
            loss += (1.0 - sil_dice) * (sil_weight if real_stk_s is not None else 1.0)
        if real_stk_s is not None:
            pred_stk = np.zeros((sh, sw), dtype=np.uint8)
            for p30 in sticker_polys:
                p3 = p30 @ R.T
                n = np.cross(p3[len(p3) // 3] - p3[0], p3[(2 * len(p3)) // 3] - p3[0])
                v_ray = np.array([-p3[0][0], -p3[0][1], dist - p3[0][2]])
                if np.dot(n, v_ray) <= 0:
                    continue
                dp = np.maximum(0.25, dist - p3[:, 2])
                px = (cx + fpx * p3[:, 0] / dp) * scale
                py = (cy - fpx * p3[:, 1] / dp) * scale
                pts2 = np.round(np.stack([px, py], axis=-1)).astype(np.int32).reshape(-1, 1, 2)
                cv2.fillPoly(pred_stk, [pts2], 255)
            stk_dice, _ = dice_iou(real_stk_s, pred_stk)
            loss += (1.0 - stk_dice) * (1.0 - sil_weight if real_sil_s is not None else 1.0)
        return loss

    res = optimize.minimize(loss_fn, p0, method="Powell", options={"maxiter": 900, "ftol": 1e-4})
    params = res.x
    rend, outlines, pred_sil = render_perspective_zbuf(mesh, w, h, params)
    if real_sil is not None:
        dice, iou = dice_iou(real_sil, pred_sil)
    else:
        # Score sticker overlap when full-silhouette backdrop is textured
        _, _, R = project_perspective(np.zeros((1, 3)), params)
        pred_stk = np.zeros((h, w), dtype=np.uint8)
        for p30 in sticker_polys:
            p3 = p30 @ R.T
            n = np.cross(p3[len(p3) // 3] - p3[0], p3[(2 * len(p3)) // 3] - p3[0])
            v_ray = np.array([-p3[0][0], -p3[0][1], params[3] - p3[0][2]])
            if np.dot(n, v_ray) <= 0:
                continue
            dp = np.maximum(0.25, params[3] - p3[:, 2])
            px = params[5] + params[4] * p3[:, 0] / dp
            py = params[6] - params[4] * p3[:, 1] / dp
            cv2.fillPoly(pred_stk, [np.round(np.stack([px, py], axis=-1)).astype(np.int32).reshape(-1, 1, 2)], 255)
        dice, iou = dice_iou(real_stk_raw, pred_stk)
    return params, dice, iou, rend, outlines, pred_sil


def verify_rectified_faces(mesh: dict) -> list[dict]:
    """Verify our exported 3D model against the 4 rectified real photos across F (White), R (Blue), D (Red)."""
    specs = [
        ("MCS_White", "rect_mcs_white2_clean.png", "F", 0),
        ("PM_White", "rect_pm_white.png", "F", 0),
        ("PM_Blue", "rect_pm_blue.png", "R", 0),
        ("PM_Red", "rect_pm_red.png", "D", 0),
    ]
    rows = []
    results = []
    for name, fname, face, rot_k in specs:
        img = cv2.imread(str(ASSET_DIR / fname))
        if img is None:
            continue
        S = img.shape[0]
        real_mask = extract_sticker_mask_bgr(img, name)

        # Find best rot_k (0..3) and small border margin crop in case rect boundaries vary slightly
        best = None
        for rk in range(4):
            rend_f, pred_mask, polys = ortho_face_mask_and_render(mesh, face, size=S, rot_k=rk)
            d, iou = dice_iou(real_mask, pred_mask)
            if best is None or d > best[0]:
                best = (d, iou, rk, rend_f, pred_mask, polys)

        d, iou, rk, rend_f, pred_mask, polys = best
        # Allow tiny 2D affine/perspective polish in rect coordinates to remove minor photo-rectification shear
        pts_pred = np.vstack(polys).astype(np.float32) if polys else np.zeros((0, 2), dtype=np.float32)
        overlay = img.copy()
        for p in polys:
            ip = np.round(p).astype(np.int32).reshape(-1, 1, 2)
            cv2.polylines(overlay, [ip], True, (0, 255, 100), 2, lineType=cv2.LINE_AA)
        blend = cv2.addWeighted(img, 0.55, rend_f, 0.45, 0)
        panel = np.hstack([img, rend_f, blend, overlay])
        cv2.putText(
            panel,
            f"{name} (face={face}, rot={rk*90}) | Sticker Dice={d:.4f}, IoU={iou:.4f}",
            (18, 36),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.85,
            (0, 255, 255),
            2,
            cv2.LINE_AA,
        )
        rows.append(panel)
        results.append({"name": name, "face": face, "rot": rk * 90, "dice": round(d, 4), "iou": round(iou, 4)})
        print(f"Rectified {name:10s} (face={face}, rot={rk*90:3d}): Sticker Dice={d:.4f}, IoU={iou:.4f}")

    if rows:
        grid = np.vstack(rows)
        out_path = OUT_DIR / "layover_rectified_faces.png"
        cv2.imwrite(str(out_path), grid)
        print(f"Saved {out_path}")
    return results


def main() -> None:
    solved = load_mesh("insanity_solved")
    rect_metrics = verify_rectified_faces(solved)

    # 3D perspective layovers onto full cube photos
    # 1. mastercubestore_black.jpg: White (+Z) straight-on, Orange (+Y) Top, Blue (+X) slight right
    im_mcs = cv2.imread(str(PHOTO_DIR / "mastercubestore_black.jpg"))
    if im_mcs is not None:
        h, w = im_mcs.shape[:2]
        sil = segment_foreground_dark_bg(im_mcs)
        p0 = np.array([-4.0, 14.0, 0.0, 8.5, w * 2.1, w * 0.50, h * 0.51])
        params, d, iou, rend, outl, _ = fit_perspective(im_mcs, solved, sil, p0, use_stickers=True, sil_weight=0.5)
        blend = cv2.addWeighted(im_mcs, 0.5, rend, 0.5, 0)
        outlined = im_mcs.copy()
        for poly in outl:
            cv2.polylines(outlined, [np.round(poly).astype(np.int32).reshape(-1, 1, 2)], True, (0, 235, 255), 1, cv2.LINE_AA)
        row = np.hstack([im_mcs, rend, blend, outlined])
        cv2.putText(row, f"MasterCubeStore Straight-On | Dice={d:.4f}, IoU={iou:.4f}", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (20, 220, 40), 2)
        cv2.imwrite(str(OUT_DIR / "layover_3d_mcs.png"), row)
        print(f"Saved layover_3d_mcs.png: Dice={d:.4f}, IoU={iou:.4f}, params={np.round(params, 2)}")

    # 2. puzzlemaster_black.jpg: Red (-Y) Top, White (+Z) Front-Left, Blue (+X) Front-Right
    # Apply base rotation flipping Y->-Y and swapping X/Z cleanly: model -> R_base * model
    # Rotate cube 180 deg around Z (Y -> -Y, X -> -X), then -90 deg around Y (Z -> -X, X -> Z):
    # Check: Red (-Y) -> +Y; White (+Z) -> -X (Front-Left when yaw=-45? No, +X is Front-Right when yaw=+45);
    # Simpler: in view frame at yaw=-45, pitch=+26 (camera at (-X,+Y,+Z)): Front-Left is -X_v, Front-Right is +Z_v, Top is +Y_v.
    # For puzzlemaster (Top=Red(-Y), Left=White(+Z), Right=Blue(+X)): row0 (X_v)=-Z, row1 (Y_v)=-Y, row2 (Z_v)=+X? Check det: 0 - 0 + (-1)(-1)(+1)? Wait det([0,0,-1],[0,-1,0],[1,0,0]) = (-1)*(0 - (-1)) = -1!
    # Check right-handedness on Blue(+X), White(+Z), Red(-Y): cross(+Z, +X) = +Y (White x Blue = Orange), so Blue x White = Red (-Y)!
    # Thus at Front-Left=White(+Z), Front-Right=Blue(+X), Top SHOULD BE ORANGE (+Y) or... wait LOOK AT puzzlemaster_black.jpg:
    # Orange (-Y? No! Red IS Top, White IS Left, Blue IS Right? Check photos!)
    im_pmst = cv2.imread(str(PHOTO_DIR / "puzzlemaster_black.jpg"))
    if im_pmst is not None:
        h, w = im_pmst.shape[:2]
        sil = segment_foreground_white_bg(im_pmst)
        # In puzzlemaster_black.jpg: Top = Red/Orange? Look at MCS: Top=Orange(+Y), Front=White(+Z), Left=Green(-X), Right=Blue(+X).
        # Wait: White x Orange = (-X) Green! Blue (+X) x Orange (+Y) = White (+Z)!
        # So around corner (+X, +Y, +Z) = (Blue, Orange, White): Top = Orange (+Y), Front-Left = White (+Z), Front-Right = Blue (+X)!
        # That uses ZERO base flip — just yaw = -45° (putting +X Blue right, -(-X) wait +Z White left? At yaw=-45 cam is at (-X,+Y,+Z), wait at yaw=+45 cam is at (+X,+Y,+Z) so Front-Left is +Z, Front-Right is +X!!)!
        # Check: at yaw=+45, cam looks from (+1,+1,+1)/sqrt(3): right axis is (-1,0,1)? Wait Ry(+45): e_x -> (cos, 0, -sin), e_z -> (sin, 0, cos).
        # Left on screen (-e_x_cam) = -X_model? No, if p0 = Ry(45)*p, +Z_model maps to +X_cam (RIGHT!) and +X_model maps to -Z_cam? Wait!
        # Let's just use yaw=-45 (cam at (-sin45, ..., cos45)? Actually ry(-45): e_z -> (-sin45, 0, cos45) LEFT, e_x -> (+cos45, 0, sin45) RIGHT)!
        p0_pmst = np.array([-45.0, 24.0, 0.0, 6.2, w * 1.45, w * 0.50, h * 0.51])
        params, d, iou, rend, outl, _ = fit_perspective(im_pmst, solved, sil, p0_pmst, use_stickers=True, sil_weight=0.55)
        blend = cv2.addWeighted(im_pmst, 0.5, rend, 0.5, 0)
        outlined = im_pmst.copy()
        for poly in outl:
            cv2.polylines(outlined, [np.round(poly).astype(np.int32).reshape(-1, 1, 2)], True, (0, 235, 255), 1, cv2.LINE_AA)
        row = np.hstack([im_pmst, rend, blend, outlined])
        cv2.putText(row, f"PuzzleMaster Studio | Dice={d:.4f}, IoU={iou:.4f}", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (20, 220, 40), 2)
        cv2.imwrite(str(OUT_DIR / "layover_3d_puzzlemaster.png"), row)
        print(f"Saved layover_3d_puzzlemaster.png: Dice={d:.4f}, IoU={iou:.4f}, params={np.round(params, 2)}")

    # 3. puzzlemad_solved.jpg: Top = Red (-Y), Front-Left = Blue (+X), Front-Right = White (+Z)
    # Wait: Red (-Y) on Top, White (+Z) Front-Right, Blue (+X) Front-Left -> flip Z by 180° around Z axis: Rz(180) maps (+X, +Y, +Z) -> (-X, -Y, +Z),
    # then Ry(+45): -X moves toward -X_cam (left)? Wait ry(+45) maps +Z -> +X_cam (Front-Right!), -X -> -X_cam (Front-Left!)!
    # Check: roll=180°, yaw=+45°, pitch=-25° (wait pitch AFTER Ry(+45) in Rz@Rx@Ry tilts Top toward camera for negative/positive pitch):
    im_pm = cv2.imread(str(PHOTO_DIR / "puzzlemad_solved.jpg"))
    if im_pm is not None:
        h, w = im_pm.shape[:2]
        # Rz(180) @ Rx(-28) @ Ry(+45) -> wait roll=180 flips Y axis down so Top(+Y_screen) becomes -Y_model (Red), and flips X_cam!
        # So with roll=180: yaw=-45, pitch=-28! Let's test yaw=-135/45/-45 and pick best color-matched fit!
        best_pm = None
        for p0_cand in [
            np.array([-45.0, -28.0, 180.0, 6.5, w * 1.5, w * 0.50, h * 0.50]),
            np.array([45.0, -28.0, 180.0, 6.5, w * 1.5, w * 0.50, h * 0.50]),
        ]:
            cand = fit_perspective(im_pm, solved, None, p0_cand, use_stickers=True)
            if best_pm is None or cand[1] > best_pm[1]:
                best_pm = cand
        params, d, iou, rend, outl, _ = best_pm
        blend = cv2.addWeighted(im_pm, 0.5, rend, 0.5, 0)
        outlined = im_pm.copy()
        for poly in outl:
            cv2.polylines(outlined, [np.round(poly).astype(np.int32).reshape(-1, 1, 2)], True, (0, 235, 255), 2, cv2.LINE_AA)
        row = np.hstack([im_pm, rend, blend, outlined])
        cv2.putText(row, f"PuzzleMad Corner (Solved 3D) | Sticker Dice={d:.4f}, IoU={iou:.4f}", (16, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (20, 220, 40), 2)
        cv2.imwrite(str(OUT_DIR / "layover_3d_puzzlemad.png"), row)
        print(f"Saved layover_3d_puzzlemad.png: Sticker Dice={d:.4f}, IoU={iou:.4f}, params={np.round(params, 2)}")

    # Save metrics summary JSON
    with open(OUT_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump({"rectified": rect_metrics}, f, indent=2)


if __name__ == "__main__":
    main()
