"""Lays the rendered F face of the MFJS MeiLong Polaris Cube over real photos and scores it.

    npx vitest run -c tools/polaris/vitest.config.ts render
    python tools/polaris/layover.py [folder with the photos]

A photo is first flattened with a camera fitted to the picked vertices of the cube (PICKS), then registered on the grooves of
the eight straight corner cuts, x = (y + 1) / 5 and its mirror images. The star, the gap round it and the rounded tips take no
part in that, so they are an independent check. Writes fit-out/polaris/layover-sheet.png (photo | render | blend | outlines).
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "fit-out" / "polaris"
PHOTOS = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dev-assets" / "polaris" / "photos"
S = 1200

CUBE = {"near": (1, 1, 1), "a": (-1, 1, 1), "b": (1, -1, 1), "c": (1, 1, -1), "ab": (-1, -1, 1), "bc": (1, -1, -1), "ac": (-1, 1, -1)}
PICKS = {
    "dp_0": {"near": (575, 336), "a": (90, 244), "b": (575, 887), "c": (850, 215), "ab": (105, 765), "bc": (840, 725), "ac": (375, 130)},
    "scs_1": {"near": (816, 314), "a": (562, 251), "b": (812, 597), "c": (963, 232), "ab": (566, 519), "bc": (953, 502), "ac": (728, 178)},
    "kewbz_0": {"near": (1710, 1383), "a": (1714, 25), "b": (208, 2515), "c": (3224, 2500), "ab": (384, 1122), "ac": (3002, 1118)},
}
# photo, colour, vertices of the face (top left, top right, bottom right, bottom left), channel (BGR) with the clearest grooves
FACES = [
    ("dp_0", "orange", ("a", "near", "b", "ab"), 1),
    ("kewbz_0", "blue", ("ab", "a", "near", "b"), 1),
    ("kewbz_0", "red", ("a", "ac", "c", "near"), 1),
    ("scs_1", "green", ("a", "near", "b", "ab"), 1),
]


def flatten(img, picks, names):
    """The face as seen straight on, from a pinhole camera fitted to the picked vertices."""
    p3 = np.array([CUBE[k] for k in picks], float)
    p2 = np.array(list(picks.values()), float)
    mid = np.array([img.shape[1] / 2, img.shape[0] / 2])

    def project(p, q):
        z = q @ cv2.Rodrigues(p[:3])[0].T + p[3:6]
        return np.exp(p[6]) * z[:, :2] / z[:, 2:] + mid

    fits = [least_squares(lambda p: (project(p, p3) - p2).ravel(), [rx, ry, rz, 0, 0, 6, np.log(1500.0)]) for rx in (-0.5, 0.5) for ry in (-0.8, 0.8) for rz in (-0.4, 0, 0.4)]
    uv = project(min(fits, key=lambda r: r.cost).x, np.array([CUBE[k] for k in names], float))
    return cv2.warpPerspective(img, cv2.getPerspectiveTransform(uv.astype(np.float32), np.float32([[0, 0], [S, 0], [S, S], [0, S]])), (S, S), flags=cv2.INTER_CUBIC)


def register(img, channel):
    """Moves the grooves of the corner cuts to where the exact planes meet the face; the corners of the face move little."""
    g = cv2.GaussianBlur(img[:, :, channel].astype(np.float32), (0, 0), 2.5)
    lines = [np.array([[y, x] if swap else [x, y] for x, y in ((0.30, 0.5), (0.39, 0.95))]) * (sx, sy) for sx in (-1, 1) for sy in (-1, 1) for swap in (0, 1)]
    frame = np.float32([[0, 0], [S, 0], [S, S], [0, S]])
    shift = np.zeros(8)
    warp = lambda h, q: cv2.perspectiveTransform(q.reshape(-1, 1, 2).astype(np.float64), cv2.getPerspectiveTransform(frame, frame + np.float32(h).reshape(4, 2))).reshape(-1, 2)
    for reach in (30, 30, 22, 22, 14, 14, 10, 10):
        src, dst, nor = [], [], []
        for a in lines:
            d = a[1] - a[0]
            n = np.array([-d[1], -d[0]]) / np.hypot(*d)
            for t in np.linspace(0, 1, 14):
                p = a[0] + d * t
                q = np.array([(p[0] + 1) * S / 2, (1 - p[1]) * S / 2])
                c, m = warp(shift, np.array([q, q + 5 * n]))
                m = (m - c) / np.hypot(*(m - c))
                o = np.arange(-reach, reach + 1)
                P = (c + o[:, None] * m).astype(np.float32)
                row = cv2.remap(g, P[:, :1], P[:, 1:], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).ravel()
                row -= cv2.blur(row.reshape(1, -1), (41, 1), borderType=cv2.BORDER_REPLICATE).ravel()
                k = int(row.argmin())
                if row[k] < -4:
                    src.append(q), dst.append(c + o[k] * m), nor.append(m)
        src, dst, nor = map(np.array, (src, dst, nor))
        fit = lambda h: np.concatenate([((warp(h, src) - dst) * nor).sum(1), np.asarray(h) / 12])
        shift = least_squares(fit, shift, loss="soft_l1", f_scale=2, diff_step=1e-2, x_scale=5).x
    err = np.abs(fit(shift)[: len(src)])
    M = cv2.getPerspectiveTransform(frame, frame + np.float32(shift).reshape(4, 2))
    return cv2.warpPerspective(img, M, (S, S), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP), np.median(err), len(src)


def surface(img):
    """Where the photo shows the flat outside: not darker than what lies around it, in the channels its colour is made of."""
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (91, 91))
    clean = cv2.medianBlur(img, 9)
    used = [c for c in range(3) if np.median(img[S // 3 : 2 * S // 3, S // 3 : 2 * S // 3, c]) > 60]
    dark = np.max([cv2.morphologyEx(clean[:, :, c], cv2.MORPH_BLACKHAT, k) for c in used], axis=0)
    return dark < 22


def dice(a, b):
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def main():
    render = cv2.imread(str(OUT / "ortho-face.ppm"))
    kinds = cv2.imread(str(OUT / "ortho-kinds.pgm"), cv2.IMREAD_GRAYSCALE)
    m = int(0.03 * S)
    inside = np.zeros((S, S), bool)
    inside[m : S - m, m : S - m] = True
    rows = []
    for photo, colour, names, channel in FACES:
        img, err, count = register(flatten(cv2.imread(str(PHOTOS / f"{photo}.jpg")), PICKS[photo], names), channel)
        real = surface(img) & inside
        model = (kinds > 0) & inside
        # A piece against the photo in and around it, but not in the other pieces.
        parts = {}
        for name, v in (("star", 85), ("edge", 170), ("corner", 255)):
            own = (kinds == v) & inside
            near = cv2.dilate(own.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
            parts[name] = dice(own, real & near & (own | ~model))
        gap_r, gap_m = ~real & inside, ~model & inside
        print(f"{photo:8s} {colour:7s} Dice {dice(real, model):.3f}  IoU {(real & model).sum() / (real | model).sum():.3f}  " + "  ".join(f"{k} {v:.3f}" for k, v in parts.items()) + f"  gaps only {dice(gap_r, gap_m):.3f}  (registered on {count} groove points, median {err:.1f} px of {S})")
        tint = img[S // 2 - 40 : S // 2 + 40, S // 2 - 40 : S // 2 + 40].mean(axis=(0, 1))
        light = cv2.cvtColor(render, cv2.COLOR_BGR2GRAY).astype(float)
        shown = np.clip(light[..., None] / np.median(light[kinds == 85]) * tint, 0, 255).astype(np.uint8)
        lines = img.copy()
        for v, c in ((85, (0, 0, 0)), (170, (255, 255, 255)), (255, (0, 255, 255))):
            cv2.drawContours(lines, cv2.findContours((kinds == v).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, c, 2, cv2.LINE_AA)
        rows.append(np.hstack([img, shown, cv2.addWeighted(img, 0.5, shown, 0.5, 0), lines]))
    cv2.imwrite(str(OUT / "layover-sheet.png"), cv2.resize(np.vstack(rows), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))


main()
