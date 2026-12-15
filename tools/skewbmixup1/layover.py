"""
3D render-over-photo layover verification for MFJS MeiLong Skewb Mixup I, II & III.

Generates:
  1. fit-out/skewbmixup1/layover-sheet.png (V1)
  2. fit-out/skewbmixup1/layover-v2-sheet.png (V2)
  3. fit-out/skewbmixup1/layover-v3-sheet.png (V3)
  4. Quantitative Dice, IoU, GapOv & per-family metrics vs perturbed model.
  5. fit-out/skewbmixup1/multi-angle.png & fit-out/skewbmixup1/multi-angle-v23.png.
"""

import cv2
import numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "fit-out" / "skewbmixup1"
RECT1 = ROOT / "dev-assets" / "meilong-skewb-mixup-1" / "rect"
RECT23 = ROOT / "dev-assets" / "meilong-skewb-mixup-23" / "rect"
S = 600


def outlines(mask):
    return cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]


def extract_photo_surface_mask(img):
    """Extract bright flat piece surface mask (excluding dark crevices/gaps) from a rectified face."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    bh = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, kernel)
    gap = bh > 14
    border = np.zeros((S, S), bool)
    m = int(round(0.015 * S / 2))
    border[m:S - m, m:S - m] = True
    return (~gap) & border


def score_masks(photo_surf, model_kinds, exclude_mask=None):
    valid = np.ones((S, S), bool) if exclude_mask is None else (~exclude_mask)
    model_all = (model_kinds > 0) & valid
    ps = photo_surf & valid
    inter = (ps & model_all).sum()
    dice = 2 * inter / max(1, ps.sum() + model_all.sum())
    iou = inter / max(1, (ps | model_all).sum())

    interior = np.zeros((S, S), bool)
    m = int(round(0.05 * S / 2))
    interior[m:S - m, m:S - m] = True
    interior &= valid

    fam_scores = {}
    for fname, kval in [("Center", 85), ("HalfCircle", 170), ("Corner", 255)]:
        m_fam = model_kinds == kval
        nb = cv2.dilate(m_fam.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        other = (model_kinds > 0) & (~m_fam)
        nb = nb & (~other) & interior
        p_fam = photo_surf & nb
        m_int = m_fam & interior
        i_f = (p_fam & m_int).sum()
        d_f = 2 * i_f / max(1, p_fam.sum() + m_int.sum())
        n_comp, _, stats, _ = cv2.connectedComponentsWithStats(m_fam.astype(np.uint8))
        real_comps = sum(1 for k in range(1, n_comp) if stats[k, cv2.CC_STAT_AREA] > 50)
        fam_scores[fname] = (d_f, real_comps)

    # Also score interior groove/seam alignment via dilated gap overlap
    pg = (~photo_surf) & interior
    mg = (model_kinds == 0) & interior
    k5 = np.ones((5, 5), np.uint8)
    pg_d = cv2.dilate(pg.astype(np.uint8), k5) > 0
    mg_d = cv2.dilate(mg.astype(np.uint8), k5) > 0
    gap_overlap = ((pg & mg_d).sum() + (mg & pg_d).sum()) / max(1, pg.sum() + mg.sum())

    return dice, iou, gap_overlap, fam_scores


def run_variant(label, rgb_name, kinds_name, pert_name, rect_dir, faces, out_sheet):
    ortho_rgb = cv2.imread(str(OUT / rgb_name))
    ortho_kinds = cv2.imread(str(OUT / kinds_name), cv2.IMREAD_GRAYSCALE)
    pert_kinds = cv2.imread(str(OUT / pert_name), cv2.IMREAD_GRAYSCALE)
    model_mask = ortho_kinds > 0

    cnt_center = outlines(ortho_kinds == 85)
    cnt_half = outlines(ortho_kinds == 170)
    cnt_corner = outlines(ortho_kinds == 255)

    print(f"\n=== {label} ===")
    rows = []
    for name, rot90, excl in faces:
        photo = cv2.imread(str(rect_dir / f"{name}.png"))
        if rot90:
            photo = cv2.rotate(photo, cv2.ROTATE_90_CLOCKWISE)
        c_bgr = photo[S // 2 - 20 : S // 2 + 20, S // 2 - 20 : S // 2 + 20].mean(axis=(0, 1))
        lum = cv2.cvtColor(ortho_rgb, cv2.COLOR_BGR2GRAY).astype(float) / 215.0
        recolored = np.clip(lum[..., None] * c_bgr[None, None, :], 0, 255).astype(np.uint8)
        recolored[~model_mask] = ortho_rgb[~model_mask]

        photo_surf = extract_photo_surface_mask(photo)
        dice, iou, gap_ov, fam = score_masks(photo_surf, ortho_kinds, excl)
        _, _, gap_pert, fam_pert = score_masks(photo_surf, pert_kinds, excl)
        print(
            f"{name:18s} | Surface Dice={dice:.3f} IoU={iou:.3f} GapOv={gap_ov:.3f} (pert {gap_pert:.3f}) | "
            f"Center={fam['Center'][0]:.3f} (n={fam['Center'][1]}), "
            f"Sector={fam['HalfCircle'][0]:.3f} (n={fam['HalfCircle'][1]}, pert {fam_pert['HalfCircle'][0]:.3f}), "
            f"Corner={fam['Corner'][0]:.3f} (n={fam['Corner'][1]})"
        )

        blend = cv2.addWeighted(photo, 0.5, recolored, 0.5, 0)
        lines = photo.copy()
        cv2.drawContours(lines, cnt_center, -1, (0, 255, 0), 2)
        cv2.drawContours(lines, cnt_half, -1, (255, 255, 0), 2)
        cv2.drawContours(lines, cnt_corner, -1, (255, 0, 255), 2)

        row = np.hstack([photo, recolored, blend, lines])
        cv2.putText(row, f"{name}  Dice {dice:.3f}", (S + 12, S - 16), 0, 0.75, (0, 0, 0), 2)
        rows.append(row)

    sheet = np.vstack(rows)
    cv2.imwrite(str(OUT / out_sheet), sheet)
    print(f"Saved {OUT / out_sheet}")


def main():
    ys, xs = np.mgrid[0:S, 0:S]
    u = 2.0 * xs / S - 1.0
    v = 1.0 - 2.0 * ys / S
    brent_excl = (v < -0.05) & (np.abs(u) > 0.35)

    run_variant(
        "Mixup I (V1)",
        "ortho-face.ppm",
        "ortho-kinds.pgm",
        "ortho-perturbed-kinds.pgm",
        RECT1,
        [
            ("shop2_blue", False, None),
            ("shop2_red", True, None),
            ("scs1_yellow", False, None),
            ("brent20_blue", False, brent_excl),
            ("z3_153_white", False, None),
        ],
        "layover-sheet.png",
    )

    run_variant(
        "Mixup II (V2)",
        "ortho-v2-face.ppm",
        "ortho-v2-kinds.pgm",
        "ortho-v2-perturbed-kinds.pgm",
        RECT23,
        [
            ("col_v2_blue", False, None),
            ("col_v2_red", True, None),
            ("cubicle_v2_yellow", True, None),
        ],
        "layover-v2-sheet.png",
    )

    run_variant(
        "Mixup III (V3)",
        "ortho-v3-face.ppm",
        "ortho-v3-kinds.pgm",
        "ortho-v3-perturbed-kinds.pgm",
        RECT23,
        [
            ("col_v3_blue", False, None),
            ("col_v3_red", True, None),
            ("cubicle_v3_yellow", True, None),
        ],
        "layover-v3-sheet.png",
    )

    p_solved = cv2.imread(str(OUT / "persp-solved.ppm"))
    p_mid = cv2.imread(str(OUT / "persp-midturn.ppm"))
    p_mix = cv2.imread(str(OUT / "persp-mixup.ppm"))
    cv2.imwrite(str(OUT / "multi-angle.png"), np.hstack([p_solved, p_mid, p_mix]))
    print(f"Saved {OUT / 'multi-angle.png'}")

    v2_s = cv2.imread(str(OUT / "persp-v2-solved.ppm"))
    v2_w = cv2.imread(str(OUT / "persp-v2-wing.ppm"))
    v3_s = cv2.imread(str(OUT / "persp-v3-solved.ppm"))
    v3_w = cv2.imread(str(OUT / "persp-v3-wing.ppm"))
    top = np.hstack([v2_s, v2_w])
    bot = np.hstack([v3_s, v3_w])
    cv2.imwrite(str(OUT / "multi-angle-v23.png"), np.vstack([top, bot]))
    print(f"Saved {OUT / 'multi-angle-v23.png'}")


if __name__ == "__main__":
    main()
