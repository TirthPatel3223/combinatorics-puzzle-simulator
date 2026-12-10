"""3D render-over-photo layover verification with exact Z-buffer & studio background flood-fill."""
import json
from pathlib import Path
import cv2
import numpy as np
from scipy import optimize

MESH_DIR = Path("dev-assets/mixup/meshes")
OUT_DIR = Path("dev-assets/mixup/layover")
OUT_DIR.mkdir(parents=True, exist_ok=True)

CUBE_VERTS = np.array([
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
], dtype=float)

FACE_BGR = {
    "U": (244, 246, 246),
    "D": (0, 213, 255),
    "F": (96, 158, 0),
    "B": (186, 81, 0),
    "R": (43, 25, 208),
    "L": (0, 98, 255),
}

FACE_DEFS = {
    "U": ([0, 1, 0], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]),
    "D": ([0, -1, 0], [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]]),
    "F": ([0, 0, 1], [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]]),
    "B": ([0, 0, -1], [[1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]]),
    "R": ([1, 0, 0], [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]]),
    "L": ([-1, 0, 0], [[-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]]),
}


def rot_matrix(yaw: float, pitch: float, roll: float) -> np.ndarray:
    yr, pr, rr = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(yr), 0, np.sin(yr)], [0, 1, 0], [-np.sin(yr), 0, np.cos(yr)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pr), -np.sin(pr)], [0, np.sin(pr), np.cos(pr)]])
    Rz = np.array([[np.cos(rr), -np.sin(rr), 0], [np.sin(rr), np.cos(rr), 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


def project_pts(pts: np.ndarray, params: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    yaw, pitch, roll, dist, fpx, cx, cy = params
    R = rot_matrix(yaw, pitch, roll)
    p = pts @ R.T
    depth = np.maximum(0.4, dist - p[:, 2])
    px = cx + fpx * p[:, 0] / depth
    py = cy - fpx * p[:, 1] / depth
    return np.stack([px, py], axis=-1), depth


def extract_fg(img: np.ndarray) -> np.ndarray:
    """Segment puzzle foreground reliably without soft table shadows (closes across white top stickers)."""
    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    fg = ((gray < 158) | (hsv[:, :, 1] > 40)).astype(np.uint8) * 255
    fg[int(h * 0.84):, int(w * 0.64):] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((17, 17), np.uint8))
    contours, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cnt = max(contours, key=cv2.contourArea)
    clean = np.zeros_like(fg)
    cv2.drawContours(clean, [cnt], -1, 255, -1)
    return clean


def load_pose_tris(pose_file: Path):
    data = json.loads(pose_file.read_text(encoding="utf-8"))
    body_pts, body_tris = [], []
    stk_pts, stk_tris, stk_faces = [], [], []
    for p in data["pieces"]:
        for tri in p["bodyTris"]:
            i0 = len(body_pts)
            body_pts.extend([tri[0:3], tri[3:6], tri[6:9]])
            body_tris.append((i0, i0 + 1, i0 + 2))
        for s in p["stickers"]:
            f = s["face"]
            for tri in s["tris"]:
                i0 = len(stk_pts)
                stk_pts.extend([tri[0:3], tri[3:6], tri[6:9]])
                stk_tris.append((i0, i0 + 1, i0 + 2))
                stk_faces.append(f)
    return (
        np.array(body_pts, dtype=float),
        np.array(body_tris, dtype=np.int32),
        np.array(stk_pts, dtype=float),
        np.array(stk_tris, dtype=np.int32),
        stk_faces,
    )


def fit_camera_for_mesh(img: np.ndarray, fg: np.ndarray, hull_pts3d: np.ndarray, is_cube=True):
    h, w = fg.shape
    ys, xs = np.nonzero(fg)
    cx0, cy0 = float(xs.mean()), float(ys.mean())
    rad = 0.5 * max(xs.max() - xs.min(), ys.max() - ys.min())

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    darkness = np.clip((105.0 - gray.astype(np.float32)) / 105.0, 0.0, 1.0)
    darkness = cv2.GaussianBlur(darkness, (5, 5), 1.0)

    def iou_of(p):
        if p[3] < 4.0 or p[3] > 24.0 or p[4] < 250 or p[4] > 4800:
            return 0.0
        pts2, _ = project_pts(hull_pts3d, p)
        if is_cube:
            hull = cv2.convexHull(pts2.astype(np.float32)).reshape(-1, 2)
            sil = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(sil, [np.round(hull).astype(np.int32)], 255)
        else:
            sil = np.zeros((h, w), dtype=np.uint8)
            pts2i = np.round(pts2).astype(np.int32).reshape(-1, 3, 2)
            cv2.fillPoly(sil, list(pts2i), 255)
        inter = np.count_nonzero((sil > 0) & (fg > 0))
        union = np.count_nonzero((sil > 0) | (fg > 0))
        return inter / max(1, union)

    best_p, best_iou = None, 0.0
    for yaw in [-52, -40, -28, 28, 40, 52]:
        for pitch in [16, 24, 32, 40]:
            for dist in [7.5, 10.5]:
                fpx = rad * dist / 1.48
                p0 = np.array([float(yaw), float(pitch), 0.0, dist, fpx, cx0, cy0])
                v = iou_of(p0)
                if v > best_iou:
                    best_iou = v
                    best_p = p0

    res1 = optimize.minimize(lambda p: 1.0 - iou_of(p), best_p, method="Nelder-Mead",
                             options={"maxiter": 650, "xatol": 1e-2, "fatol": 1e-5})

    def stage2_loss(p):
        iou = iou_of(p)
        if iou < 0.80:
            return 10.0 - iou
        if is_cube:
            # Find which of the 4 top-hemisphere cube corners faces closest to camera (+Z in cam frame)
            R = rot_matrix(p[0], p[1], p[2])
            corners4 = np.array([[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1]], dtype=float)
            c_idx = int(np.argmax((corners4 @ R.T)[:, 2]))
            vc = corners4[c_idx]
            nb = np.array([[-vc[0], vc[1], vc[2]], [vc[0], -vc[1], vc[2]], [vc[0], vc[1], -vc[2]]], dtype=float)
            pts_int, _ = project_pts(np.vstack([vc, nb]), p)
            c = pts_int[0]
            edge_score = 0.0
            for end in pts_int[1:]:
                for t in np.linspace(0.08, 0.92, 22):
                    q = c * (1 - t) + end * t
                    ix, iy = int(round(q[0])), int(round(q[1]))
                    if 0 <= ix < w and 0 <= iy < h:
                        edge_score += darkness[iy, ix]
            return (1.0 - iou) - 0.002 * edge_score
        return 1.0 - iou

    res2 = optimize.minimize(stage2_loss, res1.x, method="Nelder-Mead",
                             options={"maxiter": 600, "xatol": 1e-3, "fatol": 1e-5})
    return res2.x, iou_of(res2.x)


def rasterize_zbuf(shape_hw, tris_2d, tris_invz, tris_col, canvas, mask, zbuf):
    """Exact perspective-correct 1/z Z-buffer rasterizer (linear in screen coordinates, zero bowing)."""
    h, w = shape_hw
    for (p0, p1, p2), (iz0, iz1, iz2), col in zip(tris_2d, tris_invz, tris_col):
        minx = max(0, int(np.floor(min(p0[0], p1[0], p2[0]))))
        maxx = min(w - 1, int(np.ceil(max(p0[0], p1[0], p2[0]))))
        miny = max(0, int(np.floor(min(p0[1], p1[1], p2[1]))))
        maxy = min(h - 1, int(np.ceil(max(p0[1], p1[1], p2[1]))))
        if minx > maxx or miny > maxy:
            continue
        area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
        if abs(area) < 1e-5:
            continue
        inv_a = 1.0 / area
        xs = np.arange(minx, maxx + 1, dtype=np.float32)[None, :]
        ys = np.arange(miny, maxy + 1, dtype=np.float32)[:, None]
        w0 = ((p1[0] - xs) * (p2[1] - ys) - (p1[1] - ys) * (p2[0] - xs)) * inv_a
        w1 = ((p2[0] - xs) * (p0[1] - ys) - (p2[1] - ys) * (p0[0] - xs)) * inv_a
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not np.any(inside):
            continue
        # Larger 1/z = closer to camera!
        invz_pix = w0 * iz0 + w1 * iz1 + w2 * iz2
        sub_iz = zbuf[miny:maxy + 1, minx:maxx + 1]
        upd = inside & (invz_pix > sub_iz)
        if np.any(upd):
            sub_iz[upd] = invz_pix[upd]
            sub_c = canvas[miny:maxy + 1, minx:maxx + 1]
            sub_c[upd] = col
            mask[miny:maxy + 1, minx:maxx + 1][upd] = 255


def render_mesh_view(shape_hw, cam, body_pts, body_tris, stk_pts, stk_tris, stk_faces):
    h, w = shape_hw
    canvas = np.full((h, w, 3), 245, dtype=np.uint8)
    mask = np.zeros((h, w), dtype=np.uint8)
    zbuf = np.zeros((h, w), dtype=np.float32)

    bp2, bd = project_pts(body_pts, cam)
    sp2, sd = project_pts(stk_pts, cam)
    R = rot_matrix(cam[0], cam[1], cam[2])

    t2d, tiz, tcol = [], [], []
    for t in body_tris:
        v0, v1, v2 = body_pts[t[0]], body_pts[t[1]], body_pts[t[2]]
        n = np.cross(v1 - v0, v2 - v0)
        nz = (R @ n)[2]
        if nz <= 0:
            continue
        light = max(0.32, min(1.0, 0.45 + 0.55 * (nz / (np.linalg.norm(n) + 1e-9))))
        col = tuple(int(c * light) for c in (34, 36, 40))
        t2d.append(bp2[t])
        tiz.append(1.0 / bd[t])
        tcol.append(col)

    for ti, t in enumerate(stk_tris):
        v0, v1, v2 = stk_pts[t[0]], stk_pts[t[1]], stk_pts[t[2]]
        n = np.cross(v1 - v0, v2 - v0)
        nz = (R @ n)[2]
        if nz <= 0:
            continue
        base = FACE_BGR[stk_faces[ti]]
        light = max(0.55, min(1.0, 0.62 + 0.38 * (nz / (np.linalg.norm(n) + 1e-9))))
        col = tuple(min(255, int(c * light)) for c in base)
        t2d.append(sp2[t])
        tiz.append(1.0 / (sd[t] - 0.002))
        tcol.append(col)

    rasterize_zbuf((h, w), t2d, tiz, tcol, canvas, mask, zbuf)
    return canvas, mask


def compute_face_sticker_dice(img: np.ndarray, cam: np.ndarray, stk_pts: np.ndarray, stk_tris: np.ndarray):
    R = rot_matrix(cam[0], cam[1], cam[2])
    vis = []
    for fn, (n, corners) in FACE_DEFS.items():
        nz = (R @ np.array(n, dtype=float))[2]
        if nz > 0.22:
            vis.append((fn, np.array(n, dtype=float), np.array(corners, dtype=float), nz))
    vis.sort(key=lambda x: -x[3])

    all_dices = []
    rect_overlays = []
    for fn, normal, corners, _ in vis[:3]:
        pts2, _ = project_pts(corners, cam)
        dst = np.array([[0, 0], [400, 0], [400, 400], [0, 400]], dtype=np.float32)
        H = cv2.getPerspectiveTransform(pts2.astype(np.float32), dst)
        rect = cv2.warpPerspective(img, H, (400, 400))

        # Segment stickers from dark plastic frame
        gray = cv2.cvtColor(rect, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(rect, cv2.COLOR_BGR2HSV)
        photo_stk = ((hsv[:, :, 1] > 45) | (gray > 148)).astype(np.uint8)
        photo_stk = cv2.morphologyEx(photo_stk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

        render_stk = np.zeros((400, 400), dtype=np.uint8)
        u_dir = corners[1] - corners[0]
        u_dir = u_dir / np.linalg.norm(u_dir)
        v_dir = corners[3] - corners[0]
        v_dir = v_dir / np.linalg.norm(v_dir)
        origin = corners[0]

        for t in stk_tris:
            tri = stk_pts[t]
            if np.mean(tri @ normal) < 0.99:
                continue
            pts_rect = []
            for p3 in tri:
                d = p3 - origin
                px = float(np.dot(d, u_dir)) * 200.0
                py = float(np.dot(d, v_dir)) * 200.0
                pts_rect.append([px, py])
            cv2.fillConvexPoly(render_stk, np.round(pts_rect).astype(np.int32), 1)

        inter = np.count_nonzero((photo_stk > 0) & (render_stk > 0))
        a = np.count_nonzero(photo_stk > 0)
        b = np.count_nonzero(render_stk > 0)
        dice = (2.0 * inter) / max(1, a + b)
        all_dices.append((fn, dice))

        contours, _ = cv2.findContours(render_stk, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        vis_rect = rect.copy()
        cv2.drawContours(vis_rect, contours, -1, (0, 255, 110), 2)
        rect_overlays.append((fn, vis_rect, dice))

    return all_dices, rect_overlays


CASES = [
    ("3x3-mixup", "solved", "dev-assets/mixup/photos/cubein-oskar-series/cubein_05.jpg", True),
    ("3x3x4-mixup", "solved", "dev-assets/mixup/photos/cubein-oskar-series/cubein_08.jpg", True),
    ("4x4x3-mixup", "solved", "dev-assets/mixup/photos/cubein-oskar-series/cubein_10.jpg", True),
    ("4x4-mixup", "solved", "dev-assets/mixup/photos/cubein-oskar-series/cubein_12.jpg", True),
    ("3x3-mixup-edge-split", "solved", "dev-assets/mixup/photos/cubein-er-series/cubein_35.jpg", True),
    ("4x4-mixup-edge-split", "solved", "dev-assets/mixup/photos/cubein-er-series/cubein_02.jpg", True),
    ("3x3-mixup-plus", "solved", "dev-assets/mixup/photos/cubein-plus-series/cubein_02.jpg", True),
    ("3x3x4-mixup-plus", "solved", "dev-assets/mixup/photos/cubein-plus-series/cubein_05.jpg", True),
    ("4x4x3-mixup-plus", "solved", "dev-assets/mixup/photos/cubein-plus-series/cubein_07.jpg", True),
    ("4x4-mixup-plus", "solved", "dev-assets/mixup/photos/cubein-plus-series/cubein_11.jpg", True),
    ("3x3-mixup-30deg", "solved", "dev-assets/mixup/photos/cubein-30deg/cubein_04.jpg", True),
    ("3x3-mixup", "turn45", "dev-assets/mixup/photos/cubein-oskar-series/cubein_01.jpg", False),
    ("3x3-mixup-plus", "turn45", "dev-assets/mixup/photos/cubein-plus-series/cubein_03.jpg", False),
    ("3x3-mixup-30deg", "turn30", "dev-assets/mixup/photos/cubein-30deg/cubein_06.jpg", False),
]

for mesh_id, tag, img_path, is_solved in CASES:
    img = cv2.imread(img_path)
    if img is None:
        print(f"SKIP missing image: {img_path}")
        continue
    pose_path = MESH_DIR / f"{mesh_id}__{tag}.json"
    body_pts, body_tris, stk_pts, stk_tris, stk_faces = load_pose_tris(pose_path)
    fg = extract_fg(img)

    if is_solved:
        cam, sil_iou = fit_camera_for_mesh(img, fg, CUBE_VERTS, is_cube=True)
    else:
        tri_pts_sub = body_pts[body_tris[::3]]
        cam, sil_iou = fit_camera_for_mesh(img, fg, tri_pts_sub.reshape(-1, 3), is_cube=False)

    rend_bgr, rend_mask = render_mesh_view(img.shape[:2], cam, body_pts, body_tris, stk_pts, stk_tris, stk_faces)
    inter_s = np.count_nonzero((fg > 0) & (rend_mask > 0))
    sil_dice = (2.0 * inter_s) / max(1, np.count_nonzero(fg > 0) + np.count_nonzero(rend_mask > 0))

    blend = cv2.addWeighted(img, 0.52, rend_bgr, 0.48, 0)
    rend_contours, _ = cv2.findContours(rend_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(blend, rend_contours, -1, (0, 255, 80), 2)

    panel_h = 460
    scale = panel_h / img.shape[0]
    pw = int(round(img.shape[1] * scale))
    trip = np.hstack([
        cv2.resize(img, (pw, panel_h)),
        cv2.resize(blend, (pw, panel_h)),
        cv2.resize(rend_bgr, (pw, panel_h)),
    ])
    out_png = OUT_DIR / f"{mesh_id}__{tag}.png"
    cv2.imwrite(str(out_png), trip)

    if is_solved:
        dices, rect_overlays = compute_face_sticker_dice(img, cam, stk_pts, stk_tris)
        mean_dice = sum(d for _, d in dices) / max(1, len(dices))
        if rect_overlays:
            strip = np.hstack([r for _, r, _ in rect_overlays])
            cv2.imwrite(str(OUT_DIR / f"{mesh_id}__rect_stickers.png"), strip)
        dice_str = ", ".join(f"{fn}:{d:.3f}" for fn, d in dices)
        print(f"[SOLVED] {mesh_id:22s} SilDice={sil_dice:.3f} RectStickerDice=({dice_str}) Mean={mean_dice:.3f}")
    else:
        print(f"[MIDTURN] {mesh_id:21s} ({tag}) SilDice={sil_dice:.3f}")
