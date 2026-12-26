"""Fits the cut depths and sticker margins to the flattened photo faces (run rectify.py first).

Forward model of one face: the tip cut of a vertex is a line parallel to the opposite side at a fraction
`tip` of the altitude down from that vertex, the layer cut one at `layer`. The cells they leave are
inset by `margin` from a cut and `rim` from the puzzle's own edge, then the corners are rounded with
`radius` (`apex` for the three corners at the puzzle's vertices). The predicted mask is scored against
the photo's saturated (sticker) pixels by Dice.

    python tools/pyraminx/fit.py

Fitted on the faces of two photos; the other five are only scored. First with all six free, then with
the depths fixed at exact thirds. Writes fit-out/pyraminx/fit.json.
"""

import json
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import minimize

from rectify import FACE_2D, H, NAMES, OUT, SIDE, SIZE

TRAIN = ["solved", "green_red"]
PARAMS = ["tip", "layer", "margin", "rim", "radius", "apex"]
# lengths after the two depths are fractions of the face's side
X0 = np.array([1 / 3, 2 / 3, 0.015, 0.02, 0.015, 0.02])

VERTS = FACE_2D.astype(float)


def photo_mask(name, face):
    img = cv2.imread(str(OUT / f"rect_{name}_{face}.png"))
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return (hsv[..., 1] > 110) & (hsv[..., 2] > 80)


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


def cells(tip, layer):
    """Every non-empty cell as a list of half-planes (normal, offset, is_outer_edge)."""
    L = lines()
    # per vertex, the slab of depth (distance from v along n): 0 outside the layer, 1 layer, 2 tip
    bands = [(layer, 1.0), (tip, layer), (0.0, tip)]
    out = []
    for combo in np.ndindex(3, 3, 3):
        planes = []
        for v, k in enumerate(combo):
            n, base = L[v]
            lo, hi = bands[k]
            planes.append((n, base + hi * H, hi >= 1.0))  # depth <= hi (the far side is the face's edge)
            planes.append((-n, -(base + lo * H), False))  # depth >= lo (lo = 0 is the vertex: no edge)
        planes = [(n, d, outer) for k_, (n, d, outer) in enumerate(planes) if not (k_ % 2 == 1 and abs(d - (n @ VERTS[k_ // 2])) < 1e-6)]
        poly = polygon(planes)
        if poly is not None and cv2.contourArea(np.float32(poly)) > 60:
            out.append(planes)
    return out


def polygon(planes):
    poly = [np.array(p, float) for p in ((-SIZE, -SIZE), (2 * SIZE, -SIZE), (2 * SIZE, 2 * SIZE), (-SIZE, 2 * SIZE))]
    for n, d, _ in planes:
        poly = clip(poly, n, d)
        if len(poly) < 3:
            return None
    return poly


def render(p):
    tip, layer, margin, rim, radius, apex = p
    m, o, r, ra = margin * SIDE, rim * SIDE, radius * SIDE, apex * SIDE
    img = np.zeros((SIZE, SIZE), np.uint8)
    for planes in cells(tip, layer):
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
                n = lines()[v][0]
                c = q + n * (2 * ra)  # centre of a disk in the 60 degree corner: 2r along the bisector
                t = np.array([-n[1], n[0]])
                half = ra * np.sqrt(3)
                wedge = np.array([q - n * 3, c - t * half - n * ra / 2 - t * 0.5, c, c + t * half - n * ra / 2 + t * 0.5])
                cv2.fillConvexPoly(one, np.int32(np.round(wedge)), 0)
                cv2.circle(one, tuple(int(round(x)) for x in c), int(round(ra)), 255, -1)
        img |= one
    return img > 0


def dice(a, b):
    return 2 * np.logical_and(a, b).sum() / (a.sum() + b.sum())


# the face itself, a little shrunk, so the neighbouring face and the background never count
ROI = np.zeros((SIZE, SIZE), np.uint8)
cv2.fillConvexPoly(ROI, np.int32(VERTS), 1)
ROI = ROI > 0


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
        best = minimize(cost, best, method="Nelder-Mead", options={"initial_simplex": simplex, "xatol": 0.02, "fatol": 1e-6, "maxiter": 600}).x
    return best


def main():
    masks = {(n, f): photo_mask(n, f) for n in NAMES for f in "LR"}
    train = [masks[(n, f)] for n in TRAIN for f in "LR"]
    scale = np.array([0.03, 0.03, 0.006, 0.006, 0.006, 0.008])
    mean = lambda p: float(np.mean([score(p, [m], soft=False) for m in masks.values()]))

    def fit(free, start):
        """Fit the parameters listed in `free`, the others staying at `start`."""

        def params(z):
            p = start.copy()
            p[free] += z * scale[free]
            return p

        def cost(z):
            p = params(z)
            return 1.0 if np.any(p[2:] < 0) else 1 - score(p, train)

        return params(search(cost, len(free)))

    fitted = fit(list(range(6)), X0)
    print("all free:     ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, fitted)))
    thirds = fitted.copy()
    thirds[0], thirds[1] = 1 / 3, 2 / 3
    thirds = fit([2, 3, 4, 5], thirds)
    print("exact thirds: ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, thirds)))

    print("\nDice per face (L, R), all parameters free:")
    table = {}
    for n in NAMES:
        d = [float(score(fitted, [masks[(n, f)]], soft=False)) for f in "LR"]
        table[n] = d
        print(f"  {n:18s} {d[0]:.3f} {d[1]:.3f} {'(fit)' if n in TRAIN else '(held out)'}")

    print("\nmean Dice against the cut depths (all else as fitted):")
    sweeps = {}
    for i, name in enumerate(PARAMS[:2]):
        row = []
        for delta in (-0.04, -0.02, -0.01, 0, 0.01, 0.02, 0.04):
            p = fitted.copy()
            p[i] += delta
            row.append((float(p[i]), mean(p)))
        sweeps[name] = row
        print(f"  {name:6s}", "  ".join(f"{v:.3f}:{s:.3f}" for v, s in row))

    print(f"\nmean Dice: all free {mean(fitted):.4f}, exact thirds {mean(thirds):.4f}")
    result = {"free": dict(zip(PARAMS, fitted.tolist())), "thirds": dict(zip(PARAMS, thirds.tolist())), "dice": table, "sweeps": sweeps}
    (OUT / "fit.json").write_text(json.dumps(result, indent=1))
    cv2.imwrite(str(OUT / "fit_overlay.png"), overlay(thirds))


def overlay(p):
    img = cv2.imread(str(OUT / "rect_solved_L.png"))
    cnts, _ = cv2.findContours(render(p).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(img, cnts, -1, (255, 0, 255), 2)
    return img


if __name__ == "__main__":
    main()
