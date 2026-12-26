"""Fits the Master CTO cut depths (d1, d2, d3) and tile margins/radii to ZePuzzles Master CTO photos.

1) Measures cut depths (d1, d2, d3) independently from dark groove lines via morphological
   blackhat + distance transform across rectified faces.
2) Fits tile margins & corner/apex radii (and checks free vs snapped 1/4, 1/2, 3/4 cuts)
   on aligned tile masks.

    python tools/master-cto/fit.py
"""

import json
import cv2
import numpy as np
from scipy.optimize import minimize

from register import FACE_2D, H, OUT, SIDE, SIZE

PARAMS = ["d1", "d2", "d3", "margin", "rim", "radius", "apex"]
X0 = np.array([0.25, 0.50, 0.75, 0.015, 0.020, 0.016, 0.020])

S_FIT = 400
SC = S_FIT / SIZE
VERTS = FACE_2D.astype(float) * SC
SIDE_F = SIDE * SC
H_F = H * SC


def lines(verts=VERTS):
    out = []
    for v in range(3):
        opp = (verts[(v + 1) % 3] + verts[(v + 2) % 3]) / 2.0
        n = opp - verts[v]
        n /= np.linalg.norm(n)
        out.append((n, n @ verts[v]))
    return out


LINES = lines(VERTS)
LINES_FULL = lines(FACE_2D)


def clip(poly, n, d):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        sa, sb = n @ a - d, n @ b - d
        if sa <= 0:
            out.append(a)
        if sa * sb < 0:
            out.append(a + (b - a) * sa / (sa - sb))
    return out


def polygon(planes):
    poly = [np.array(p, float) for p in ((-S_FIT, -S_FIT), (2 * S_FIT, -S_FIT), (2 * S_FIT, 2 * S_FIT), (-S_FIT, 2 * S_FIT))]
    for n, d, _ in planes:
        poly = clip(poly, n, d)
        if len(poly) < 3:
            return None
    return poly


def fillet(poly, radii, segs=6):
    out = []
    n = len(poly)
    for i in range(n):
        cur = poly[i]
        prv = poly[(i - 1) % n]
        nxt = poly[(i + 1) % n]
        a = prv - cur
        b = nxt - cur
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if la < 1e-6 or lb < 1e-6:
            continue
        a /= la
        b /= lb
        half = np.arccos(np.clip(a @ b, -1.0, 1.0)) / 2.0
        r = min(radii[i], 0.45 * min(la, lb) * np.tan(half))
        if r < 0.3:
            out.append(cur)
            continue
        reach = r / np.tan(half)
        bis = a + b
        bl = np.linalg.norm(bis)
        if bl < 1e-6:
            out.append(cur)
            continue
        c = cur + (bis / bl) * (r / np.sin(half))
        t0 = np.arctan2(cur[1] + a[1] * reach - c[1], cur[0] + a[0] * reach - c[0])
        t1 = np.arctan2(cur[1] + b[1] * reach - c[1], cur[0] + b[0] * reach - c[0])
        while t1 < t0:
            t1 += 2 * np.pi
        if t1 - t0 > np.pi:
            t0, t1 = t1, t0 + 2 * np.pi
        for k in range(segs + 1):
            t = t0 + (t1 - t0) * k / segs
            out.append(np.array([c[0] + r * np.cos(t), c[1] + r * np.sin(t)]))
    return out


def cells(d1, d2, d3):
    edges = [0.0, 1.0 - d3, 1.0 - d2, 1.0 - d1, 1.0]
    out = []
    for combo in np.ndindex(4, 4, 4):
        planes = []
        for v, k in enumerate(combo):
            n, base = LINES[v]
            lo, hi = edges[k], edges[k + 1]
            planes.append((n, base + hi * H_F, k == 3))
            if k > 0:
                planes.append((-n, -(base + lo * H_F), False))
        poly = polygon(planes)
        if poly is not None and cv2.contourArea(np.float32(poly)) > 12:
            out.append(planes)
    return out


def render_fit(p, s_out=S_FIT):
    d1, d2, d3, margin, rim, radius, apex = p
    sc = s_out / S_FIT
    m, o, r, ra = margin * SIDE_F, rim * SIDE_F, radius * SIDE_F, apex * SIDE_F
    img = np.zeros((s_out, s_out), np.uint8)
    for planes in cells(d1, d2, d3):
        inner = polygon([(n, d - (o if outer else m), outer) for n, d, outer in planes])
        if inner is None:
            continue
        radii = [ra if any(np.linalg.norm(q - VERTS[v]) < 3.5 * max(o, m) + 2 for v in range(3)) else r for q in inner]
        rounded = fillet(inner, radii)
        if len(rounded) >= 3:
            cv2.fillPoly(img, [np.int32(np.round(np.array(rounded) * sc * 16))], 255, cv2.LINE_8, 4)
    return img > 0


ROI_FIT = np.zeros((S_FIT, S_FIT), np.uint8)
cv2.fillConvexPoly(ROI_FIT, np.int32(VERTS), 1)
ROI_FIT = ROI_FIT > 0

ROI_FULL = np.zeros((SIZE, SIZE), np.uint8)
cv2.fillConvexPoly(ROI_FULL, np.int32(FACE_2D), 1)
ROI_FULL = ROI_FULL > 0


def tile_mask(flat, color_only=False, dark_thresh=140):
    """Extracts 3D-printed tiles from black PETG body."""
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
    colored = (hsv[..., 1] > 60) & (hsv[..., 2] > 55)
    if color_only:
        return colored
    return ((gray > dark_thresh) | colored) & ROI_FULL


def align_to(mask, model, roi):
    S_DS = 250
    sc = S_DS / SIZE
    m_ds = cv2.resize(mask.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST)
    mod_ds = cv2.resize((model & roi).astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    roi_ds = cv2.resize(roi.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    cy_ds = FACE_2D[:, 1].mean() * sc
    best = (0.0, (0, 0, 1.0))
    for scale in np.linspace(0.97, 1.03, 13):
        for dx in range(-24, 25, 3):
            for dy in range(-24, 25, 3):
                A = np.float32([[scale, 0, dx * sc + (S_DS / 2) * (1 - scale)], [0, scale, dy * sc + cy_ds * (1 - scale)]])
                m = cv2.warpAffine(m_ds, A, (S_DS, S_DS), flags=cv2.INTER_NEAREST) > 0
                a = m & roi_ds
                s = 2 * (a & mod_ds).sum() / (a.sum() + mod_ds.sum() + 1e-9)
                if s > best[0]:
                    best = (s, (dx, dy, scale))
    dx, dy, scale = best[1]
    A = np.float32([[scale, 0, dx + 500 * (1 - scale)], [0, scale, dy + FACE_2D[:, 1].mean() * (1 - scale)]])
    return cv2.warpAffine(mask.astype(np.uint8), A, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0, (dx, dy, scale)


def ds(mask):
    return cv2.resize(mask.astype(np.uint8), (S_FIT, S_FIT), interpolation=cv2.INTER_NEAREST) > 0


def score_fit(p, masks_fit, soft=True):
    model = (render_fit(p) & ROI_FIT).astype(np.float32)
    if soft:
        model = cv2.GaussianBlur(model, (0, 0), 1.5)
    total = 0.0
    for m in masks_fit:
        t = (m & ROI_FIT).astype(np.float32)
        if soft:
            t = cv2.GaussianBlur(t, (0, 0), 1.5)
        total += 2 * (model * t).sum() / ((model * model).sum() + (t * t).sum() + 1e-9)
    return total / len(masks_fit)


def fit_grooves():
    centre = FACE_2D.mean(axis=0)
    roi_inner = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillConvexPoly(roi_inner, np.int32(FACE_2D + (centre - FACE_2D) * 0.08), 1)
    roi_inner = roi_inner > 0

    dists = []
    names = ["tc_01_F", "tc_01_L", "tc_02_BL", "tc_02_D", "cubein_03_F", "cubein_03_L"]
    used = []
    for name in names:
        p = OUT / f"rect_{name}.png"
        if not p.exists():
            continue
        img = cv2.imread(str(p))
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        bh = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
        thresh = max(12, np.percentile(bh[roi_inner], 88))
        grooves = ((bh > thresh) & roi_inner).astype(np.uint8)
        dt = cv2.distanceTransform(1 - grooves, cv2.DIST_L2, 5)
        dists.append(dt)
        used.append(name)

    def groove_loss(x):
        d1, d2, d3 = x
        if not (0.12 < d1 < d2 - 0.12 < d3 - 0.24 < 0.88):
            return 1e6
        fracs = [1.0 - d3, 1.0 - d2, 1.0 - d1]
        mask = np.zeros((SIZE, SIZE), np.uint8)
        for v in range(3):
            n, base = LINES_FULL[v]
            t = np.array([-n[1], n[0]])
            for f in fracs:
                pt = n * (base + f * H)
                p1 = tuple(np.int32(np.round(pt - t * 1200)))
                p2 = tuple(np.int32(np.round(pt + t * 1200)))
                cv2.line(mask, p1, p2, 1, 2)
        pts = (mask > 0) & roi_inner
        return float(np.mean([dt[pts].mean() for dt in dists]))

    res = minimize(groove_loss, [0.22, 0.48, 0.72], method="Nelder-Mead", options={"xatol": 1e-4, "fatol": 1e-4})
    d1, d2, d3 = res.x
    print(f"Groove fit across {len(used)} Master CTO faces ({used}):")
    print(f"  free fit: d1={d1:.4f}, d2={d2:.4f}, d3={d3:.4f} (loss={res.fun:.2f} px)")
    print(f"  exact 1/4, 1/2, 3/4 loss={groove_loss([0.25, 0.50, 0.75]):.2f} px")
    return d1, d2, d3


def main():
    fit_grooves()

    ref_full = cv2.resize(render_fit(X0, SIZE).astype(np.uint8), (SIZE, SIZE), interpolation=cv2.INTER_NEAREST) > 0
    train_names = ["tc_01_F", "tc_01_L", "tc_02_BL"]
    masks_fit = []
    for name in train_names:
        flat = cv2.imread(str(OUT / f"rect_{name}.png"))
        raw = tile_mask(flat, color_only=True) & ROI_FULL
        aligned, mv = align_to(raw, ref_full, ROI_FULL)
        print(f"  aligned {name}: dx={mv[0]}, dy={mv[1]}, scale={mv[2]:.3f}")
        masks_fit.append(ds(aligned))

    def cost_snap(u):
        p_m = X0[3:] * np.exp(u * 0.25)
        if min(p_m) < 0.002 or max(p_m) > 0.06:
            return 10.0
        return -score_fit(np.r_[0.25, 0.50, 0.75, p_m], masks_fit, soft=True)

    best_s = np.zeros(4)
    for _ in range(2):
        simplex = np.vstack([best_s, best_s + np.eye(4)])
        best_s = minimize(cost_snap, best_s, method="Nelder-Mead", options={"initial_simplex": simplex, "xatol": 0.015, "fatol": 1e-5, "maxiter": 300}).x
    p_snap = np.r_[0.25, 0.50, 0.75, X0[3:] * np.exp(best_s * 0.25)]
    print("Snapped (1/4, 1/2, 3/4) -> soft Dice =", f"{score_fit(p_snap, masks_fit, True):.4f}, hard =", f"{score_fit(p_snap, masks_fit, False):.4f}")
    for k, v in zip(PARAMS, p_snap):
        print(f"  {k:8s} = {v:.4f}")

    def cost_free(u):
        p = np.r_[0.25, 0.50, 0.75, p_snap[3:]] * np.exp(u * 0.15)
        d1, d2, d3, m, o, r, ra = p
        if not (0.12 < d1 < d2 - 0.12 < d3 - 0.24 < 0.88):
            return 10.0
        if min(m, o, r, ra) < 0.002 or max(m, o, r, ra) > 0.06:
            return 10.0
        return -score_fit(p, masks_fit, soft=True)

    best_f = np.zeros(len(PARAMS))
    simplex = np.vstack([best_f, best_f + np.eye(len(PARAMS))])
    best_f = minimize(cost_free, best_f, method="Nelder-Mead", options={"initial_simplex": simplex, "xatol": 0.015, "fatol": 1e-5, "maxiter": 300}).x
    p_free = np.r_[0.25, 0.50, 0.75, p_snap[3:]] * np.exp(best_f * 0.15)
    print("Free cuts + margins -> soft Dice =", f"{score_fit(p_free, masks_fit, True):.4f}, hard =", f"{score_fit(p_free, masks_fit, False):.4f}")
    for k, v in zip(PARAMS, p_free):
        print(f"  {k:8s} = {v:.4f}")

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "fit_result.json").write_text(json.dumps({
        "snapped": dict(zip(PARAMS, map(float, p_snap))),
        "free": dict(zip(PARAMS, map(float, p_free))),
    }, indent=2))


if __name__ == "__main__":
    main()
