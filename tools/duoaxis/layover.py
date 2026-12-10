"""Lay head-on renders of the app's meshes over the rectified photos of each face.

Needs fit-out/duoaxis/corners.json (refine.py, which registers photos on the plain 3x3 cuts only,
so the split cuts are an independent check) and mesh.json (export_mesh.gen.ts).

Writes fit-out/duoaxis/layover.png (one row per face: photo | render | blend | photo + sticker
outlines) and prints, for every registered view:
  dice    overlap of the sticker area, render against photo
  stickers  connected sticker regions, photo / render
  groove  F1 of the black gap lines within 6 px (1 % of a face); the control column is the same
          score with the render mirrored, i.e. what a wrong cut pattern would get

Run from the repo root: python -I tools/duoaxis/layover.py
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import PALE_GROOVES, VIEWS  # noqa: E402
from model import FACES  # noqa: E402
from rectify import PHOTOS, rectify  # noqa: E402
from refine import dark_map  # noqa: E402

OUT = "fit-out/duoaxis"
SIZE = 600
TOL = 6


def render(mesh, face):
    """Orthographic z-buffer render of every triangle, looking straight at `face`."""
    n, right, up = FACES[face]
    img = np.full((SIZE, SIZE, 3), 24, np.uint8)
    depth = np.full((SIZE, SIZE), -np.inf)
    sticker = np.zeros((SIZE, SIZE), np.uint8)

    def draw(tri, bgr, is_sticker):
        p = np.asarray(tri, float)
        x = (p @ right + 1) / 2 * SIZE
        y = (1 - p @ up) / 2 * SIZE
        z = p @ n
        area = (x[1] - x[0]) * (y[2] - y[0]) - (y[1] - y[0]) * (x[2] - x[0])
        if abs(area) < 1e-9:
            return
        x0, x1 = max(int(x.min()), 0), min(int(np.ceil(x.max())), SIZE - 1)
        y0, y1 = max(int(y.min()), 0), min(int(np.ceil(y.max())), SIZE - 1)
        if x1 < x0 or y1 < y0:
            return
        gx = np.arange(x0, x1 + 1)[None, :] + 0.5
        gy = np.arange(y0, y1 + 1)[:, None] + 0.5
        w0 = ((x[1] - gx) * (y[2] - gy) - (y[1] - gy) * (x[2] - gx)) / area
        w1 = ((x[2] - gx) * (y[0] - gy) - (y[2] - gy) * (x[0] - gx)) / area
        w2 = 1 - w0 - w1
        zz = w0 * z[0] + w1 * z[1] + w2 * z[2]
        view = depth[y0 : y1 + 1, x0 : x1 + 1]
        hit = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6) & (zz > view)
        view[hit] = zz[hit]
        img[y0 : y1 + 1, x0 : x1 + 1][hit] = bgr
        sticker[y0 : y1 + 1, x0 : x1 + 1][hit] = 255 if is_sticker else 0

    for piece in mesh["pieces"]:
        for tri in piece["body"]:
            draw(tri, (30, 27, 26), False)
        for st in piece["stickers"]:
            c = st["color"]
            for tri in st["tris"]:
                draw(tri, (c & 255, (c >> 8) & 255, (c >> 16) & 255), True)
    return img, sticker


def sticker_outlines(mesh, face):
    n, right, up = FACES[face]
    out = []
    for piece in mesh["pieces"]:
        for st in piece["stickers"]:
            if st["face"] == face:
                p = np.asarray(st["outline"], float)
                xy = np.stack([(p @ right + 1) / 2 * SIZE, (1 - p @ up) / 2 * SIZE], 1)
                out.append(np.round(xy).astype(np.int32))
    return out


def regions(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats(cv2.erode(mask, np.ones((3, 3), np.uint8)), connectivity=4)
    return int((stats[1:, cv2.CC_STAT_AREA] > 250).sum())


def groove_f1(photo_groove, render_sticker):
    """Match the rendered gap lines against the photo's dark lines, ignoring the face's rim."""
    inner = np.zeros((SIZE, SIZE), bool)
    inner[24:-24, 24:-24] = True
    a = photo_groove & inner
    b = (render_sticker == 0) & inner
    near = np.ones((2 * TOL + 1, 2 * TOL + 1), np.uint8)
    precision = (a & (cv2.dilate(b.astype(np.uint8), near) > 0)).sum() / max(a.sum(), 1)
    recall = (b & (cv2.dilate(a.astype(np.uint8), near) > 0)).sum() / max(b.sum(), 1)
    return 2 * precision * recall / max(precision + recall, 1e-9)


def main():
    mesh = json.load(open(os.path.join(OUT, "mesh.json")))
    quads = json.load(open(os.path.join(OUT, "corners.json")))
    renders = {f: render(mesh, f) for f in "UDFBRL"}
    best = {}
    print("view  dice   stickers  groove  control")
    for face, tag, name, _ in VIEWS:
        key = face + tag
        if key not in quads:
            continue
        pale = key in PALE_GROOVES
        photo = rectify(cv2.imread(os.path.join(PHOTOS, name)), quads[key], SIZE)
        groove = dark_map(photo, pale) > 0.5
        photo_sticker = (~groove).astype(np.uint8) * 255
        img, sticker = renders[face]
        a, b = photo_sticker > 0, sticker > 0
        dice = 2 * (a & b).sum() / (a.sum() + b.sum())
        f1 = groove_f1(groove, sticker)
        control = groove_f1(groove, sticker[:, ::-1])
        print("%-4s  %.3f  %3d / %-3d  %.3f   %.3f" % (key, dice, regions(photo_sticker), regions(sticker), f1, control))
        # The sheet shows the best black-bodied view of each face (the milky body has pale gaps).
        if not pale and (face not in best or f1 > best[face][0]):
            best[face] = (f1, dice, tag, photo, img, face)

    rows = []
    for face in "UDFBRL":
        f1, dice, tag, photo, img, _ = best[face]
        blend = cv2.addWeighted(photo, 0.5, img, 0.5, 0)
        outlined = photo.copy()
        cv2.polylines(outlined, sticker_outlines(mesh, face), True, (255, 0, 255), 1, cv2.LINE_AA)
        row = np.hstack([photo, img, blend, outlined])
        band = np.full((40, row.shape[1], 3), 32, np.uint8)
        cv2.putText(
            band,
            "%s face (photo %s)   sticker dice %.3f   gap-line F1 %.3f      "
            "photo | render of app meshes | 50/50 | photo + sticker outlines" % (face, tag, dice, f1),
            (10, 27), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (235, 235, 235), 1, cv2.LINE_AA,
        )
        rows.append(np.vstack([band, row]))
    cv2.imwrite(os.path.join(OUT, "layover.png"), np.vstack(rows))


if __name__ == "__main__":
    main()
