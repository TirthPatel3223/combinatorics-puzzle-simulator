"""Fits the cut depths and sticker margins to the flattened photo faces (run register.py first).

Forward model of one face: three cuts per vertex, each a line parallel to the opposite side at a fraction
of the altitude down from that vertex. The cells they leave are inset by `margin` from a cut and `rim`
from the puzzle's own edge, then the corners are rounded with `radius` (`apex` for the three corners at
the puzzle's vertices). The predicted mask is scored against the photo's saturated (sticker) pixels by
Dice.

    python tools/master-pyraminx/fit.py

Registration from the outline alone leaves a face a percent or two out where the photo shows only one
face (three corners do not fix the camera's tilt), so each photo face may then take a small shift and
scale against the model (`align`), and the fit is repeated with the faces so placed.

Fitted on the faces of two photos; the others are only scored. First with all seven parameters free,
then with the depths fixed at exact quarters. Writes fit-out/master-pyraminx/fit.json.
"""

import json

import cv2
import numpy as np
from scipy.optimize import minimize

from register import FACE_2D, H, OUT, SIDE, SIZE, align_to, sticker_mask

TRAIN = ["shengshou_face", "hydradix_edge"]
PARAMS = ["d1", "d2", "d3", "margin", "rim", "radius", "apex"]
# lengths after the three depths are fractions of the face's side; starts are off the quarters on purpose
X0 = np.array([0.23, 0.52, 0.73, 0.012, 0.022, 0.015, 0.02])

VERTS = FACE_2D.astype(float)


def clip(poly, n, d):
    """Keep the part of a convex polygon with n.p <= d."""
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        sa, sb = n @ a - d, n @ b - d
        if sa <= 0:
            out.append(a)
        if sa * sb < 0:
            out.append(a + (b - a) * sa / (sa - sb))
    return out


def lines():
    """For each vertex v: unit normal pointing from v to the opposite side, and v's projection on it."""
    centre = VERTS.mean(axis=0)
    out = []
    for v in range(3):
        n = centre - VERTS[v]
        n /= np.linalg.norm(n)
        out.append((n, n @ VERTS[v]))
    return out


LINES = lines()


def polygon(planes):
    poly = [np.array(p, float) for p in ((-SIZE, -SIZE), (2 * SIZE, -SIZE), (2 * SIZE, 2 * SIZE), (-SIZE, 2 * SIZE))]
    for n, d, _ in planes:
        poly = clip(poly, n, d)
        if len(poly) < 3:
            return None
    return poly


def cells(depths):
    """Every non-empty cell as a list of half-planes (normal, offset, is_outer_edge)."""
    edges = [0.0, *depths, 1.0]
    out = []
    for combo in np.ndindex(4, 4, 4):
        planes = []
        for v, k in enumerate(combo):
            n, base = LINES[v]
            lo, hi = edges[k], edges[k + 1]
            planes.append((n, base + hi * H, k == 3))  # depth <= hi; the last band ends at the face's edge
            if k > 0:
                planes.append((-n, -(base + lo * H), False))
        poly = polygon(planes)
        if poly is not None and cv2.contourArea(np.float32(poly)) > 200:
            out.append(planes)
    return out


def render(p):
    depths, (margin, rim, radius, apex) = p[:3], p[3:]
    m, o, r, ra = margin * SIDE, rim * SIDE, radius * SIDE, apex * SIDE
    img = np.zeros((SIZE, SIZE), np.uint8)
    for planes in cells(depths):
        inner = polygon([(n, d - (o if outer else m), outer) for n, d, outer in planes])
        if inner is None:
            continue
        one = np.zeros_like(img)
        cv2.fillConvexPoly(one, np.int32(np.round(np.array(inner) * 16)), 255, cv2.LINE_8, 4)
        # round the corners: open the inset polygon with a disk
        if r >= 1:
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(r) + 1,) * 2)
            one = cv2.morphologyEx(one, cv2.MORPH_OPEN, k)
        # the stickers at the puzzle's vertices take a rounder corner there
        if ra > r:
            for v in range(3):
                near = [q for q in inner if np.linalg.norm(q - VERTS[v]) < 3.5 * max(o, m) + 5]
                if not near:
                    continue
                q = near[0]
                n = LINES[v][0]
                c = q + n * (2 * ra)  # centre of a disk in the 60 degree corner: 2r along the bisector
                t = np.array([-n[1], n[0]])
                half = ra * np.sqrt(3)
                wedge = np.array([q - n * 3, c - t * half - n * ra / 2 - t * 0.5, c, c + t * half - n * ra / 2 + t * 0.5])
                cv2.fillConvexPoly(one, np.int32(np.round(wedge)), 0)
                cv2.circle(one, tuple(int(round(x)) for x in c), int(round(ra)), 255, -1)
        img |= one
    return img > 0


# the face itself, so the neighbouring face and the background never count
ROI = np.zeros((SIZE, SIZE), np.uint8)
cv2.fillConvexPoly(ROI, np.int32(VERTS), 1)
ROI = ROI > 0


def photo_masks():
    out = {}
    for path in sorted(OUT.glob("rect_*.png")):
        name, face = path.stem[5:].rsplit("_", 1)
        out[(name, face)] = sticker_mask(cv2.imread(str(path)))
    return out


def align(mask, p):
    return align_to(mask, render(p), ROI)


def score(p, masks, soft=True):
    model = (render(p) & ROI).astype(np.float32)
    if soft:
        model = cv2.GaussianBlur(model, (0, 0), 3)
    total = 0
    for m in masks:
        t = (m & ROI).astype(np.float32)
        if soft:
            t = cv2.GaussianBlur(t, (0, 0), 3)
        total += 2 * (model * t).sum() / ((model * model).sum() + (t * t).sum())
    return total / len(masks)


def search(cost, size):
    """Nelder-Mead from zero, restarted from the best point so far."""
    best = np.zeros(size)
    for _ in range(3):
        simplex = np.vstack([best, best + np.eye(size)])
        best = minimize(cost, best, method="Nelder-Mead", options={"initial_simplex": simplex, "xatol": 0.02, "fatol": 1e-6, "maxiter": 900}).x
    return best


def main():
    raw = photo_masks()
    scale = np.array([0.02, 0.02, 0.02, 0.005, 0.005, 0.005, 0.007])
    # the corner view is stretched three times over when flattened: scored, never used
    every = [k for k in raw if k[0] != "hydradix_corner"]
    masks = dict(raw)
    mean = lambda p, src=None: float(np.mean([score(p, [(src or masks)[k]], soft=False) for k in every]))

    def fit(free, start):
        """Fit the parameters listed in `free`, the others staying at `start`."""
        train = [m for (n, _), m in masks.items() if n in TRAIN]

        def params(z):
            p = start.copy()
            p[free] += z * scale[free]
            return p

        def cost(z):
            p = params(z)
            return 1.0 if np.any(p[3:] < 0) else 1 - score(p, train)

        return params(search(cost, len(free)))

    fitted = fit(list(range(7)), X0)
    for _ in range(2):
        masks = {k: align(m, fitted)[0] for k, m in raw.items()}
        fitted = fit(list(range(7)), fitted)
    print("all free:       ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, fitted)))
    quarters = fitted.copy()
    quarters[:3] = 0.25, 0.5, 0.75
    masks = {k: align(m, quarters)[0] for k, m in raw.items()}
    quarters = fit([3, 4, 5, 6], quarters)
    print("exact quarters: ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, quarters)))

    moves = {}
    for k, m in raw.items():
        masks[k], moves[k] = align(m, quarters)
    print("\nDice per face, exact quarters: outline registration alone, then after the small shift and scale:")
    table = {}
    for (n, f) in raw:
        before = float(score(quarters, [raw[(n, f)]], soft=False))
        after = float(score(quarters, [masks[(n, f)]], soft=False))
        table[f"{n}_{f}"] = [before, after]
        dx, dy, sc = moves[(n, f)]
        print(f"  {n:16s} {f}  {before:.3f} -> {after:.3f}  ({dx:+.0f}, {dy:+.0f} px of {SIDE:.0f}, x{sc:.3f}) {'(fit)' if n in TRAIN else '(held out)'}")

    print("\nmean Dice against each cut depth (all else as with exact quarters; corner view left out):")
    sweeps = {}
    for i, name in enumerate(PARAMS[:3]):
        row = []
        for delta in (-0.04, -0.02, -0.01, 0, 0.01, 0.02, 0.04):
            p = quarters.copy()
            p[i] += delta
            row.append((float(p[i]), mean(p, {k: align(raw[k], p)[0] for k in every})))
        sweeps[name] = row
        print(f"  {name:6s}", "  ".join(f"{v:.3f}:{s:.3f}" for v, s in row))

    print(f"\nmean Dice: all free {mean(fitted, {k: align(raw[k], fitted)[0] for k in every}):.4f}, exact quarters {mean(quarters):.4f}")
    result = {"free": dict(zip(PARAMS, fitted.tolist())), "quarters": dict(zip(PARAMS, quarters.tolist())), "dice": table, "sweeps": sweeps}
    (OUT / "fit.json").write_text(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
