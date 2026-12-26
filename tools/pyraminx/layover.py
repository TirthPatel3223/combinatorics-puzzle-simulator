"""Lays the app's final meshes over the photos (the last check of the model).

For every photo the camera is fitted to the *model's own* silhouette (rounded edges and vertices
included), found the same way as the photo's: outer outline only, never the cuts or stickers. The
meshes are then rendered through that camera. Sticker masks are compared on each flattened face, where
photo and render share one frame.

    python tools/pyraminx/rectify.py
    npx vitest run -c tools/pyraminx/vitest.config.ts export
    python tools/pyraminx/layover.py [--scale 1.0]

Writes fit-out/pyraminx/layover_<photo>.png (photo | render | 50/50 blend | photo + render outlines)
and layover.json. --scale shrinks every sticker about its centre, to show what a wrong model scores.
"""

import json
import sys

import cv2
import numpy as np
from scipy.optimize import least_squares

from rectify import NAMES, OUT, SIZE, VERTS, corners, face_homography, fit_camera, photo_path, project, puzzle_mask

FAMILIES = ["tip", "axial", "edge"]
S6, S2 = np.sqrt(6), np.sqrt(2)
# the model's corners (geometry.ts): U, L, R, B
MODEL = np.array([[0, 3, 0], [-S6, -1, S2], [S6, -1, S2], [0, -1, -2 * S2]])


def similarity():
    """Rotation and scale taking the model onto the camera fit's tetrahedron (U on top, L left)."""
    target = np.array([VERTS["top"], VERTS["left"], VERTS["right"], VERTS["bottom"]])
    for order in ([0, 1, 2, 3], [0, 1, 3, 2]):  # one of these is a proper rotation
        src, dst = MODEL[order], target - target.mean(axis=0)
        scale = np.linalg.norm(dst) / np.linalg.norm(src)
        u, _, vt = np.linalg.svd((src * scale).T @ dst)
        R = vt.T @ u.T
        if np.linalg.det(R) > 0 and np.linalg.norm(src * scale @ R.T - dst) < 1e-9:
            return scale * R, target.mean(axis=0)
    raise ValueError("no rotation")


def load(shrink=1.0):
    meshes = json.loads((OUT / "mesh.json").read_text())
    M, centre = similarity()
    for m in meshes:
        tri = np.array(m["triangles"]).reshape(-1, 3, 3)
        if m["sticker"] and shrink != 1.0:
            mid = tri.reshape(-1, 3).mean(axis=0)
            tri = mid + (tri - mid) * shrink
        m["triangles"] = tri @ M.T + centre
    return meshes


def render(meshes, cam, centre, shape):
    """Sticker family index (1..3) per pixel, 0 for plastic, 255 for background."""
    out = np.full(shape[:2], 255, np.uint8)
    R, _ = cv2.Rodrigues(np.array(cam[:3]))
    eye = -R.T @ cam[3:6]
    order = sorted(meshes, key=lambda m: m["sticker"])  # stickers over their plastic
    for m in order:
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


def model_camera(meshes, photo_corners, shape):
    """The camera under which the model's own outline has the photo's four corners."""
    cam, centre, _ = fit_camera(photo_corners, shape)
    points = np.vstack([m["triangles"].reshape(-1, 3) for m in meshes if not m["sticker"]])

    def outline(p):
        hull = cv2.convexHull(np.float32(project(p, points, centre)))[:, 0, :].astype(float)
        dense = np.vstack([a + (b - a) * np.linspace(0, 1, max(2, int(np.linalg.norm(b - a))), endpoint=False)[:, None] for a, b in zip(hull, np.roll(hull, -1, axis=0))])
        return corners(dense)

    r = least_squares(lambda p: (outline(p) - photo_corners).ravel(), cam, x_scale=[1, 1, 1, 1, 1, 5, cam[6]], diff_step=1e-4)
    return r.x, centre, float(np.sqrt(2 * r.cost / 4))


def sticker_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return (hsv[..., 1] > 110) & (hsv[..., 2] > 80)


def components(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
    return int((stats[1:, cv2.CC_STAT_AREA] > 2000).sum())


def main():
    shrink = float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 1.0
    meshes = load(shrink)
    roi = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillConvexPoly(roi, np.int32([[SIZE / 2, 84], [20, 915], [980, 915]]), 1)
    roi = roi > 0
    table = {}
    for name in NAMES:
        img = cv2.imread(str(photo_path(name)))
        found = corners(puzzle_mask(img))
        cam, centre, rms = model_camera(meshes, found, img.shape)
        drawn = render(meshes, cam, centre, img.shape)
        row = {"corner_px": round(rms, 1), "faces": {}}
        for face in "LR":
            H = face_homography(cam, centre, face)
            warp = lambda a, flag: cv2.warpPerspective(a, H, (SIZE, SIZE), flags=flag | cv2.WARP_INVERSE_MAP)
            photo = sticker_mask(warp(img, cv2.INTER_LINEAR)) & roi
            fam = warp(drawn, cv2.INTER_NEAREST)
            model = (fam >= 1) & (fam <= 3) & roi
            inter = np.logical_and(photo, model).sum()
            entry = {
                "dice": round(2 * inter / (photo.sum() + model.sum()), 3),
                "iou": round(inter / np.logical_or(photo, model).sum(), 3),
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
                entry[kind] = round(2 * (a & b).sum() / (a.sum() + b.sum()), 3)
            row["faces"][face] = entry
        table[name] = row
        if shrink == 1.0:
            sheet(name, img, drawn)
        print(f"{name:18s} corners {rms:4.1f} px ", "  ".join(f"{f}: " + " ".join(f"{k}={v}" for k, v in e.items()) for f, e in row["faces"].items()))
    every = [e["dice"] for r in table.values() for e in r["faces"].values()]
    print(f"Dice over {len(every)} faces: mean {np.mean(every):.3f}, worst {min(every):.3f}")
    if shrink == 1.0:
        (OUT / "layover.json").write_text(json.dumps(table, indent=1))


def sheet(name, img, drawn):
    colours = {0: (21, 19, 19), 1: (60, 200, 255), 2: (200, 120, 40), 3: (90, 200, 90)}
    render_rgb = np.full_like(img, 232)
    for value, colour in colours.items():
        render_rgb[drawn == value] = colour
    blend = cv2.addWeighted(img, 0.5, render_rgb, 0.5, 0)
    outlined = img.copy()
    cnts, _ = cv2.findContours(((drawn >= 1) & (drawn <= 3)).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outlined, cnts, -1, (255, 0, 255), 3)
    cnts, _ = cv2.findContours((drawn != 255).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outlined, cnts, -1, (255, 200, 0), 3)
    panels = [cv2.resize(p, None, fx=0.3, fy=0.3, interpolation=cv2.INTER_AREA) for p in (img, render_rgb, blend, outlined)]
    cv2.imwrite(str(OUT / f"layover_{name}.png"), np.hstack(panels))


if __name__ == "__main__":
    main()
