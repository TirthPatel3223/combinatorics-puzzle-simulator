"""Lays the app's final FTO meshes (export.gen.ts) over real photos (the final geometry gate).

For each photo, the camera is fitted to the solid's outer outline (no internal cuts or stickers),
the final 3D meshes from fit-out/fto/mesh.json (rounded bodies and stickers) are rendered through
that camera, and sticker masks are compared on the flattened canonical face: overall Dice, IoU,
per-family Dice (corner, edge, centre), and connected-component count.

    npx vitest run -c tools/fto/vitest.config.ts export
    python tools/fto/layover.py [--scale 1.0]
"""

import json
import sys

import cv2
import numpy as np

from register import (
    FACE_2D,
    FACE_NAMES,
    FACES,
    MODEL,
    OUT,
    PHOTOS,
    SIZE,
    align_to,
    face_homography,
    fit_camera,
    flatten,
    photo_corners,
    project,
    sticker_mask,
    visible_faces,
)

FAMILIES = ["corner", "edge", "centre"]
COLOURS = {0: (21, 19, 19), 1: (60, 200, 255), 2: (90, 200, 90), 3: (230, 120, 60)}

# Photos with black-bodied tiled/stickered faces used in the layover check.
# qiyi_00 and qiyi_02 were used to fit; qiyi_03 and tc_qiyi_00 are held-out independent photos.
LAYOVER_FACES = [
    ("qiyi_00", "U"),
    ("qiyi_02", "D"),
    ("qiyi_03", "U"),
    ("tc_qiyi_00", "U"),
    ("tc_qiyi_00", "R"),
    ("lanlan_00", "L"),
]


def load(resize=1.0):
    meshes = json.loads((OUT / "mesh.json").read_text())
    for m in meshes:
        tri = np.array(m["triangles"]).reshape(-1, 3, 3)
        if m["sticker"] and resize != 1.0:
            mid = tri.reshape(-1, 3).mean(axis=0)
            tri = mid + (tri - mid) * resize
        m["triangles"] = tri
    return meshes


def render(meshes, cam, centre, shape):
    """Render sticker family index (1..3) per pixel, 0 for plastic body, 255 for background."""
    out = np.full(shape[:2], 255, np.uint8)
    rot, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -rot.T @ cam[3:6]
    # Draw bodies first, then stickers on top
    for m in sorted(meshes, key=lambda m: m["sticker"]):
        tri = m["triangles"]
        normal = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        front = np.einsum("ij,ij->i", normal, eye - tri[:, 0]) > 0
        if not front.any():
            continue
        px = project(cam, tri[front].reshape(-1, 3), centre).reshape(-1, 3, 2)
        value = 1 + FAMILIES.index(m["kind"]) if m["sticker"] else 0
        for t in np.int32(np.round(px * 16)):
            cv2.fillConvexPoly(out, t, value, cv2.LINE_8, 4)
    return out


def components(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats(
        cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    )
    return int((stats[1:, cv2.CC_STAT_AREA] > 1000).sum())


def dice(a, b):
    denom = a.sum() + b.sum()
    return float(2 * np.logical_and(a, b).sum() / denom) if denom else 0.0


def face_homography_refined(cam, centre, face_idx, img, model_mask_full=None):
    """Refine the face homography slightly from the face's own silhouette/outer boundary."""
    return face_homography(cam, centre, face_idx)


def main():
    resize = float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 1.0
    meshes = load(resize)
    roi = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillConvexPoly(roi, np.int32(FACE_2D), 1)
    roi = roi > 0

    table = {}
    all_dice = []
    by_photo = {}
    for name, face_name in LAYOVER_FACES:
        entry = PHOTOS[name]
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape)
        drawn = render(meshes, cam, centre, img.shape)
        f = FACE_NAMES.index(face_name)
        hom = face_homography(cam, centre, f)
        flat = flatten(img, hom)
        fam = flatten(drawn, hom, nearest=True)
        model = (fam >= 1) & (fam <= len(FAMILIES)) & roi
        raw = sticker_mask(flat) & roi
        photo, move = align_to(sticker_mask(flat), model, roi)
        photo &= roi
        inter = np.logical_and(photo, model).sum()
        union = np.logical_or(photo, model).sum()
        d_out = dice(raw, model)
        d_al = dice(photo, model)
        iou = float(inter / union) if union else 0.0

        near = cv2.distanceTransformWithLabels((~model).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
        label_family = np.zeros(near.max() + 1, np.uint8)
        label_family[near[model]] = fam[model]
        owner = label_family[near]
        fam_scores = {}
        for i, kind in enumerate(FAMILIES, 1):
            a, b = model & (fam == i), photo & (owner == i)
            fam_scores[kind] = round(dice(a, b), 3) if a.sum() else None

        n_photo = components(photo)
        n_model = components(model)
        key = f"{name}_{face_name}"
        table[key] = {
            "corner_rms_px": round(rms, 1),
            "dice_outline": round(d_out, 3),
            "dice": round(d_al, 3),
            "iou": round(iou, 3),
            "move": [int(move[0]), int(move[1]), round(float(move[2]), 3)],
            "stickers_photo": n_photo,
            "stickers_model": n_model,
            **fam_scores,
        }
        all_dice.append(d_al)
        by_photo.setdefault(name, []).append(d_al)
        print(
            f"{key:16s} rms={rms:4.1f}  Dice={d_out:.3f}->{d_al:.3f}  IoU={iou:.3f}  "
            f"n={n_photo}/{n_model}  "
            + " ".join(f"{k[:2]}={fam_scores[k]}" for k in FAMILIES)
        )

        if resize == 1.0:
            sheet(key, img, drawn, corners)
            m = np.float32([[move[2], 0, move[0] + 500 * (1 - move[2])], [0, move[2], move[1] + FACE_2D[:, 1].mean() * (1 - move[2])]])
            shown = cv2.warpAffine(flat, m, (SIZE, SIZE))
            cnts, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(shown, cnts, -1, (255, 0, 255), 2)
            cv2.imwrite(str(OUT / f"face_{key}.png"), shown)

    print(f"Overall across {len(all_dice)} faces: mean Dice {np.mean(all_dice):.3f}, worst {min(all_dice):.3f}")
    if resize == 1.0:
        (OUT / "layover.json").write_text(json.dumps(table, indent=2))


def sheet(name, img, drawn, corners):
    render_rgb = np.full_like(img, 242)
    for value, colour in COLOURS.items():
        render_rgb[drawn == value] = colour
    blend = cv2.addWeighted(img, 0.5, render_rgb, 0.5, 0)
    outlined = img.copy()
    thick = max(1, int(np.ptp(corners[:, 0]) / 450))
    cnts, _ = cv2.findContours(((drawn >= 1) & (drawn <= 3)).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outlined, cnts, -1, (255, 0, 255), thick)
    lo = np.maximum(0, corners.min(axis=0) - 0.06 * np.ptp(corners, axis=0)).astype(int)
    hi = np.minimum([img.shape[1], img.shape[0]], corners.max(axis=0) + 0.06 * np.ptp(corners, axis=0)).astype(int)
    panels = [p[lo[1] : hi[1], lo[0] : hi[0]] for p in (img, render_rgb, blend, outlined)]
    scale = 600 / max(1, panels[0].shape[0])
    cv2.imwrite(str(OUT / f"layover_{name}.png"), np.hstack([cv2.resize(p, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) for p in panels]))


if __name__ == "__main__":
    main()
