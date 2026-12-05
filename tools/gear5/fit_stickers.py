"""
Calibrated face silhouette parameterization, clearance check, and optional consensus-photo
verification for Oskar's / CubeTwist Geared 5x5x5 (`75 mm`).

Normalizes half-cube outer plastic boundary to [-1, +1]^2 (1.0 unit = 37.5 mm; 1 mm = 0.026667 u).
Run without arguments to check 2D sticker clearances.
Run with `--consensus <path/to/consensus_mask_1000.npy>` to score 2D IoU & Dice against rectified photos.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon


SIZE_MM = 75.0
MM = 2.0 / SIZE_MM  # 1 mm in [-1, 1] halfSize=1 units

AXIS_CENTER = 0.402
PAD_CENTER = 0.793


def rounded_rect_poly(cx: float, cy: float, hx: float, hy: float, r: float, segs: int = 8) -> Polygon:
    r = min(r, hx * 0.99, hy * 0.99)
    pts: list[tuple[float, float]] = []
    corners = [
        (cx + hx - r, cy + hy - r, 0.0),
        (cx - hx + r, cy + hy - r, math.pi * 0.5),
        (cx - hx + r, cy - hy + r, math.pi),
        (cx + hx - r, cy - hy + r, math.pi * 1.5),
    ]
    for acx, acy, a0 in corners:
        for k in range(segs + 1):
            a = a0 + (math.pi * 0.5) * (k / segs)
            pts.append((acx + r * math.cos(a), acy + r * math.sin(a)))
    return Polygon(pts)


def cross_51_poly(cx: float, cy: float, hub_r: float = 0.038, arm_r: float = 0.0725) -> Polygon:
    """Four-fold symmetric `+` sticker silhouette for `tcenter` pinion 51."""
    pts: list[tuple[float, float]] = []
    n_quad = 28
    for q in range(4):
        ang0 = q * math.pi * 0.5
        for k in range(n_quad):
            t = k / n_quad
            phi = ang0 + t * math.pi * 0.5
            s = abs(math.cos(2.0 * (t * math.pi * 0.5)))
            r = hub_r + (arm_r - hub_r) * (s ** 3.6)
            pts.append((cx + r * math.cos(phi), cy + r * math.sin(phi)))
    return Polygon(pts).buffer(0.002, join_style=1)


def bullet_poly_along_x(
    x_flat: float,
    x_tip: float,
    cy: float,
    hw_pos_base: float,
    hw_neg_base: float,
    hw_pos_mid: float,
    hw_neg_mid: float,
    tip_y_offset: float = 0.0,
    exp_pos: float = 2.0,
    exp_neg: float = 2.0,
    corner_r: float = 0.008,
) -> Polygon:
    """
    Asymmetric bullet wedge oriented along X from flat end `x_flat` to pointed tip `x_tip`.
    Supports realistic shark-fin asymmetry seen in CubeTwist/Oskar mold (`pdf_p3_img0/2`).
    """
    dir_x = 1.0 if x_tip > x_flat else -1.0
    L = abs(x_tip - x_flat)
    xs_rel = np.linspace(0.0, L, 32)
    upper: list[tuple[float, float]] = []
    lower: list[tuple[float, float]] = []

    def side_offset(s: float, hw_b: float, hw_m: float, exp_n: float) -> float:
        u = s / L
        if s < corner_r:
            tc = (corner_r - s) / max(1e-6, corner_r)
            return (hw_b - corner_r) + corner_r * math.sqrt(max(0.0, 1.0 - tc * tc))
        if u < 0.42:
            tm = (u - (corner_r / L)) / max(1e-6, 0.42 - (corner_r / L))
            return hw_b + (hw_m - hw_b) * tm
        tn = (u - 0.42) / 0.58
        return hw_m * math.sqrt(max(0.0, 1.0 - tn ** exp_n))

    for s in xs_rel:
        u = s / L
        px = x_flat + dir_x * s
        # smoothly pull nose center toward tip_y_offset near u->1
        yc = cy + tip_y_offset * (u ** 2.2)
        dp = side_offset(s, hw_pos_base, hw_pos_mid, exp_pos)
        dn = side_offset(s, hw_neg_base, hw_neg_mid, exp_neg)
        upper.append((px, yc + dp))
        lower.append((px, yc - dn))

    poly_pts = upper + lower[::-1]
    if dir_x < 0:
        poly_pts = poly_pts[::-1]
    return Polygon(poly_pts).buffer(0)


def twing_poly(cx: float, y_outer: float, inward_sign: float) -> Polygon:
    """
    Smooth `T`-wing sticker silhouette along an outer cube edge at `cx`,
    opening inward in direction `inward_sign`.
    """
    bar_half_w = 0.165
    stem_len = 0.212
    right_pts: list[tuple[float, float]] = [
        (0.0, y_outer + inward_sign * 0.006),
        (bar_half_w - 0.042, y_outer + inward_sign * 0.006),
        (bar_half_w, y_outer + inward_sign * 0.014),
        (bar_half_w - 0.006, y_outer + inward_sign * 0.025),
        (bar_half_w * 0.62, y_outer + inward_sign * 0.035),
        (0.064, y_outer + inward_sign * 0.043),
        (0.040, y_outer + inward_sign * 0.054),
        (0.031, y_outer + inward_sign * 0.070),
        (0.029, y_outer + inward_sign * 0.095),
        (0.034, y_outer + inward_sign * 0.138),
        (0.032, y_outer + inward_sign * 0.165),
        (0.023, y_outer + inward_sign * 0.190),
        (0.009, y_outer + inward_sign * (stem_len - 0.004)),
        (0.0, y_outer + inward_sign * stem_len),
    ]
    full_right = [(cx + u, y) for (u, y) in right_pts]
    full_left = [(cx - u, y) for (u, y) in reversed(right_pts[1:-1])]
    return Polygon(full_right + full_left).buffer(0)


def rot90_poly(poly: Polygon, k: int) -> Polygon:
    coords = list(poly.exterior.coords)
    out = []
    for x, y in coords:
        for _ in range(k % 4):
            x, y = -y, x
        out.append((x, y))
    return Polygon(out)


def build_all_face_stickers() -> list[tuple[str, Polygon]]:
    """Return all 41 2D face stickers in normalized [-1, +1]^2 face coordinates."""
    stickers: list[tuple[str, Polygon]] = []

    # 1. Center pad (1)
    stickers.append(('center', rounded_rect_poly(0.0, 0.0, 0.161, 0.161, 0.030)))

    # 2. Corner pads (4)
    c0 = rounded_rect_poly(-PAD_CENTER, -PAD_CENTER, 0.165, 0.165, 0.034)
    for k in range(4):
        stickers.append((f'corner_{k}', rot90_poly(c0, k)))

    # 3. Midge pads (4)
    m0 = rounded_rect_poly(0.0, -PAD_CENTER, 0.165, 0.165, 0.034)
    for k in range(4):
        stickers.append((f'midge_{k}', rot90_poly(m0, k)))

    # 4. X-center pads (4)
    x0 = rounded_rect_poly(-AXIS_CENTER, -AXIS_CENTER, 0.043, 0.043, 0.012)
    for k in range(4):
        stickers.append((f'xcenter_{k}', rot90_poly(x0, k)))

    # 5. T-center pinion 51 cross pads (4)
    p51 = cross_51_poly(0.0, -AXIS_CENTER)
    for k in range(4):
        stickers.append((f'tcenter51_{k}', rot90_poly(p51, k)))

    # 6. Inner 53 bullets on T-center carrier 5 (8)
    # Note subtle vertical offset (+0.006 toward center face; flattish toward midge, rounded toward center!)
    b_in_L = bullet_poly_along_x(
        x_flat=-0.168, x_tip=-0.336, cy=-0.405,
        hw_pos_base=0.037, hw_neg_base=0.038,
        hw_pos_mid=0.034, hw_neg_mid=0.038,
        tip_y_offset=+0.008, exp_pos=2.2, exp_neg=1.55, corner_r=0.009,
    )
    b_in_R = bullet_poly_along_x(
        x_flat=+0.168, x_tip=+0.336, cy=-0.405,
        hw_pos_base=0.037, hw_neg_base=0.038,
        hw_pos_mid=0.034, hw_neg_mid=0.038,
        tip_y_offset=+0.008, exp_pos=2.2, exp_neg=1.55, corner_r=0.009,
    )
    for k in range(4):
        stickers.append((f'bullet_inL_{k}', rot90_poly(b_in_L, k)))
        stickers.append((f'bullet_inR_{k}', rot90_poly(b_in_R, k)))

    # 7. Outer 53 bullets on wingCarrier (8)
    # Outer vertical bullet along y in [-0.718, -0.478] around x=-0.405:
    # Inner face (toward Midge +X) flatter, outer face (toward Corner -X) tapers smoothly toward tip at (-0.397, -0.478).
    b_out_base = bullet_poly_along_x(
        x_flat=-0.718, x_tip=-0.478, cy=+0.405,
        hw_pos_base=0.049, hw_neg_base=0.049,
        hw_pos_mid=0.044, hw_neg_mid=0.044,
        tip_y_offset=-0.010, exp_pos=2.4, exp_neg=1.55, corner_r=0.008,
    )
    b_out_L = rot90_poly(b_out_base, 1)  # (-0.405, [-0.718..-0.478]) with tip pulled inward toward -0.395
    b_out_R = bullet_poly_along_x(
        x_flat=-0.718, x_tip=-0.478, cy=-0.405,
        hw_pos_base=0.049, hw_neg_base=0.049,
        hw_pos_mid=0.044, hw_neg_mid=0.044,
        tip_y_offset=+0.010, exp_pos=1.55, exp_neg=2.4, corner_r=0.008,
    )
    for k in range(4):
        stickers.append((f'bullet_outA_{k}', rot90_poly(b_out_L, k)))
        stickers.append((f'bullet_outB_{k}', rot90_poly(b_out_R, k)))

    # 8. T-wing 52 stickers (8)
    tw_L = twing_poly(-AXIS_CENTER, -1.0, +1.0)
    tw_R = twing_poly(+AXIS_CENTER, -1.0, +1.0)
    for k in range(4):
        stickers.append((f'twingA_{k}', rot90_poly(tw_L, k)))
        stickers.append((f'twingB_{k}', rot90_poly(tw_R, k)))

    return stickers


def check_clearances(stickers: list[tuple[str, Polygon]]) -> None:
    min_dist = 1e9
    min_pair = ('', '')
    for i in range(len(stickers)):
        ni, pi = stickers[i]
        assert pi.is_valid and pi.area > 0, f'{ni} invalid!'
        for j in range(i + 1, len(stickers)):
            nj, pj = stickers[j]
            d = pi.distance(pj)
            if d < min_dist:
                min_dist = d
                min_pair = (ni, nj)
    print(f'Validated {len(stickers)} face stickers; min pairwise distance = {min_dist:.4f} u ({min_dist/MM:.2f} mm) between {min_pair}')
    assert min_dist > 0.005, f'Sticker collision or too close: {min_pair} dist={min_dist}'


def score_against_consensus(stickers: list[tuple[str, Polygon]], mask_path: Path, out_overlay: Path | None) -> None:
    import cv2
    mask = np.load(str(mask_path))
    H, W = mask.shape
    pred = np.zeros((H, W), dtype=np.uint8)
    for _name, poly in stickers:
        pts = np.array([[(x + 1.0) * (W / 2.0), (y + 1.0) * (H / 2.0)] for (x, y) in poly.exterior.coords], dtype=np.int32)
        cv2.fillPoly(pred, [pts], 1)

    gt = (mask > 0.5).astype(np.uint8)
    inter = int(np.sum((pred > 0) & (gt > 0)))
    union = int(np.sum((pred > 0) | (gt > 0)))
    iou = inter / max(1, union)
    dice = 2.0 * inter / max(1, int(pred.sum() + gt.sum()))
    print(f'2D Consensus Sticker Score (41 pads): IoU = {iou:.4f}, Dice = {dice:.4f}')

    if out_overlay is not None:
        vis = np.zeros((H, W, 3), dtype=np.uint8)
        vis[(gt > 0) & (pred > 0)] = (40, 200, 40)
        vis[(gt > 0) & (pred == 0)] = (40, 40, 230)
        vis[(gt == 0) & (pred > 0)] = (230, 180, 40)
        cv2.imwrite(str(out_overlay), vis)
        print(f'Wrote 2D fit diagnostic overlay to {out_overlay}')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--consensus', type=Path, default=None)
    ap.add_argument('--overlay', type=Path, default=None)
    args = ap.parse_args()

    stickers = build_all_face_stickers()
    check_clearances(stickers)
    if args.consensus is not None:
        score_against_consensus(stickers, args.consensus, args.overlay)


if __name__ == '__main__':
    main()
