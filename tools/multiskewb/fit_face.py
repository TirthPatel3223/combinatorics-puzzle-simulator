"""Fit the outer face pattern (cut depth, margins, window) to the face-on video frame."""
import sys, os
import numpy as np, cv2

d = sys.argv[1]
white = cv2.imread(os.path.join(d, "face_white.png"), 0)
n, lab, stats, cent = cv2.connectedComponentsWithStats(white, connectivity=4)

# the 13 face stickers: big enough, and on the face (not the finger, not the window)
frame = max(range(1, n), key=lambda i: stats[i][4])
ids = [i for i in range(1, n) if stats[i][4] > 1100 and not (cent[i][0] > 660 and cent[i][1] < 260)]
inside_window = lambda i: i != frame and abs(cent[i][0] - cent[frame][0]) < 80 and abs(cent[i][1] - cent[frame][1]) < 80
ids = [i for i in ids if not inside_window(i)]
print("stickers", len(ids))
target = np.zeros_like(white)
for i in ids:
    m = (lab == i).astype(np.uint8) * 255
    cs, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    if i == frame:
        target |= m
    else:
        cv2.drawContours(target, [c for k, c in enumerate(cs) if hier[0][k][3] < 0], -1, 255, -1)
cv2.imwrite(os.path.join(d, "face_target.png"), target)

S = 4  # sub-pixel factor


def clip(poly, nx, ny, c):
    """keep nx*a + ny*b <= c"""
    out = []
    for k in range(len(poly)):
        p, q = poly[k], poly[(k + 1) % len(poly)]
        fp, fq = nx * p[0] + ny * p[1] - c, nx * q[0] + ny * q[1] - c
        if fp <= 0:
            out.append(p)
        if fp * fq < 0:
            t = fp / (fp - fq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


def cell(a0, a1, b0, b1, me):
    poly = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
    for sa in (1, -1):
        for sb in (1, -1):
            poly = clip(poly, sa, sb, 2 * (1 - me))
    return poly


def rounded_square(w, r, n=10):
    pts = []
    for cx, cy, a0 in ((w - r, w - r, 0), (-(w - r), w - r, 90), (-(w - r), -(w - r), 180), (w - r, -(w - r), 270)):
        for k in range(n + 1):
            t = np.radians(a0 + 90 * k / n)
            pts.append((cx + r * np.cos(t), cy + r * np.sin(t)))
    return pts


def polys(u, m, me, w, wr):
    g = m * np.sqrt(2)
    lo, hi = 1 - u, 1 + u
    out = [cell(-lo + g, lo - g, -lo + g, lo - g, me)]
    for s in (1, -1):
        band = sorted([s * (lo + g), s * (hi - g)])
        out.append(cell(band[0], band[1], -lo + g, lo - g, me))
        out.append(cell(-lo + g, lo - g, band[0], band[1], me))
        for t in (1, -1):
            band2 = sorted([t * (lo + g), t * (hi - g)])
            out.append(cell(band[0], band[1], band2[0], band2[1], me))
        far = sorted([s * (hi + g), s * 3])
        out.append(cell(far[0], far[1], -3, 3, me))
        out.append(cell(-3, 3, far[0], far[1], me))
    return out, rounded_square(w, wr)


def render(p):
    pts = np.array(p[:8], float).reshape(4, 2)
    u, m, me, w, wr = p[8:]
    # face (x, y): top (1,1), right (1,-1), bottom (-1,-1), left (-1,1)
    H = cv2.getPerspectiveTransform(np.float32([(1, 1), (1, -1), (-1, -1), (-1, 1)]), np.float32(pts))
    img = np.zeros((white.shape[0] * S, white.shape[1] * S), np.uint8)

    def draw(poly, val):
        if len(poly) < 3:
            return
        ab = np.array(poly, float)
        xy = np.stack([(ab[:, 0] + ab[:, 1]) / 2, (ab[:, 0] - ab[:, 1]) / 2], 1)
        q = cv2.perspectiveTransform(xy[None].astype(np.float64), H)[0]
        cv2.fillPoly(img, [np.round(((q + 0.5) * S - 0.5) * 16).astype(np.int32)], val, cv2.LINE_8, 4)

    ps, win = polys(u, m, me, w, wr)
    for poly in ps:
        draw(poly, 255)
    draw(win, 0)
    return cv2.resize(img, (white.shape[1], white.shape[0]), interpolation=cv2.INTER_AREA)


tf = target.astype(float) / 255


def loss(p):
    return float(np.abs(render(p).astype(float) / 255 - tf).sum())


# initial corner guess from the screenshot: top, right, bottom, left
p = np.array([376, 4, 832, 384, 420, 782, 17, 420, 0.22, 0.03, 0.04, 0.46, 0.15], float)
step = np.array([6] * 8 + [0.03, 0.008, 0.008, 0.03, 0.04], float)
best = loss(p)
for it in range(400):
    improved = False
    for k in range(len(p)):
        for s in (1, -1):
            q = p.copy()
            q[k] += s * step[k]
            v = loss(q)
            if v < best - 1e-6:
                best, p, improved = v, q, True
                break
    if not improved:
        step *= 0.6
        if step[8] < 0.0004:
            break

r = render(p) > 127
t = target > 127
dice = 2 * (r & t).sum() / (r.sum() + t.sum())
print("corners", np.round(p[:8]).astype(int).reshape(4, 2).tolist())
print("u=%.4f margin=%.4f edge_margin=%.4f window=%.4f window_r=%.4f" % tuple(p[8:]))
print("dice", round(float(dice), 4), "iters", it)
over = cv2.imread(os.path.join(d, "face185.jpg"))[:, :836].copy()
cs, _ = cv2.findContours(r.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(over, cs, -1, (0, 0, 255), 1)
cv2.imwrite(os.path.join(d, "face_fit.png"), over)
