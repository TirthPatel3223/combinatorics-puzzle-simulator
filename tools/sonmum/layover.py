"""Face-on layover of the Son-Mum V2 model's U-face stickers over rectified real photos (Dice per piece family).

Run from the repo root:  python tools/sonmum/layover.py
Reads  dev-assets/son-mum/meshes/solved.json (npx vitest run --config tools/sonmum/vitest.config.ts tools/sonmum/export_mesh.gen.ts)
and    dev-assets/son-mum/photos/*.jpg (gitignored).  Writes dev-assets/son-mum/layover/*.png and prints the scores.
"""
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path("C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/son-mum")
OUT = ROOT / "layover"
OUT.mkdir(exist_ok=True)
N = 900
SC = N / 2 * 0.97
D_IN = 1 / (1 + 2 * 2 ** 0.5)
D_OUT = (1 + 2 ** 0.5) / (1 + 2 * 2 ** 0.5)
A = (1 + D_OUT) / 2  # centre of a corner sticker


def tp(u, v):
    return N / 2 + u * SC, N / 2 - v * SC


def model_masks(pose):
    """Per-kind masks of the U-face stickers seen from above (u = x, v = -z)."""
    kinds = {}
    for p in pose["pieces"]:
        for s in p["stickers"]:
            if s["face"] != "U":
                continue
            m = kinds.setdefault(p["kind"], np.zeros((N, N), np.uint8))
            for t in s["tris"]:
                pts = np.array([tp(t[0], -t[2]), tp(t[3], -t[5]), tp(t[6], -t[8])], np.float32)
                cv2.fillConvexPoly(m, np.round(pts * 16).astype(np.int32), 255, lineType=cv2.LINE_AA, shift=4)
    return kinds


def photo_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return ((hsv[..., 2] > 110) | (hsv[..., 1] > 110)).astype(np.uint8) * 255


def refine(img, p, r=45):
    """Centroid of the sticker blob around p (a corner sticker centre picked by eye)."""
    m = photo_mask(img)
    x, y = int(p[0]), int(p[1])
    win = m[max(0, y - r):y + r, max(0, x - r):x + r]
    ys, xs = np.nonzero(win)
    return (xs.mean() + max(0, x - r), ys.mean() + max(0, y - r)) if len(xs) else p


def rectify(path, corners, scale=1.0, refine_pts=True):
    img = cv2.imread(str(path))
    if scale != 1.0:
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    pts = [refine(img, p) if refine_pts else p for p in corners]
    src = np.array(pts, np.float32)
    dst = np.array([tp(-A, A), tp(A, A), tp(A, -A), tp(-A, -A)], np.float32)
    H = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, H, (N, N), flags=cv2.INTER_CUBIC), img


def dice(a, b):
    a = a > 127
    b = b > 127
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def best_align(model_all, photo):
    """Small similarity (scale, shift) of the model that maximises Dice, absorbing crop and homography bias."""
    best = (dice(model_all, photo), 1.0, 0.0, 0.0)
    for s in np.linspace(0.96, 1.04, 9):
        for tx in range(-12, 13, 3):
            for ty in range(-12, 13, 3):
                M = np.array([[s, 0, N / 2 * (1 - s) + tx], [0, s, N / 2 * (1 - s) + ty]], np.float32)
                w = cv2.warpAffine(model_all, M, (N, N))
                d = dice(w, photo)
                if d > best[0]:
                    best = (d, s, tx, ty)
    return best


def symmetries(mask):
    out = []
    for k in range(4):
        r = np.rot90(mask, k)
        out.append(r)
        out.append(r[:, ::-1])
    return out


def run(name, path, corners, scale=1.0, label=""):
    pose = json.loads((ROOT / "meshes/solved.json").read_text())
    kinds = model_masks(pose)
    model_all = np.zeros((N, N), np.uint8)
    for m in kinds.values():
        model_all = np.maximum(model_all, m)
    rect, _ = rectify(path, corners, scale)
    pm = photo_mask(rect)
    # the pattern has D4 symmetry in the model; try the 8 orientations of the model against the photo
    best = None
    for i, mm in enumerate(symmetries(model_all)):
        d, s, tx, ty = best_align(mm, pm)
        if best is None or d > best[0]:
            best = (d, s, tx, ty, i)
    d, s, tx, ty, i = best
    M = np.array([[s, 0, N / 2 * (1 - s) + tx], [0, s, N / 2 * (1 - s) + ty]], np.float32)
    print(f"{name}: overall sticker Dice {d:.3f} (scale {s:.2f}, shift {tx},{ty}, sym {i})")
    warped = {k: cv2.warpAffine(symmetries(km)[i], M, (N, N)) for k, km in kinds.items()}
    for kind, w in warped.items():
        # score the family inside its own neighbourhood, leaving out the cores of the other families' stickers
        others = np.zeros((N, N), np.uint8)
        for k2, w2 in warped.items():
            if k2 != kind:
                others = np.maximum(others, cv2.erode(w2, np.ones((9, 9), np.uint8)))
        region = cv2.dilate(w, np.ones((21, 21), np.uint8))
        region[others > 127] = 0
        print(f"   {kind:14s} Dice {dice(w & region, pm & region):.3f}")
    wall = cv2.warpAffine(symmetries(model_all)[i], M, (N, N))
    over = rect.copy()
    cnts, _ = cv2.findContours((wall > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(over, cnts, -1, (0, 0, 255), 2)
    cv2.imwrite(str(OUT / f"{name}_overlay.png"), np.hstack([rect, over]))
    return d


if __name__ == "__main__":
    # 3518-01 (solved, top face) at 3x: corner sticker centres by eye (left, back, right, front)
    run("3518-01_top", ROOT / "photos/3518-01.jpg", [(136, 251), (499, 42), (914, 192), (564, 492)], 3.0, "")
    run("cubicle-v2_left", ROOT / "photos/cubicle-v2.jpg", [(483, 277), (663, 348), (646, 537), (479, 470)], 1.0, "")
