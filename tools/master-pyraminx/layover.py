"""Lays the app's final meshes over the photos (the last check of the model).

For every photo the camera is fitted to the *model's own* silhouette (rounded edges and vertices
included), found the same way as the photo's: outer outline only, never the cuts or stickers. The
meshes are then rendered through that camera. Sticker masks are compared on each flattened face, where
photo and render share one frame, both as registered and after the small shift and scale that
register.py allows.

    npx vitest run -c tools/master-pyraminx/vitest.config.ts export
    python tools/master-pyraminx/layover.py [--scale 1.0]

Writes fit-out/master-pyraminx/layover_<photo>.png (photo | render | 50/50 blend | photo + render
outlines), faces_<photo>.png (flattened photo with the model's sticker outlines) and layover.json.
--scale resizes every sticker about its centre, to show what a wrong model scores.
"""

import json
import sys

import cv2
import numpy as np

from register import FACE_2D, FACE_NAMES, OUT, PHOTOS, SIZE, align_to, face_homography, fit_camera, flatten, photo_corners, project, sticker_mask, visible_faces

FAMILIES = ["tip", "axial", "midge", "wing", "centre"]
COLOURS = {0: (21, 19, 19), 1: (60, 200, 255), 2: (200, 120, 40), 3: (90, 200, 90), 4: (80, 80, 230), 5: (200, 90, 200)}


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
    """Sticker family index (1..5) per pixel, 0 for plastic, 255 for background."""
    out = np.full(shape[:2], 255, np.uint8)
    rot, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -rot.T @ cam[3:6]
    for m in sorted(meshes, key=lambda m: m["sticker"]):  # stickers over their plastic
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
    n, _, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))
    return int((stats[1:, cv2.CC_STAT_AREA] > 1000).sum())


def dice(a, b):
    return float(2 * np.logical_and(a, b).sum() / (a.sum() + b.sum()))


def main():
    resize = float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 1.0
    meshes = load(resize)
    body = np.unique(np.vstack([m["triangles"].reshape(-1, 3) for m in meshes if not m["sticker"]]).round(6), axis=0)
    roi = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillConvexPoly(roi, np.int32(FACE_2D), 1)
    roi = roi > 0
    table = {}
    for name, entry in PHOTOS.items():
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(entry, corners, img.shape, body)
        drawn = render(meshes, cam, centre, img.shape)
        row = {"corner_px": round(rms, 1), "faces": {}}
        flats = []
        for f in visible_faces(cam):
            face = FACE_NAMES[f]
            hom = face_homography(cam, centre, f)
            flat = flatten(img, hom)
            fam = flatten(drawn, hom, nearest=True)
            model = (fam >= 1) & (fam <= len(FAMILIES)) & roi
            raw = sticker_mask(flat) & roi
            photo, move = align_to(sticker_mask(flat), model, roi)
            photo &= roi
            inter = np.logical_and(photo, model).sum()
            entry_ = {
                "dice_outline": round(dice(raw, model), 3),
                "dice": round(dice(photo, model), 3),
                "iou": round(float(inter / np.logical_or(photo, model).sum()), 3),
                "move": [int(move[0]), int(move[1]), round(float(move[2]), 3)],
                "stickers_photo": components(photo),
                "stickers_model": components(model),
            }
            # per family: the photo pixels nearest to that family's model stickers
            near = cv2.distanceTransformWithLabels((~model).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
            label_family = np.zeros(near.max() + 1, np.uint8)
            label_family[near[model]] = fam[model]
            owner = label_family[near]
            for i, kind in enumerate(FAMILIES, 1):
                a, b = model & (fam == i), photo & (owner == i)
                entry_[kind] = round(dice(a, b), 3) if a.sum() else None
            row["faces"][face] = entry_
            # flattened photo (moved as scored) with the model's sticker outlines
            m = np.float32([[move[2], 0, move[0] + 500 * (1 - move[2])], [0, move[2], move[1] + FACE_2D[:, 1].mean() * (1 - move[2])]])
            shown = cv2.warpAffine(flat, m, (SIZE, SIZE))
            cnts, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(shown, cnts, -1, (255, 0, 255), 2)
            flats.append(shown)
        table[name] = row
        if resize == 1.0:
            sheet(name, img, drawn, corners)
            cv2.imwrite(str(OUT / f"faces_{name}.png"), cv2.resize(np.hstack(flats), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
        print(f"{name:16s} corners {rms:4.1f} px ", "  ".join(f"{f}: {e['dice_outline']}->{e['dice']} n={e['stickers_photo']}/{e['stickers_model']} " + " ".join(f"{k[:2]}={e[k]}" for k in FAMILIES) for f, e in row["faces"].items()))
    for key in ("dice_outline", "dice"):
        every = [e[key] for n, r in table.items() if n != "hydradix_corner" for e in r["faces"].values()]
        print(f"{key:12s} over {len(every)} faces (corner view left out): mean {np.mean(every):.3f}, worst {min(every):.3f}")
    if resize == 1.0:
        (OUT / "layover.json").write_text(json.dumps(table, indent=1))


def sheet(name, img, drawn, corners):
    render_rgb = np.full_like(img, 232)
    for value, colour in COLOURS.items():
        render_rgb[drawn == value] = colour
    blend = cv2.addWeighted(img, 0.5, render_rgb, 0.5, 0)
    outlined = img.copy()
    thick = max(1, int(np.ptp(corners[:, 0]) / 500))
    cnts, _ = cv2.findContours(((drawn >= 1) & (drawn <= 5)).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outlined, cnts, -1, (255, 0, 255), thick)
    lo = np.maximum(0, corners.min(axis=0) - 0.06 * np.ptp(corners, axis=0)).astype(int)
    hi = (corners.max(axis=0) + 0.06 * np.ptp(corners, axis=0)).astype(int)
    panels = [p[lo[1] : hi[1], lo[0] : hi[0]] for p in (img, render_rgb, blend, outlined)]
    scale = 600 / panels[0].shape[0]
    cv2.imwrite(str(OUT / f"layover_{name}.png"), np.hstack([cv2.resize(p, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) for p in panels]))


if __name__ == "__main__":
    main()
