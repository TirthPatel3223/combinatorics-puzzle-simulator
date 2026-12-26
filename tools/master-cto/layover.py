"""Lays the app's final Master CTO 3D meshes (export.gen.ts) over real ZePuzzles Master CTO photos.

For each photo, the camera is fitted to the octahedron's outer corners only (no cuts or tiles),
the final 3D meshes from fit-out/master-cto/mesh.json are rendered through that camera, and tile
masks are compared on the flattened canonical face inside FACE_2D:
  - colored faces (DFL, UFL, DFR, DBL, UBL): color_only tile mask vs rendered tiles
  - white faces (UFR): brightness + color tile mask vs rendered tiles

    npx vitest run -c tools/master-cto/vitest.config.ts export
    python tools/master-cto/layover.py [--scale 1.0]
"""

import json
import sys

import cv2
import numpy as np

from fit import ROI_FULL, align_to, tile_mask
from register import (
    FACE_2D,
    FACE_NAMES,
    NORMALS,
    OUT,
    PHOTOS,
    face_homography,
    fit_camera,
    flatten,
    photo_corners,
    project,
)

FAMILIES = ["tip", "hub", "wingEdge", "midEdge", "centre"]
COLOURS = {
    0: (25, 25, 25),
    1: (60, 200, 255),
    2: (90, 210, 90),
    3: (230, 120, 60),
    4: (210, 90, 210),
    5: (80, 140, 250),
}

# (photo_name, face_name, color_only)
TEST_FACES = [
    ("tc_01", "DFL", True),
    ("tc_01", "UFL", True),
    ("tc_01", "UFR", False),
    ("tc_02", "DBL", True),
    ("tc_02", "UBL", True),
    ("cubein_03", "DFL", True),
    ("cubein_03", "UFL", True),
    ("cubein_03", "UFR", False),
]


def load(resize=1.0):
    meshes = json.loads((OUT / "mesh.json").read_text())
    for m in meshes:
        tri = np.array(m["triangles"], dtype=float).reshape(-1, 3, 3)
        if m["sticker"] and resize != 1.0:
            mid = tri.reshape(-1, 3).mean(axis=0)
            tri = mid + (tri - mid) * resize
        m["triangles"] = tri
    return meshes


def render_stickers(meshes, cam, centre, shape, face_idx):
    """Render tile family index (1..5) per pixel on face_idx, 0 for black body, 255 background."""
    out = np.full(shape[:2], 255, np.uint8)
    n_f = NORMALS[face_idx]
    rot, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -rot.T @ cam[3:6]

    for m in sorted(meshes, key=lambda item: item["sticker"]):
        if m["kind"] not in FAMILIES:
            continue
        tri = m["triangles"]
        raw_n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        areas = np.linalg.norm(raw_n, axis=1)
        valid = areas > 1e-10
        if not valid.any():
            continue
        unit_n = np.zeros_like(raw_n)
        unit_n[valid] = raw_n[valid] / areas[valid, None]
        front = valid & (np.einsum("ij,ij->i", unit_n, eye - tri[:, 0]) > 0)
        if m["sticker"]:
            front = front & ((unit_n @ n_f) > 0.995)
        if not front.any():
            continue
        px = project(cam, tri[front].reshape(-1, 3), centre).reshape(-1, 3, 2)
        value = 1 + FAMILIES.index(m["kind"]) if m["sticker"] else 0
        for t in np.int32(np.round(px * 16)):
            cv2.fillConvexPoly(out, t, value, cv2.LINE_8, 4)
    return out


def metrics(pred, target, roi):
    p = pred & roi
    t = target & roi
    inter = int((p & t).sum())
    ps, ts = int(p.sum()), int(t.sum())
    union = int((p | t).sum())
    dice = 2 * inter / (ps + ts + 1e-9)
    iou = inter / (union + 1e-9)
    return dice, iou, ps / (ts + 1e-9)


def tile_colour(label_map):
    out = np.full((*label_map.shape, 3), 245, np.uint8)
    for k, bgr in COLOURS.items():
        out[label_map == k] = bgr
    return out


def overlay_edges(img, model_mask):
    out = img.copy()
    edges = cv2.Canny(model_mask.astype(np.uint8) * 255, 50, 150)
    edges = cv2.dilate(edges, np.ones((3, 3), np.uint8))
    out[edges > 0] = (0, 255, 0)
    cv2.polylines(out, [np.int32(np.round(FACE_2D))], True, (255, 220, 0), 2)
    return out


def parse_args():
    scale = 1.0
    if "--scale" in sys.argv:
        scale = float(sys.argv[sys.argv.index("--scale") + 1])
    return scale


def main():
    scale = parse_args()
    meshes = load(resize=scale)

    cams = {}
    for name in {n for n, _, _ in TEST_FACES}:
        img, corners = photo_corners(name)
        cam, centre, rms = fit_camera(PHOTOS[name], corners, img.shape)
        cams[name] = (img, cam, centre, rms)

    panels_top, panels_mid, panels_bot = [], [], []
    raw_dices, aligned_dices = [], []

    print(f"Master CTO 3D mesh layover (scale={scale:.2f}):")
    print(f"{'Photo/Face':18s} {'RMS':>6s} {'RawDice':>9s} {'AlnDice':>9s} {'IoU':>7s} {'AreaR':>7s} {'Comp':>5s}")
    for photo_name, face_name, color_only in TEST_FACES:
        face_idx = FACE_NAMES.index(face_name)
        img, cam, centre, rms = cams[photo_name]
        hom = face_homography(cam, centre, face_idx)
        flat_photo = flatten(img, hom)
        target = tile_mask(flat_photo, color_only=color_only) & ROI_FULL

        stick_cam = render_stickers(meshes, cam, centre, img.shape, face_idx)
        stick_flat = flatten(stick_cam, hom, nearest=True)
        model_mask = (stick_flat >= 1) & (stick_flat <= len(FAMILIES))

        raw_dice, _, ratio = metrics(model_mask, target, ROI_FULL)
        aligned_target, _ = align_to(target, model_mask, ROI_FULL)
        aln_dice, iou, _ = metrics(model_mask, aligned_target, ROI_FULL)
        raw_dices.append(raw_dice)
        aligned_dices.append(aln_dice)

        n_comp, _ = cv2.connectedComponents((model_mask & ROI_FULL).astype(np.uint8))
        tag = f"{photo_name}:{face_name}"
        print(f"{tag:18s} {rms:5.2f}p {raw_dice:9.4f} {aln_dice:9.4f} {iou:7.4f} {ratio:7.3f} {n_comp - 1:5d}")

        if scale == 1.0:
            s = 360
            p1 = cv2.resize(overlay_edges(flat_photo, model_mask), (s, s))
            p2 = cv2.resize(tile_colour(stick_flat), (s, s))
            mask_vis = np.zeros_like(flat_photo)
            mask_vis[target & model_mask] = (60, 210, 60)
            mask_vis[target & (~model_mask)] = (60, 60, 230)
            mask_vis[(~target) & model_mask] = (230, 140, 40)
            p3 = cv2.resize(mask_vis, (s, s))
            for p, txt in [(p1, f"{tag} ({raw_dice:.3f}->{aln_dice:.3f})"), (p2, "3D tiles + body"), (p3, "Agree/Photo-only/Model-only")]:
                cv2.putText(p, txt, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (255, 255, 255), 3, cv2.LINE_AA)
                cv2.putText(p, txt, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.50, (20, 20, 20), 1, cv2.LINE_AA)
            panels_top.append(p1)
            panels_mid.append(p2)
            panels_bot.append(p3)

    print(
        f"Summary (scale={scale:.2f}): raw mean={np.mean(raw_dices):.4f} min={np.min(raw_dices):.4f} | "
        f"aligned mean={np.mean(aligned_dices):.4f} min={np.min(aligned_dices):.4f}"
    )

    if scale == 1.0 and panels_top:
        OUT.mkdir(parents=True, exist_ok=True)
        for idx, start in enumerate(range(0, len(panels_top), 4)):
            sheet = np.vstack([
                np.hstack(panels_top[start : start + 4]),
                np.hstack(panels_mid[start : start + 4]),
                np.hstack(panels_bot[start : start + 4]),
            ])
            cv2.imwrite(str(OUT / f"layover_{idx + 1}.png"), sheet)
        print(f"Saved layover sheets to {OUT}")


if __name__ == "__main__":
    main()
