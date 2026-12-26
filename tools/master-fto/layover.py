"""Lays the app's final Master FTO meshes (export.gen.ts) over real photos (the final geometry gate).

For each photo, the camera is fitted to the solid's outer outline (no internal cuts or stickers),
the final 3D meshes from fit-out/master-fto/mesh.json (rounded bodies and stickers) are rendered
through that camera, and masks are compared on the flattened canonical face:
  - tc_01 (black stickered): rendered sticker meshes vs photo stickers (per-family Dice, IoU, components)
  - scs_00, scs_01, tc_00 (stickerless): rendered flat body faces vs photo plastic pieces (1 - grooves)

    npx vitest run -c tools/master-fto/vitest.config.ts export
    python tools/master-fto/layover.py [--scale 1.0]
"""

import json
import sys

import cv2
import numpy as np

from register import (
    FACE_2D,
    FACE_NAMES,
    NORMALS,
    OUT,
    PHOTOS,
    SIZE,
    face_homography,
    fit_camera,
    flatten,
    photo_corners,
    project,
)

FAMILIES = ["corner", "edge", "tipCentre", "wingCentre", "midCentre"]
COLOURS = {
    0: (21, 19, 19),
    1: (60, 200, 255),
    2: (90, 200, 90),
    3: (230, 120, 60),
    4: (210, 90, 210),
    5: (80, 140, 250),
}

STICKERED_FACES = [
    ("tc_01", "U"),
    ("tc_01", "R"),
]

STICKERLESS_FACES = [
    ("scs_00", "R"),
    ("scs_00", "F"),
    ("tc_00", "R"),
    ("tc_00", "F"),
    ("scs_01", "R"),
    ("scs_01", "F"),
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


def render_stickers(meshes, cam, centre, shape):
    """Render sticker family index (1..5) per pixel, 0 for plastic body, 255 for background."""
    out = np.full(shape[:2], 255, np.uint8)
    rot, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -rot.T @ cam[3:6]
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


def render_body_flats(meshes, cam, centre, shape, face_idx):
    """Render the flat face triangles of the 3D bodies on face_idx (1..5 by kind, 0 bevels/gaps)."""
    out = np.full(shape[:2], 255, np.uint8)
    n_f = NORMALS[face_idx]
    rot, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -rot.T @ cam[3:6]
    flats = []
    for m in meshes:
        if m["sticker"]:
            continue
        tri = m["triangles"]
        normal = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        front = np.einsum("ij,ij->i", normal, eye - tri[:, 0]) > 0
        if not front.any():
            continue
        tri_f = tri[front]
        px = project(cam, tri_f.reshape(-1, 3), centre).reshape(-1, 3, 2)
        for t in np.int32(np.round(px * 16)):
            cv2.fillConvexPoly(out, t, 0, cv2.LINE_8, 4)
        on_face = np.all(np.abs(tri_f @ n_f - 1.0) < 2e-4, axis=1)
        if on_face.any() and m["kind"] in FAMILIES:
            flats.append((1 + FAMILIES.index(m["kind"]), tri_f[on_face]))
    for val, tri_flat in flats:
        px_flat = project(cam, tri_flat.reshape(-1, 3), centre).reshape(-1, 3, 2)
        for t in np.int32(np.round(px_flat * 16)):
            cv2.fillConvexPoly(out, t, val, cv2.LINE_8, 4)
    return out


def sticker_mask(flat, dark_thresh=155):
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
    return (gray > dark_thresh) | ((hsv[..., 1] > 70) & (hsv[..., 2] > 55))


def plastic_piece_mask(flat, roi):
    """For stickerless faces: foreground plastic minus dark cut grooves."""
    gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
    bh = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    grooves = (bh > 12) & roi
    # Also exclude pure white background bleeding near outer edges
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
    is_fg = ((gray < 245) | (hsv[..., 1] > 18)) & roi
    return is_fg & (~grooves)


def align_to(mask, model, roi):
    S_DS = 250
    sc = S_DS / SIZE
    m_ds = cv2.resize(mask.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST)
    mod_ds = cv2.resize((model & roi).astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    roi_ds = cv2.resize(roi.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    cy_ds = FACE_2D[:, 1].mean() * sc
    best = (0.0, (0, 0, 1.0))
    for scale in np.linspace(0.98, 1.02, 9):
        for dx in range(-20, 21, 4):
            for dy in range(-20, 21, 4):
                A = np.float32([[scale, 0, dx * sc + (S_DS / 2) * (1 - scale)], [0, scale, dy * sc + cy_ds * (1 - scale)]])
                m = cv2.warpAffine(m_ds, A, (S_DS, S_DS), flags=cv2.INTER_NEAREST) > 0
                a = m & roi_ds
                s = 2 * (a & mod_ds).sum() / (a.sum() + mod_ds.sum() + 1e-9)
                if s > best[0]:
                    best = (s, (dx, dy, scale))
    dx, dy, scale = best[1]
    A = np.float32([[scale, 0, dx + 500 * (1 - scale)], [0, scale, dy + FACE_2D[:, 1].mean() * (1 - scale)]])
    return cv2.warpAffine(mask.astype(np.uint8), A, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0, (dx, dy, scale)


def components(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats(
        cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    )
    return int((stats[1:, cv2.CC_STAT_AREA] > 600).sum())


def dice(a, b):
    denom = a.sum() + b.sum()
    return float(2 * np.logical_and(a, b).sum() / denom) if denom else 0.0


def score_pair(name, face_name, mode, meshes, roi, resize):
    entry = PHOTOS[name]
    img, corners = photo_corners(name)
    cam, centre, rms = fit_camera(entry, corners, img.shape)
    f = FACE_NAMES.index(face_name)
    drawn = render_stickers(meshes, cam, centre, img.shape) if mode == "stickered" else render_body_flats(meshes, cam, centre, img.shape, f)
    hom = face_homography(cam, centre, f)
    flat = flatten(img, hom)
    fam = flatten(drawn, hom, nearest=True)
    model = (fam >= 1) & (fam <= len(FAMILIES)) & roi
    raw = (sticker_mask(flat) if mode == "stickered" else plastic_piece_mask(flat, roi)) & roi
    photo, move = align_to(raw, model, roi)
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
    if resize == 1.0:
        sheet(key, img, drawn, corners)
        m = np.float32([[move[2], 0, move[0] + 500 * (1 - move[2])], [0, move[2], move[1] + FACE_2D[:, 1].mean() * (1 - move[2])]])
        shown = cv2.warpAffine(flat, m, (SIZE, SIZE))
        cnts, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(shown, cnts, -1, (255, 0, 255), 2)
        cv2.imwrite(str(OUT / f"face_{key}.png"), shown)

    print(
        f"{key:12s} [{mode[:6]:6s}] rms={rms:4.1f}  Dice={d_out:.3f}->{d_al:.3f}  IoU={iou:.3f}  "
        f"n={n_photo:2d}/{n_model:2d}  "
        + " ".join(f"{k[:3]}={fam_scores[k]}" for k in FAMILIES)
    )
    return key, {
        "mode": mode,
        "corner_rms_px": round(rms, 1),
        "dice_outline": round(d_out, 3),
        "dice": round(d_al, 3),
        "iou": round(iou, 3),
        "move": [int(move[0]), int(move[1]), round(float(move[2]), 3)],
        "components_photo": n_photo,
        "components_model": n_model,
        **fam_scores,
    }


def sheet(name, img, drawn, corners):
    render_rgb = np.full_like(img, 242)
    for value, colour in COLOURS.items():
        render_rgb[drawn == value] = colour
    blend = cv2.addWeighted(img, 0.5, render_rgb, 0.5, 0)
    outlined = img.copy()
    thick = max(1, int(np.ptp(corners[:, 0]) / 450))
    cnts, _ = cv2.findContours(((drawn >= 1) & (drawn <= len(FAMILIES))).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outlined, cnts, -1, (255, 0, 255), thick)
    lo = np.maximum(0, corners.min(axis=0) - 0.06 * np.ptp(corners, axis=0)).astype(int)
    hi = np.minimum([img.shape[1], img.shape[0]], corners.max(axis=0) + 0.06 * np.ptp(corners, axis=0)).astype(int)
    panels = [p[lo[1] : hi[1], lo[0] : hi[0]] for p in (img, render_rgb, blend, outlined)]
    scale = 600 / max(1, panels[0].shape[0])
    cv2.imwrite(str(OUT / f"layover_{name}.png"), np.hstack([cv2.resize(p, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) for p in panels]))


def main():
    resize = float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 1.0
    meshes = load(resize)
    roi = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillConvexPoly(roi, np.int32(FACE_2D), 1)
    roi = roi > 0

    table = {}
    all_dice = []
    for name, face_name in STICKERED_FACES:
        k, row = score_pair(name, face_name, "stickered", meshes, roi, resize)
        table[k] = row
        all_dice.append(row["dice"])

    if resize == 1.0:
        for name, face_name in STICKERLESS_FACES:
            k, row = score_pair(name, face_name, "stickerless", meshes, roi, resize)
            table[k] = row
            all_dice.append(row["dice"])

    print(f"Overall across {len(all_dice)} faces: mean Dice {np.mean(all_dice):.3f}, worst {min(all_dice):.3f}")
    if resize == 1.0:
        (OUT / "layover.json").write_text(json.dumps(table, indent=2))


if __name__ == "__main__":
    main()
