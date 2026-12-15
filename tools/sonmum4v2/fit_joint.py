"""Joint fit of the Son-Mum 4x4 V2 face pattern and each photo's face homography.

Pattern (face coordinates u, v in [-1, 1], 4-fold symmetric):
  corners [b,1]^2; per side two cells [0,b] x [b,1] (mirrored); each cell = pentagon + triangle at the son-block corner
  (b, b) with legs tu (along the side, inward) and tv (outward from the ring edge b); son grid 4x4 in [-b,b]^2 with
  seams -b, -a, 0, a, b.  Every sticker is the footprint inset by `margin`.
Alternates a per-photo homography refinement (8 DOF) with a Nelder-Mead pattern refinement; reports Dice per photo.

usage: python fit_joint.py [free|fixed|v1] ...
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize
from shapely.geometry import Polygon, box

ROOT = Path(__file__).resolve().parents[5] / "dev-assets" / "son-mum-4x4-v2"
NF = 480
SC = NF / 2 / 1.1  # face [-1,1] -> pixels, with a 10% border

PHOTOS = {
    "cubein2_yellow": ("cubein-2.jpg", [(62, 200), (445, 275), (448, 722), (75, 629)]),
    "cubein1_white": ("cubein-1.jpg", [(99, 215), (452, 282), (452, 702), (107, 631)]),
    "cubicle_white": ("cubicle-v2.jpg", [(459, 185), (712, 212), (703, 538), (455, 460)]),
    "cubein4_blue": ("cubein-4.jpg", [(152, 205), (405, 305), (405, 642), (162, 607)]),
}


def footprints(b, a, tu, tv):
    """(family, polygon) for every sticker footprint on one face (before the margin)."""
    out = []
    for sx in (1, -1):
        for sy in (1, -1):
            out.append(("corner", box(min(sx * b, sx), min(sy * b, sy), max(sx * b, sx), max(sy * b, sy))))
    for side in range(4):
        for half in (1, -1):
            # top-side cell [0,b] x [b,1] (half=+1) mirrored for half=-1; triangle at (half*b, b)
            cell = Polygon([(0, b), (b, b), (b, 1), (0, 1)])
            tri = Polygon([(b, b), (b - tu, b), (b, b + tv)])
            pent = cell.difference(tri)
            for name, g in (("bar", pent), ("tri", tri)):
                pts = [(half * x, y) for x, y in g.exterior.coords[:-1]]
                for _ in range(side):  # rotate by 90 deg * side
                    pts = [(-y, x) for x, y in pts]
                out.append((name, Polygon(pts)))
    seams = [-b, -a, 0, a, b]
    for i in range(4):
        for j in range(4):
            out.append(("son", box(seams[i], seams[j], seams[i + 1], seams[j + 1])))
    return out


def raster(params, fam=None):
    b, a, tu, tv, margin = params
    m = np.zeros((NF, NF), np.uint8)
    fm = np.zeros((NF, NF), np.uint8)
    ids = {"corner": 1, "bar": 2, "tri": 3, "son": 4}
    for name, poly in footprints(b, a, tu, tv):
        p = poly.buffer(-margin, join_style=2)
        if p.is_empty:
            continue
        for g in ([p] if p.geom_type == "Polygon" else list(p.geoms)):
            pts = np.array([[NF / 2 + x * SC, NF / 2 - y * SC] for x, y in g.exterior.coords[:-1]], np.float32)
            cv2.fillPoly(m, [np.round(pts * 16).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=4)
            if fam is not None:
                cv2.fillPoly(fm, [np.round(pts * 16).astype(np.int32)], ids[name], lineType=cv2.LINE_8, shift=4)
    return (m, fm) if fam is not None else m


def photo_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return ((hsv[..., 2] > 110) | (hsv[..., 1] > 110)).astype(np.uint8) * 255


REG = np.zeros((NF, NF), bool)
REG[int(NF / 2 - 1.0 * SC):int(NF / 2 + 1.0 * SC), int(NF / 2 - 1.0 * SC):int(NF / 2 + 1.0 * SC)] = True


def dice(a, b):
    a = (a > 127) & REG
    b = (b > 127) & REG
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


class Photo:
    def __init__(self, name):
        fn, corners = PHOTOS[name]
        self.name = name
        self.img = cv2.imread(str(ROOT / "photos" / fn))
        self.mask = photo_mask(self.img)
        self.c0 = np.array(corners, np.float32)
        self.off = np.zeros(8)

    def warp(self, off=None, img=None):
        off = self.off if off is None else off
        src = self.c0 + off.reshape(4, 2).astype(np.float32)
        dst = np.array([[NF / 2 - SC, NF / 2 - SC], [NF / 2 + SC, NF / 2 - SC], [NF / 2 + SC, NF / 2 + SC], [NF / 2 - SC, NF / 2 + SC]], np.float32)
        H = cv2.getPerspectiveTransform(src, dst)
        return cv2.warpPerspective(self.mask if img is None else img, H, (NF, NF), flags=cv2.INTER_LINEAR), H


SQ2 = 2 ** 0.5


def legs_from_k(b, K):
    """Triangle legs of the wedge a + b' - sqrt2 m <= K on a cell [b,1]^2 x [0,b] (m towards the corner end)."""
    return b - (1 + b - K) / SQ2, K - 1 + (SQ2 - 1) * b


def pattern_from(x, mode):
    if mode == "free":
        b, a, tu, tv, m = x
    elif mode == "ab":  # a = b/2
        b, tu, tv, m = x
        a = b / 2
    return [b, a, tu, tv, m]


def main(mode, names):
    photos = [Photo(n) for n in names]
    V1 = (2 / (1 + 2 * 2 ** 0.5), 1 / (1 + 2 * 2 ** 0.5))
    fixed = {"v2": (5 / 9, 5 / 18), "v1": V1, "k2b": V1, "kfree": V1}.get(mode)
    x = [0.55, 0.275, 0.18, 0.25, 0.03]
    for it in range(4):
        model = raster(x)
        for p in photos:
            f = lambda off: 1 - dice(model, p.warp(off)[0]) + 0.002 * np.abs(off).mean()
            r = optimize.minimize(f, p.off, method="Powell", options={"xtol": 0.4, "ftol": 1e-4, "maxiter": 5000})
            p.off = r.x

        def g(y):
            if mode in ("k2b", "kfree"):
                b, a = fixed
                K, m = (2 * b, y[0]) if mode == "k2b" else y
                tu, tv = legs_from_k(b, K)
                params = [b, a, tu, tv, m]
            elif fixed:
                params = [fixed[0], fixed[1], y[0], y[1], y[2]]
            elif mode == "ab":
                params = [y[0], y[0] / 2, y[1], y[2], y[3]]
            else:
                params = list(y)
            b, a, tu, tv, m = params
            if not (0.4 < b < 0.7 and 0.1 < a < b - 0.1 and 0.05 < tu < b and 0.05 < tv < 1 - b and 0.005 < m < 0.08):
                return 10
            mdl = raster(params)
            return float(np.mean([1 - dice(mdl, p.warp()[0]) for p in photos]))

        if mode in ("k2b", "kfree"):
            y0 = [x[4]] if mode == "k2b" else [2 * x[0], x[4]]
        elif fixed:
            y0 = [x[2], x[3], x[4]]
        elif mode == "ab":
            y0 = [x[0], x[2], x[3], x[4]]
        else:
            y0 = x
        r = optimize.minimize(g, y0, method="Nelder-Mead", options={"xatol": 2e-4, "fatol": 1e-5, "maxiter": 400})
        y = r.x
        if mode in ("k2b", "kfree"):
            b, a = fixed
            K, m = (2 * b, y[0]) if mode == "k2b" else y
            x = [b, a, *legs_from_k(b, K), m]
            print("K", K)
        else:
          x = [fixed[0], fixed[1], *y] if fixed else ([y[0], y[0] / 2, *y[1:]] if mode == "ab" else list(y))
        print(f"{mode} iter {it}: loss {r.fun:.4f} b={x[0]:.4f} a={x[1]:.4f} tu={x[2]:.4f} tv={x[3]:.4f} margin={x[4]:.4f}", flush=True)
    model = raster(x)
    (ROOT / "fit").mkdir(exist_ok=True)
    scores = []
    for p in photos:
        w, H = p.warp()
        s = dice(model, w)
        scores.append(s)
        print(p.name, f"Dice {s:.3f}")
        rgb = cv2.warpPerspective(p.img, H, (NF, NF))
        cnts, _ = cv2.findContours((model > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(rgb, cnts, -1, (0, 0, 255), 1)
        cv2.imwrite(str(ROOT / "fit" / f"{mode}_{p.name}.png"), rgb)
        np.save(ROOT / "fit" / f"{p.name}_off.npy", p.off)
    print("MEAN", round(float(np.mean(scores)), 4), "params", [round(float(v), 4) for v in x])


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "free", sys.argv[2:] or list(PHOTOS))
