"""Sensitivity check for the layover: Dice of the exact model against deliberately perturbed ones (homographies re-fitted each time)."""
import sys
from pathlib import Path
import numpy as np
from scipy import optimize
sys.path.insert(0, str(Path(__file__).parent))
from fit_joint import Photo, raster, dice, legs_from_k  # noqa: E402

b = 2 / (1 + 2 * 2 ** 0.5)
a = b / 2
m = 0.0307
names = ["cubein2_yellow", "cubein1_white", "cubicle_white"]
photos = [Photo(n) for n in names]


def score(params):
    model = raster(params)
    out = []
    for p in photos:
        f = lambda off: 1 - dice(model, p.warp(off)[0]) + 0.002 * np.abs(off).mean()
        r = optimize.minimize(f, p.off, method="Powell", options={"xtol": 0.4, "ftol": 1e-4, "maxiter": 4000})
        out.append(1 - (r.fun - 0.002 * np.abs(r.x).mean()))
    return out


def variant(db=1.0, da=1.0, dK=0.0):
    bb, aa = b * db, a * da
    tu, tv = legs_from_k(bb, 2 * bb + dK)
    return [bb, aa, tu, tv, m]


for label, p in [("exact model", variant()), ("b +4%", variant(db=1.04)), ("b -4%", variant(db=0.96)), ("son seam a +10%", variant(da=1.1)),
                 ("wedge plane +0.10", variant(dK=0.10)), ("wedge plane -0.10", variant(dK=-0.10))]:
    s = score(p)
    print(f"{label:20s} " + " ".join(f"{x:.3f}" for x in s) + f"  mean {np.mean(s):.3f}", flush=True)
