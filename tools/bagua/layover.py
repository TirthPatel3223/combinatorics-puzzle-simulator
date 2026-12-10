"""
3D Render-Over-Photo Layover Verification for DaYan Bagua Cube.
Reads exact exported 3D triangles (`bodies` and `stickers` from `dev-assets/bagua/mesh_export/*.json`)
generated directly by `src/bagua/render/pieces.ts`, rasterizes them with a true per-pixel Z-buffer
in both:
  1. D4-rectified face-on views (white-body DY-BaGua-07, black-body DY-BaGua-21, DY-BaGua-22)
  2. Pinhole 3D perspective views (solved DY-BaGua-07 & DY-BaGua-22, post-45-deg U+ DY-BaGua-06)
and measures exact Sticker Silhouette Dice / IoU against real image masks.
"""
import json
from pathlib import Path
import cv2
import numpy as np
from scipy import optimize

ROOT = Path(__file__).resolve().parents[2]
EXPORT_DIR = ROOT / "dev-assets/bagua/mesh_export"
PHOTO_DIR = ROOT / "dev-assets/bagua/photos/ziicube"
OUT_DIR = ROOT / "dev-assets/bagua/layover_out"
OUT_DIR.mkdir(parents=True, exist_ok=True)

EDGE_MM = 57.0
MM = 2.0 / EDGE_MM
# Matches src/bagua/config.ts LOOK.stickerOuterMarginMm = 1.42 mm
STICKER_OUTER_LIMIT = 1.0 - 1.42 * MM


def load_mesh(name: str) -> dict:
    with open(EXPORT_DIR / f"{name}.json", "r", encoding="utf-8") as f:
        return json.load(f)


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
    color_bgr: tuple[int, int, int],
    perspective: bool = True,
):
    """Exact per-pixel barycentric rasterizer with perspective-correct `1/z` depth test."""
    h, w = img.shape[:2]
    xmin = max(0, int(np.floor(min(p0[0], p1[0], p2[0]))))
    xmax = min(w - 1, int(np.ceil(max(p0[0], p1[0], p2[0]))))
    ymin = max(0, int(np.floor(min(p0[1], p1[1], p2[1]))))
    ymax = min(h - 1, int(np.ceil(max(p0[1], p1[1], p2[1]))))
    if xmax < xmin or ymax < ymin:
        return

    denom = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1])
    if abs(denom) < 1e-6:
        return

    xs = np.arange(xmin, xmax + 1, dtype=np.float64)[None, :] + 0.5
    ys = np.arange(ymin, ymax + 1, dtype=np.float64)[:, None] + 0.5

    w0 = ((p1[1] - p2[1]) * (xs - p2[0]) + (p2[0] - p1[0]) * (ys - p2[1])) / denom
    w1 = ((p2[1] - p0[1]) * (xs - p2[0]) + (p0[0] - p2[0]) * (ys - p2[1])) / denom
    w2 = 1.0 - w0 - w1

    inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
    if not np.any(inside):
        return

    if perspective:
        inv_z = w0 / z0 + w1 / z1 + w2 / z2
        z = 1.0 / np.maximum(inv_z, 1e-6)
    else:
        z = w0 * z0 + w1 * z1 + w2 * z2
    sub_z = zbuf[ymin : ymax + 1, xmin : xmax + 1]
    hit = inside & (z < sub_z)
    if not np.any(hit):
        return

    sub_z[hit] = z[hit]
    sub_img = img[ymin : ymax + 1, xmin : xmax + 1]
    sub_img[hit] = color_bgr
    if sil is not None:
        sil[ymin : ymax + 1, xmin : xmax + 1][hit] = 255


def rectify_sticker_quad_d4(
    img_bgr: np.ndarray,
    corners_init: np.ndarray,
    gray_feature_fn,
    size: int = 640,
    pad_frac: float = 0.08,
) -> tuple[np.ndarray, np.ndarray]:
    S_fit = 360
    dst_fit = np.array([[0, 0], [S_fit - 1, 0], [S_fit - 1, S_fit - 1], [0, S_fit - 1]], dtype=np.float32)
    feat = gray_feature_fn(img_bgr).astype(np.float32)

    def loss(delta: np.ndarray) -> float:
        pts = corners_init + delta.reshape(4, 2)
        M = cv2.getPerspectiveTransform(pts.astype(np.float32), dst_fit)
        w = cv2.warpPerspective(feat, M, (S_fit, S_fit), flags=cv2.INTER_LINEAR)
        m = int(0.03 * S_fit)
        c = w[m : S_fit - m, m : S_fit - m]
        diffs = [c - np.fliplr(c), c - np.flipud(c), c - c.T, c - np.rot90(c, 1)]
        return float(sum(np.mean(d * d) for d in diffs)) + 1e-4 * float(np.sum(delta * delta))

    res = optimize.minimize(loss, np.zeros(8), method="Powell", options={"maxiter": 450, "ftol": 1e-5})
    corners_opt = corners_init + res.x.reshape(4, 2)

    view_half = 1.0 + pad_frac
    L = STICKER_OUTER_LIMIT

    def cube_to_px(x: float, y: float) -> list[float]:
        return [
            (x / view_half + 1.0) * 0.5 * (size - 1),
            (1.0 - y / view_half) * 0.5 * (size - 1),
        ]

    dst_pts = np.array(
        [cube_to_px(-L, +L), cube_to_px(+L, +L), cube_to_px(+L, -L), cube_to_px(-L, -L)],
        dtype=np.float32,
    )
    M = cv2.getPerspectiveTransform(corners_opt.astype(np.float32), dst_pts)
    warped = cv2.warpPerspective(img_bgr, M, (size, size), flags=cv2.INTER_CUBIC)
    return warped, M


def fit_quad_from_contour(cnt: np.ndarray) -> np.ndarray:
    rect = cv2.minAreaRect(cnt.astype(np.float32))
    ctr = np.array(rect[0], dtype=float)
    ang = np.radians(rect[2])
    R = np.array([[np.cos(-ang), -np.sin(-ang)], [np.sin(-ang), np.cos(-ang)]])
    rot = (cnt - ctr) @ R.T
    mx, my = np.max(np.abs(rot[:, 0])) * 0.72, np.max(np.abs(rot[:, 1])) * 0.72
    hx, hy = np.max(np.abs(rot[:, 0])) * 0.65, np.max(np.abs(rot[:, 1])) * 0.65

    def fit_line(pts: np.ndarray) -> np.ndarray:
        m = pts.mean(0)
        _, _, vt = np.linalg.svd(pts - m)
        n = vt[-1]
        return np.array([n[0], n[1], -n @ m])

    lines = [
        fit_line(rot[(rot[:, 1] < -my) & (np.abs(rot[:, 0]) < hx)]),
        fit_line(rot[(rot[:, 0] > mx) & (np.abs(rot[:, 1]) < hy)]),
        fit_line(rot[(rot[:, 1] > my) & (np.abs(rot[:, 0]) < hx)]),
        fit_line(rot[(rot[:, 0] < -mx) & (np.abs(rot[:, 1]) < hy)]),
    ]

    def ix(l1: np.ndarray, l2: np.ndarray) -> np.ndarray:
        p = np.cross(l1, l2)
        return p[:2] / p[2]

    c_orig = np.array([ix(lines[i], lines[(i + 1) % 4]) @ R + ctr for i in range(4)])
    s_idx = int(np.argmin(c_orig[:, 0] + c_orig[:, 1]))
    c_orig = np.roll(c_orig, -s_idx, axis=0)
    if c_orig[1, 0] < c_orig[3, 0]:
        c_orig = np.array([c_orig[0], c_orig[3], c_orig[2], c_orig[1]])
    return c_orig


def find_07_blue_corners(im07: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(im07, cv2.COLOR_BGR2HSV)
    blue = ((hsv[:, :, 0] >= 100) & (hsv[:, :, 0] <= 130) & (hsv[:, :, 1] > 95) & (hsv[:, :, 2] > 60)).astype(np.uint8)
    num, lab, stats, _ = cv2.connectedComponentsWithStats(blue)
    best = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    mask = cv2.morphologyEx((lab == best).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((17, 17), np.uint8))
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cnt = max(cnts, key=cv2.contourArea).reshape(-1, 2).astype(float)
    ctr = cnt.mean(0)
    ang = -np.pi / 4
    R = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
    rot = (cnt - ctr) @ R.T
    mx, my = np.max(np.abs(rot[:, 0])) * 0.62, np.max(np.abs(rot[:, 1])) * 0.62

    def fit_line(pts):
        m = pts.mean(0)
        _, _, vt = np.linalg.svd(pts - m)
        n = vt[-1]
        return np.array([n[0], n[1], -n @ m])

    lines = [
        fit_line(rot[(rot[:, 1] < -my) & (np.abs(rot[:, 0]) < mx)]),
        fit_line(rot[(rot[:, 0] > mx) & (np.abs(rot[:, 1]) < my)]),
        fit_line(rot[(rot[:, 1] > my) & (np.abs(rot[:, 0]) < mx)]),
        fit_line(rot[(rot[:, 0] < -mx) & (np.abs(rot[:, 1]) < my)]),
    ]

    def ix(l1, l2):
        p = np.cross(l1, l2)
        return p[:2] / p[2]

    c_orig = np.array([ix(lines[i], lines[(i + 1) % 4]) @ R + ctr for i in range(4)])
    top_idx = int(np.argmin(c_orig[:, 1]))
    c_orig = np.roll(c_orig, -top_idx, axis=0)
    if c_orig[1, 0] < c_orig[3, 0]:
        c_orig = np.array([c_orig[0], c_orig[3], c_orig[2], c_orig[1]])
    return c_orig


def find_21_blue_corners(im21: np.ndarray) -> np.ndarray:
    """Black-body cube's lower-left Blue face sits in x=[0.08*w, 0.42*w], y=[0.44*h, 0.94*h]."""
    h, w = im21.shape[:2]
    hsv = cv2.cvtColor(im21, cv2.COLOR_BGR2HSV)
    blue = ((hsv[:, :, 0] >= 95) & (hsv[:, :, 0] <= 130) & (hsv[:, :, 1] > 95) & (hsv[:, :, 2] > 55)).astype(np.uint8)
    roi = np.zeros_like(blue)
    roi[int(0.44 * h) : int(0.94 * h), int(0.08 * w) : int(0.42 * w)] = 1
    blue &= roi
    closed = cv2.morphologyEx(blue * 255, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    num, lab, stats, _ = cv2.connectedComponentsWithStats(closed)
    best = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    cnts, _ = cv2.findContours((lab == best).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cnt = max(cnts, key=cv2.contourArea).reshape(-1, 2).astype(float)
    return fit_quad_from_contour(cnt)


def find_22_white_corners(im22: np.ndarray) -> np.ndarray:
    h, w = im22.shape[:2]
    hsv = cv2.cvtColor(im22, cv2.COLOR_BGR2HSV)
    white = ((hsv[:, :, 1] < 45) & (hsv[:, :, 2] > 155)).astype(np.uint8)
    roi = np.zeros_like(white)
    roi[int(0.22 * h) : int(0.95 * h), int(0.24 * w) : int(0.55 * w)] = 1
    white &= roi
    ff = white.copy()
    mask_ff = np.zeros((h + 2, w + 2), np.uint8)
    for y in range(int(0.22 * h), int(0.95 * h)):
        for x in (int(0.24 * w), int(0.55 * w) - 1):
            if ff[y, x]:
                cv2.floodFill(ff, mask_ff, (x, y), 0)
    for x in range(int(0.24 * w), int(0.55 * w)):
        for y in (int(0.22 * h), int(0.95 * h) - 1):
            if ff[y, x]:
                cv2.floodFill(ff, mask_ff, (x, y), 0)
    closed = cv2.morphologyEx(ff, cv2.MORPH_CLOSE, np.ones((23, 23), np.uint8))
    num, lab, stats, _ = cv2.connectedComponentsWithStats(closed)
    best = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    cnts, _ = cv2.findContours((lab == best).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cnt = max(cnts, key=cv2.contourArea).reshape(-1, 2).astype(float)
    return fit_quad_from_contour(cnt)


def render_ortho_face(
    mesh: dict,
    face_id: str,
    size: int = 640,
    pad_frac: float = 0.08,
    black_body: bool = True,
) -> tuple[np.ndarray, np.ndarray, list[np.ndarray]]:
    view_half = 1.0 + pad_frac

    def proj(p3: np.ndarray) -> np.ndarray:
        if face_id == "F":
            x, y, z = p3[..., 0], p3[..., 1], p3[..., 2]
        elif face_id == "B":
            x, y, z = -p3[..., 0], p3[..., 1], -p3[..., 2]
        elif face_id == "U":
            x, y, z = p3[..., 0], -p3[..., 2], p3[..., 1]
        elif face_id == "R":
            x, y, z = -p3[..., 2], p3[..., 1], p3[..., 0]
        else:
            x, y, z = p3[..., 0], p3[..., 1], p3[..., 2]
        px = (x / view_half + 1.0) * 0.5 * (size - 1)
        py = (1.0 - y / view_half) * 0.5 * (size - 1)
        # Depth smaller = closer to viewer -> use `-z`
        return np.stack([px, py, -z], axis=-1)

    bg_color = (242, 242, 244)
    img = np.full((size, size, 3), bg_color, dtype=np.uint8)
    zbuf = np.full((size, size), np.inf, dtype=np.float64)
    body_color = (28, 30, 34) if black_body else (238, 238, 242)
    edge_shade = (54, 58, 64) if black_body else (204, 206, 212)
    vn = np.array({"F": [0, 0, 1], "B": [0, 0, -1], "U": [0, 1, 0], "R": [1, 0, 0]}[face_id], dtype=float)

    for body in mesh["bodies"]:
        V3 = np.asarray(body["verts"], dtype=np.float64)
        V = proj(V3)
        for i0, i1, i2 in body["tris"]:
            if V3[i0].dot(vn) < 0.35 and V3[i1].dot(vn) < 0.35 and V3[i2].dot(vn) < 0.35:
                continue
            n3 = np.cross(V3[i1] - V3[i0], V3[i2] - V3[i0])
            nn = np.linalg.norm(n3)
            if nn < 1e-12 or np.dot(n3, vn) <= 0:
                continue
            d = np.dot(n3 / nn, vn)
            col = body_color if d > 0.92 else edge_shade
            rasterize_tri_zbuf(
                img, zbuf, None,
                V[i0, :2], V[i1, :2], V[i2, :2],
                float(V[i0, 2]), float(V[i1, 2]), float(V[i2, 2]),
                col,
                perspective=False,
            )

    st_mask = np.zeros((size, size), dtype=np.uint8)
    outlines: list[np.ndarray] = []
    for st in mesh["stickers"]:
        if st["face"] != face_id:
            continue
        hex_col = st["color"]
        bgr = (hex_col & 0xFF, (hex_col >> 8) & 0xFF, (hex_col >> 16) & 0xFF)
        for tri3 in st["tris3d"]:
            pt = proj(np.asarray(tri3, dtype=np.float64))
            rasterize_tri_zbuf(
                img, zbuf, st_mask,
                pt[0, :2], pt[1, :2], pt[2, :2],
                float(pt[0, 2]), float(pt[1, 2]), float(pt[2, 2]),
                bgr,
                perspective=False,
            )
        outlines.append(proj(np.asarray(st["poly3d"], dtype=np.float64))[:, :2])

    return img, st_mask, outlines


def extract_real_sticker_mask(warped_bgr: np.ndarray, kind: str) -> np.ndarray:
    hsv = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2HSV)
    if kind == "blue":
        m = (hsv[:, :, 0] >= 95) & (hsv[:, :, 0] <= 135) & (hsv[:, :, 1] > 80) & (hsv[:, :, 2] > 45)
        mask_u8 = m.astype(np.uint8) * 255
    elif kind == "white":
        gray = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2GRAY)
        m = (gray > 140) & (hsv[:, :, 1] < 55)
        S = warped_bgr.shape[0]
        lo = int(((-STICKER_OUTER_LIMIT / 1.08 + 1.0) * 0.5) * S)
        hi = int(((+STICKER_OUTER_LIMIT / 1.08 + 1.0) * 0.5) * S)
        roi = np.zeros_like(m)
        roi[lo:hi, lo:hi] = True
        m &= roi
        mask_u8 = m.astype(np.uint8) * 255
        # Fill the black printed DaYan logo inside the central octagon (purely surface ink, not a plastic gap!)
        c_lo, c_hi = int(0.36 * S), int(0.64 * S)
        center_patch = mask_u8[c_lo:c_hi, c_lo:c_hi].copy()
        num, lab, stats, _ = cv2.connectedComponentsWithStats(255 - center_patch)
        for lid in range(1, num):
            if stats[lid, cv2.CC_STAT_AREA] < 3500:
                center_patch[lab == lid] = 255
        mask_u8[c_lo:c_hi, c_lo:c_hi] = center_patch
    else:
        raise ValueError(kind)
    return mask_u8


def dice_iou(a: np.ndarray, b: np.ndarray) -> tuple[float, float]:
    aa = a > 127
    bb = b > 127
    inter = int(np.sum(aa & bb))
    sa, sb = int(np.sum(aa)), int(np.sum(bb))
    union = int(np.sum(aa | bb))
    return (2.0 * inter / (sa + sb)) if (sa + sb) > 0 else 0.0, (inter / union) if union > 0 else 0.0


def make_row(
    real_bgr: np.ndarray,
    rend_bgr: np.ndarray,
    real_mask: np.ndarray,
    pred_mask: np.ndarray,
    outlines: list[np.ndarray],
    label: str,
) -> tuple[np.ndarray, float, float]:
    dice, iou = dice_iou(real_mask, pred_mask)
    blend = cv2.addWeighted(real_bgr, 0.5, rend_bgr, 0.5, 0)
    outlined = real_bgr.copy()
    for poly in outlines:
        pts = np.round(poly).astype(np.int32).reshape(-1, 1, 2)
        cv2.polylines(outlined, [pts], True, (0, 240, 255), 2, lineType=cv2.LINE_AA)
    row = np.hstack([real_bgr, rend_bgr, blend, outlined])
    cv2.putText(
        row,
        f"{label}  |  Sticker Dice={dice:.4f}, IoU={iou:.4f}",
        (16, 32),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.78,
        (20, 220, 40),
        2,
        cv2.LINE_AA,
    )
    return row, dice, iou


def build_faceon_sheet(solved: dict):
    S = 640
    im07 = cv2.imread(str(PHOTO_DIR / "DY-BaGua-07.JPG"))
    c07 = find_07_blue_corners(im07)
    w07, _ = rectify_sticker_quad_d4(im07, c07, lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), size=S)
    rend07, pmask07, out07 = render_ortho_face(solved, "B", size=S, black_body=False)
    rmask07 = extract_real_sticker_mask(w07, "blue")
    row07, d07, i07 = make_row(w07, rend07, rmask07, pmask07, out07, "DY-BaGua-07 (White body, Blue)")

    im21 = cv2.imread(str(PHOTO_DIR / "DY-BaGua-21.JPG"))
    c21 = find_21_blue_corners(im21)
    w21, _ = rectify_sticker_quad_d4(im21, c21, lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[:, :, 2], size=S)
    rend21, pmask21, out21 = render_ortho_face(solved, "B", size=S, black_body=True)
    rmask21 = extract_real_sticker_mask(w21, "blue")
    row21, d21, i21 = make_row(w21, rend21, rmask21, pmask21, out21, "DY-BaGua-21 (Black body, Blue)")

    im22 = cv2.imread(str(PHOTO_DIR / "DY-BaGua-22.JPG"))
    c22 = find_22_white_corners(im22)
    w22, _ = rectify_sticker_quad_d4(im22, c22, lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), size=S)
    rend22, pmask22, out22 = render_ortho_face(solved, "U", size=S, black_body=True)
    rmask22 = extract_real_sticker_mask(w22, "white")
    row22, d22, i22 = make_row(w22, rend22, rmask22, pmask22, out22, "DY-BaGua-22 (Black body, White)")

    sheet = np.vstack([row07, row21, row22])
    out_path = OUT_DIR / "layover_faceon.png"
    cv2.imwrite(str(out_path), sheet)
    print(f"Saved {out_path}")
    print(f"  DY-BaGua-07: Dice={d07:.4f}, IoU={i07:.4f}")
    print(f"  DY-BaGua-21: Dice={d21:.4f}, IoU={i21:.4f}")
    print(f"  DY-BaGua-22: Dice={d22:.4f}, IoU={i22:.4f}")


def project_perspective(pts3: np.ndarray, params: np.ndarray):
    yaw, pitch, roll, dist, fpx, cx, cy = params
    yr, pr, rr = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(yr), 0, np.sin(yr)], [0, 1, 0], [-np.sin(yr), 0, np.cos(yr)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pr), -np.sin(pr)], [0, np.sin(pr), np.cos(pr)]])
    Rz = np.array([[np.cos(rr), -np.sin(rr), 0], [np.sin(rr), np.cos(rr), 0], [0, 0, 1]])
    R = Rz @ Rx @ Ry
    p = pts3 @ R.T
    depth = dist - p[:, 2]
    px = cx + fpx * p[:, 0] / depth
    py = cy - fpx * p[:, 1] / depth
    return np.stack([px, py], axis=-1), depth, R


def render_perspective_zbuf(
    mesh: dict,
    w: int,
    h: int,
    params: np.ndarray,
    black_body: bool = False,
) -> tuple[np.ndarray, list[np.ndarray], np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    img = np.full((h, w, 3), (242, 242, 244), dtype=np.uint8)
    zbuf = np.full((h, w), np.inf, dtype=np.float64)
    sil = np.zeros((h, w), dtype=np.uint8)

    yr, pr, rr = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(yr), 0, np.sin(yr)], [0, 1, 0], [-np.sin(yr), 0, np.cos(yr)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pr), -np.sin(pr)], [0, np.sin(pr), np.cos(pr)]])
    Rz = np.array([[np.cos(rr), -np.sin(rr), 0], [np.sin(rr), np.cos(rr), 0], [0, 0, 1]])
    R = Rz @ Rx @ Ry

    light = np.array([0.35, 0.72, 0.60])
    light /= np.linalg.norm(light)
    base_col = np.array([32, 34, 38] if black_body else [226, 228, 232], dtype=float)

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
            shade = 0.74 + 0.26 * max(0.0, float(np.dot(n / (nn + 1e-12), light)))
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
        n = np.cross(p3[1] - p3[0], p3[2] - p3[0])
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
            # Nudge depth slightly forward for anti-aliasing seam cleanliness (physical lift already separated them!)
            rasterize_tri_zbuf(
                img, zbuf, None,
                tp2[0], tp2[1], tp2[2],
                float(td[0]) - 1e-3, float(td[1]) - 1e-3, float(td[2]) - 1e-3,
                bgr,
            )

    return img, outlines, sil


def fit_and_render_perspective(
    img_bgr: np.ndarray,
    mesh: dict,
    real_sil: np.ndarray,
    p0: np.ndarray,
    label: str,
    filename: str,
    black_body: bool = False,
):
    h, w = img_bgr.shape[:2]
    sample_pts = np.asarray([v for b in mesh["bodies"] for v in b["verts"][::3]], dtype=np.float64)

    def hull_loss(params: np.ndarray) -> float:
        yaw, pitch, roll, dist, fpx, cx, cy = params
        if dist < 5.5 or dist > 9.5 or fpx < w * 1.1 or fpx > w * 1.9:
            return 1e6
        proj, _, _ = project_perspective(sample_pts, params)
        hull = cv2.convexHull(proj.astype(np.float32)).astype(np.int32)
        pred_sil = np.zeros((h, w), dtype=np.uint8)
        cv2.fillConvexPoly(pred_sil, hull, 255)
        dice, _ = dice_iou(real_sil, pred_sil)
        return 1.0 - dice

    res = optimize.minimize(
        hull_loss, p0, method="Nelder-Mead", options={"maxiter": 300, "xatol": 0.35, "fatol": 1e-4}
    )
    best_params = res.x
    rend, outlines, pred_sil = render_perspective_zbuf(mesh, w, h, best_params, black_body=black_body)
    dice, iou = dice_iou(real_sil, pred_sil)

    blend = cv2.addWeighted(img_bgr, 0.5, rend, 0.5, 0)
    outlined = img_bgr.copy()
    for poly in outlines:
        pts = np.round(poly).astype(np.int32).reshape(-1, 1, 2)
        cv2.polylines(outlined, [pts], True, (0, 230, 255), 1, lineType=cv2.LINE_AA)

    row = np.hstack([img_bgr, rend, blend, outlined])
    cv2.putText(
        row,
        f"{label}  |  Silhouette Dice={dice:.4f}, IoU={iou:.4f}",
        (16, 32),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.78,
        (20, 220, 40),
        2,
        cv2.LINE_AA,
    )
    out_path = OUT_DIR / filename
    cv2.imwrite(str(out_path), row)
    print(f"Saved {out_path}: Silhouette Dice={dice:.4f}, IoU={iou:.4f}, params={np.round(best_params, 2)}")


def main():
    solved = load_mesh("solved")
    u_plus = load_mesh("u_plus")

    build_faceon_sheet(solved)

    # 3D perspective solved check on DY-BaGua-07.JPG
    im07 = cv2.imread(str(PHOTO_DIR / "DY-BaGua-07.JPG"))
    hsv07 = cv2.cvtColor(im07, cv2.COLOR_BGR2HSV)
    fg07 = ((hsv07[:, :, 1] > 45) | (hsv07[:, :, 2] < 195)).astype(np.uint8) * 255
    fg07[int(0.88 * im07.shape[0]) :, int(0.75 * im07.shape[1]) :] = 0
    fg07 = cv2.morphologyEx(fg07, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    num, lab, stats, _ = cv2.connectedComponentsWithStats(fg07)
    best07 = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    cnts07, _ = cv2.findContours((lab == best07).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    hull07 = cv2.convexHull(max(cnts07, key=cv2.contourArea))
    sil07 = np.zeros(im07.shape[:2], dtype=np.uint8)
    cv2.fillConvexPoly(sil07, hull07, 255)
    h07, w07 = im07.shape[:2]
    fit_and_render_perspective(
        im07,
        solved,
        sil07,
        np.array([180.0, 14.0, 45.0, 7.0, w07 * 1.45, w07 * 0.49, h07 * 0.52]),
        "DY-BaGua-07 3D Solved",
        "layover_3d_solved_07.png",
        black_body=False,
    )

    # 3D perspective post-45°-turn (`U+`, White face turned 45°) on DY-BaGua-06.JPG
    im06 = cv2.imread(str(PHOTO_DIR / "DY-BaGua-06.JPG"))
    h06, w06 = im06.shape[:2]
    hsv06 = cv2.cvtColor(im06, cv2.COLOR_BGR2HSV)
    fg06 = ((hsv06[:, :, 1] > 45) | (hsv06[:, :, 2] < 195)).astype(np.uint8) * 255
    fg06[int(0.88 * h06) :, int(0.75 * w06) :] = 0
    fg06 = cv2.morphologyEx(fg06, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    num, lab, stats, _ = cv2.connectedComponentsWithStats(fg06)
    best06 = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    sil06 = cv2.morphologyEx((lab == best06).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((19, 19), np.uint8))
    rot_base = np.array([
        [0.0, 1.0, 0.0],
        [1.0, 0.0, 0.0],
        [0.0, 0.0, -1.0],
    ])
    for b in u_plus["bodies"]:
        b["verts"] = (np.asarray(b["verts"]) @ rot_base.T).tolist()
    for st in u_plus["stickers"]:
        st["poly3d"] = (np.asarray(st["poly3d"]) @ rot_base.T).tolist()
        st["tris3d"] = [(np.asarray(t) @ rot_base.T).tolist() for t in st["tris3d"]]
    fit_and_render_perspective(
        im06,
        u_plus,
        sil06,
        np.array([128.0, 22.0, -4.0, 6.8, w06 * 1.45, w06 * 0.50, h06 * 0.52]),
        "DY-BaGua-06 3D U+ 45deg",
        "layover_3d_uplus_06.png",
        black_body=False,
    )


if __name__ == "__main__":
    main()
