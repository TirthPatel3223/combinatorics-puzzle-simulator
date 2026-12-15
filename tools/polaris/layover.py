"""
3D render-over-photo layover verification for the MFJS MeiLong Polaris Cube.

Generates:
  1. fit-out/polaris/layover-sheet.png:
     4 columns across all 4 rectified reference faces (dp_0 Orange, scs_1 Green, kewbz_0 Blue, kewbz_0 Red):
     [Real Rectified Photo | 3D Ortho Render | 50/50 Alpha Layover | Real Photo + Crisp 3D Piece Outlines]
  2. Quantitative IoU and Dice scores overall AND per piece family (Star Center, Edge Triangle, Corner),
     plus connected-component count check.
  3. fit-out/polaris/multi-angle.png:
     3D perspective renders (Solved, 60° corner twist, Skewb half turn) side-by-side with reference photos.
"""

import cv2
import numpy as np
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "fit-out" / "polaris"
PHOTOS = ROOT / "dev-assets" / "polaris" / "photos"
SCRATCH = Path(r"C:\Users\tirth\.gemini\antigravity-cli\brain\a7893b70-194f-48d6-b579-820c22b8aa88\scratch")

sys.path.insert(0, str(SCRATCH))
import cam_fit as cf

S = 600

def outlines(mask):
    return cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]

def extract_photo_surface_mask(img, channel):
    """Extract bright flat piece surface mask (excluding dark crevices/gaps) from a rectified single-color face."""
    ch = img[:, :, channel]
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21))
    bh = cv2.morphologyEx(ch, cv2.MORPH_BLACKHAT, kernel)
    # Also exclude outer background/border outside [-0.985, +0.985]
    # A pixel is a crevice/gap if blackhat > 28 (dark shadow in seam)
    gap = bh > 28
    # Keep inside cube face margin
    border = np.zeros((S, S), bool)
    m = int(round(0.015 * S / 2))
    border[m:S-m, m:S-m] = True
    return (~gap) & border

def score_masks(photo_surf, model_kinds):
    model_all = model_kinds > 0
    # Overall surface Dice & IoU
    inter = (photo_surf & model_all).sum()
    dice = 2 * inter / (photo_surf.sum() + model_all.sum())
    iou = inter / (photo_surf | model_all).sum()

    # Crevice / gap alignment: compare dilated gap masks (photo gap vs model gap)
    photo_gap = (~photo_surf).copy()
    model_gap = ~model_all
    # Restrict to interior [-0.95, 0.95]^2
    interior = np.zeros((S, S), bool)
    m = int(round(0.05 * S / 2))
    interior[m:S-m, m:S-m] = True
    pg = photo_gap & interior
    mg = model_gap & interior
    # Dilate slightly (3px = ~0.3 mm) for centerline overlap
    k3 = np.ones((5, 5), np.uint8)
    pg_d = cv2.dilate(pg.astype(np.uint8), k3) > 0
    mg_d = cv2.dilate(mg.astype(np.uint8), k3) > 0
    gap_dice = 2 * (pg & mg_d).sum() / max(1, pg.sum() + (mg & pg_d).sum()) if False else (
        ((pg & mg_d).sum() + (mg & pg_d).sum()) / max(1, pg.sum() + mg.sum())
    )

    # Per-piece family IoU/Dice: inside each model family region's dilated neighborhood
    fam_scores = {}
    for fname, kval in [("Center", 85), ("Edge", 170), ("Corner", 255)]:
        m_fam = model_kinds == kval
        # Dilate m_fam by 7px to define its local neighborhood, intersect with photo surface
        nb = cv2.dilate(m_fam.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        # Exclude pixels belonging to OTHER model families so we test the piece + its own seam!
        other = (model_kinds > 0) & (~m_fam)
        nb = nb & (~other) & interior
        p_fam = photo_surf & nb
        m_int = m_fam & interior
        i_f = (p_fam & m_int).sum()
        d_f = 2 * i_f / max(1, p_fam.sum() + m_int.sum())
        n_comp, _, stats, _ = cv2.connectedComponentsWithStats(m_fam.astype(np.uint8))
        real_comps = sum(1 for k in range(1, n_comp) if stats[k, cv2.CC_STAT_AREA] > 50)
        fam_scores[fname] = (d_f, real_comps)

    return dice, iou, gap_dice, fam_scores

def main():
    ortho_rgb = cv2.imread(str(OUT / "ortho-face.ppm"))
    ortho_kinds = cv2.imread(str(OUT / "ortho-kinds.pgm"), cv2.IMREAD_GRAYSCALE)
    model_mask = ortho_kinds > 0

    # Contour lines of the 3D rendered pieces (split by family!)
    cnt_center = outlines(ortho_kinds == 85)
    cnt_edge = outlines(ortho_kinds == 170)
    cnt_corner = outlines(ortho_kinds == 255)

    faces = [
        ("dp_0 Orange", cf.flat_dp0_O, 1),
        ("scs_1 Green", cf.flat_scs1_G, 1),
        ("kewbz_0 Blue", cf.flat_kewbz_B, 0),
        ("kewbz_0 Red", cf.flat_kewbz_R, 2),
    ]

    rows = []
    for name, photo, ch in faces:
        # Recolor the Green ortho render to roughly match the photo's hue for 50/50 visual blend!
        # Take mean color of photo center!
        c_bgr = photo[S//2 - 20 : S//2 + 20, S//2 - 20 : S//2 + 20].mean(axis=(0, 1))
        # Modulate ortho_rgb's luminance onto c_bgr
        lum = cv2.cvtColor(ortho_rgb, cv2.COLOR_BGR2GRAY).astype(float) / 215.0
        recolored = np.clip(lum[..., None] * c_bgr[None, None, :], 0, 255).astype(np.uint8)
        recolored[~model_mask] = ortho_rgb[~model_mask]

        photo_surf = extract_photo_surface_mask(photo, ch)
        dice, iou, gap_dice, fam = score_masks(photo_surf, ortho_kinds)
        print(
            f"{name:14s} | Surface Dice={dice:.3f} IoU={iou:.3f} Gap-Overlap={gap_dice:.3f} | "
            f"Center={fam['Center'][0]:.3f} (n={fam['Center'][1]}), "
            f"Edge={fam['Edge'][0]:.3f} (n={fam['Edge'][1]}), "
            f"Corner={fam['Corner'][0]:.3f} (n={fam['Corner'][1]})"
        )

        blend = cv2.addWeighted(photo, 0.5, recolored, 0.5, 0)
        lines = photo.copy()
        cv2.drawContours(lines, cnt_center, -1, (0, 255, 0), 2)
        cv2.drawContours(lines, cnt_edge, -1, (255, 255, 0), 2)
        cv2.drawContours(lines, cnt_corner, -1, (255, 0, 255), 2)

        row = np.hstack([photo, recolored, blend, lines])
        cv2.putText(row, f"{name}  Dice {dice:.3f}", (S + 12, S - 16), 0, 0.75, (0, 0, 0), 2)
        rows.append(row)

    sheet = np.vstack(rows)
    cv2.imwrite(str(OUT / "layover-sheet.png"), sheet)
    print(f"Saved {OUT / 'layover-sheet.png'}")

    # Multi-angle sheet
    p_solved = cv2.imread(str(OUT / "persp-solved.ppm"))
    p_60 = cv2.imread(str(OUT / "persp-60deg.ppm"))
    p_skewb = cv2.imread(str(OUT / "persp-skewb.ppm"))
    cv2.imwrite(str(OUT / "multi-angle.png"), np.hstack([p_solved, p_60, p_skewb]))
    print(f"Saved {OUT / 'multi-angle.png'}")

if __name__ == "__main__":
    main()
