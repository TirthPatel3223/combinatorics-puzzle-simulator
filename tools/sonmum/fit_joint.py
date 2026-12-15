"""Joint fit of the cut positions and each photo's face homography (8 DOF per photo, started from hand-picked corners).

Alternates (1) per-photo homography refinement with the pattern fixed and (2) pattern refinement (D, d, tri, margin) with
the homographies fixed.  Reports Dice per photo and writes overlays to dev-assets/son-mum/layover/.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, str(Path(__file__).parent))
from fit_params import PHOTOS, footprints  # noqa: E402
from layover import ROOT, photo_mask  # noqa: E402

NF = 360
SCF = NF / 2 * 0.97


def raster(D, d, tri, margin):
    from shapely.geometry import Polygon  # noqa: F401
    m = np.zeros((NF, NF), np.uint8)
    for _, poly in footprints(D, d, tri):
        p = poly.buffer(-margin, join_style=2) if margin > 0 else poly
        if p.is_empty:
            continue
        for g in ([p] if p.geom_type == "Polygon" else list(p.geoms)):
            pts = np.array([[NF / 2 + x * SCF, NF / 2 - y * SCF] for x, y in g.exterior.coords[:-1]], np.float32)
            cv2.fillPoly(m, [np.round(pts * 16).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=4)
    return m


def dice(a, b):
    a = a > 127
    b = b > 127
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


class Photo:
    def __init__(self, name):
        path, corners, scale = PHOTOS[name]
        img = cv2.imread(str(path))
        if scale != 1.0:
            img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        self.name = name
        self.mask = photo_mask(img)
        self.corners0 = np.array(corners, np.float32)
        self.img = img
        self.off = np.zeros(8)  # offsets of the 4 corner picks, pixels

    def warp(self, off=None):
        off = self.off if off is None else off
        A = (1 + 0.6306) / 2
        src = self.corners0 + off.reshape(4, 2).astype(np.float32)
        dst = np.array([[NF / 2 - A * SCF, NF / 2 - A * SCF], [NF / 2 + A * SCF, NF / 2 - A * SCF],
                        [NF / 2 + A * SCF, NF / 2 + A * SCF], [NF / 2 - A * SCF, NF / 2 + A * SCF]], np.float32)
        H = cv2.getPerspectiveTransform(src, dst)
        return cv2.warpPerspective(self.mask, H, (NF, NF), flags=cv2.INTER_LINEAR), H


def main(names):
    photos = [Photo(n) for n in names]
    D, d, tri, margin = 0.58, 0.27, 1.0, 0.035
    for it in range(4):
        # (1) homography per photo
        model = raster(D, d, tri, margin)
        for p in photos:
            f = lambda off: 1 - dice(model, p.warp(off)[0]) + 0.002 * np.abs(off).mean()
            r = optimize.minimize(f, p.off, method="Powell", options={"xtol": 0.5, "ftol": 1e-4, "maxiter": 6000})
            p.off = r.x
        # (2) pattern
        def g(x):
            D_, d_, t_, m_ = x
            if not (0.45 < D_ < 0.8 and 0.12 < d_ < D_ - 0.08 and 0.3 < t_ <= 1.2 and 0.01 < m_ < 0.08):
                return 10
            mdl = raster(D_, d_, t_, m_)
            return float(np.mean([1 - dice(mdl, p.warp()[0]) for p in photos]))
        r = optimize.minimize(g, [D, d, tri, margin], method="Nelder-Mead", options={"xatol": 2e-4, "fatol": 1e-5, "maxiter": 300})
        D, d, tri, margin = r.x
        print(f"iter {it}: loss {r.fun:.4f}  D={D:.4f} d={d:.4f} tri={tri:.3f} margin={margin:.4f}")
    model = raster(D, d, tri, margin)
    for p in photos:
        w, H = p.warp()
        print(p.name, f"Dice {dice(model, w):.3f}")
        over = cv2.cvtColor(w, cv2.COLOR_GRAY2BGR)
        cnts, _ = cv2.findContours((model > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        warped_rgb = cv2.warpPerspective(p.img, H, (NF, NF))
        cv2.drawContours(warped_rgb, cnts, -1, (0, 0, 255), 1)
        cv2.imwrite(str(ROOT / "layover" / f"joint_{p.name}.png"), warped_rgb)
    print("Plus constants for comparison: D=0.6306 d=0.2612; 1-D=%.4f D-d=%.4f" % (1 - D, D - d))


if __name__ == "__main__":
    main(sys.argv[1:] or list(PHOTOS))
