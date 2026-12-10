"""Fit one pinhole camera per product photo to the 3D model, for the layover check.

Unlike fit.py (one free homography per face) a single camera (rotation, position, focal length,
principal point) has to explain every visible face at once, so box proportions and cut positions are
tested together. For the mid-turn photo the turned corner's angle is also solved.

Writes fit-out/bubbloid/cameras.json for render.gen.ts.
"""
import itertools
import json

import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

from model import Model, boundaries, S_CARL
from rectify import OUT, PHOTOS

M = Model(S_CARL, 0.0)
HALF = np.array(M.half, float)
RADIUS = M.R

# Rough pixel picks on the 3x enlargement: the vertex where the three visible faces meet ("near"),
# its three neighbours along the box edges, and the far corners of two or three faces.
# Keys of the far corners name the two neighbours whose face they close.
PICKS = {
    "pm-1": dict(near=(1128, 759), a=(109, 356), b=(1134, 1892), c=(1812, 360), ab=(197, 1425), bc=(1766, 1424)),
    "pm-2": dict(near=(719, 745), a=(103, 325), b=(1819, 366), c=(724, 1879), ac=(150, 1440), bc=(1762, 1631)),
    "museum-01": dict(near=(650, 603), a=(72, 292), b=(978, 268), c=(630, 1043),
                      ab=(425, 10), ac=(112, 745), bc=(895, 715)),
}


def refined_picks():
    """Replace the shop photos' rough picks by the per-face groove fits' corners (fit_stickers.py)."""
    faces = json.loads((OUT / "corners.json").read_text())
    where = {  # pick -> (face fit, corner index in TL TR BR BL order)
        "pm-1": dict(near=[("white", 1), ("blue", 1)], a=[("white", 0)], b=[("white", 2), ("blue", 0)],
                     c=[("blue", 2)], ab=[("white", 3)], bc=[("blue", 3)]),
        "pm-2": dict(near=[("yellow", 0), ("green", 2)], a=[("green", 1)], b=[("yellow", 1)],
                     c=[("yellow", 3), ("green", 3)], ac=[("green", 0)], bc=[("yellow", 2)]),
    }
    for name, picks in where.items():
        PICKS[name] = {k: tuple(np.mean([faces[f"{name} {f}"][i] for f, i in v], axis=0)) for k, v in picks.items()}


def project(p, X):
    rvec, t, logf, c = p[:3], p[3:6], p[6], p[7:9]
    R = cv2.Rodrigues(rvec)[0]
    Y = X @ R.T + t
    return np.exp(logf) * Y[:, :2] / Y[:, 2:] + c


def hypotheses():
    """Every way to put the three picked edges on the box."""
    for sign in itertools.product((1, -1), repeat=3):
        for axes in itertools.permutations(range(3)):
            near = np.array(sign) * HALF
            pts = {"near": near}
            for key, ax in zip("abc", axes):
                q = near.copy()
                q[ax] = -q[ax]
                pts[key] = q
            for x, y in itertools.combinations("abc", 2):
                pts[x + y] = pts[x] + pts[y] - near
            yield pts


def look_at(eye, f, centre):
    z = -eye / np.linalg.norm(eye)
    x = np.cross(z, (0, 1, 0))
    x /= np.linalg.norm(x)
    R = np.stack([x, np.cross(z, x), z])
    return np.r_[cv2.Rodrigues(R)[0].ravel(), -R @ eye, np.log(f), centre]


def fit_points(X, uv, size):
    centre = np.array(size) / 2

    def res(p):
        return np.r_[(project(p, X) - uv).ravel(), (p[7:9] - centre) / 8]

    best = None
    views = [np.array(v, float) for v in itertools.product((1, -1), repeat=3)]
    for view in views:
        dist = 40.0
        spread = np.linalg.norm(uv - uv.mean(0), axis=1).max()
        p0 = look_at(view / np.sqrt(3) * dist, spread * dist / np.linalg.norm(HALF), centre)
        sol = least_squares(res, p0, x_scale=[.3, .3, .3, 1, 1, 5, .2, 50, 50], max_nfev=150)
        if best is None or sol.cost < best.cost:
            best = sol
    return best


def face_cuts(ppu=110, rim=0.14):
    """Cut-line points on all six faces: (points, face normals)."""
    pts, nrm = [], []
    for axis in range(3):
        for sign in (1, -1):
            X, shape = M.face_points(axis, sign, ppu)
            sig, _, _ = M.signatures(X)
            e = boundaries(sig, shape).ravel()
            P = X[e][::3]
            others = [a for a in range(3) if a != axis]
            keep = np.all(np.abs(P[:, others]) < HALF[others] - rim, axis=1)
            P = P[keep]
            P[:, axis] = sign * HALF[axis]
            n = np.zeros(3)
            n[axis] = sign
            pts.append(P)
            nrm.append(np.tile(n, (len(P), 1)))
    return np.vstack(pts), np.vstack(nrm)


def photo(name):
    img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    big = cv2.resize(img, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    sticker = (big.max(axis=2) > 112).astype(np.uint8)
    sticker = cv2.morphologyEx(sticker, cv2.MORPH_OPEN, np.ones((3, 3)))
    return big, cv2.distanceTransform(1 - sticker, cv2.DIST_L2, 5).astype(float)


def eye_of(p):
    R = cv2.Rodrigues(p[:3])[0]
    return -R.T @ p[3:6]


def visible(p, P, N):
    return ((eye_of(p) - P) * N).sum(1) > 0


def at(dt, q):
    return map_coordinates(dt, [q[:, 1], q[:, 0]], order=1, mode="constant", cval=0.0)


def refine(p, dt, P, N, X, uv, cap):
    vis = visible(p, P, N)
    P = P[vis]

    def res(q, c):
        short = (c - np.minimum(at(dt, project(q, P)), c)) / c
        return np.r_[short, (project(q, X) - uv).ravel() / 60]

    for c in (cap * 2.2, cap * 1.5, cap, cap):
        p = least_squares(res, p, args=(c,), loss="soft_l1", f_scale=0.3, diff_step=1e-4,
                          x_scale=[.02, .02, .02, .1, .1, .6, .02, 6, 6], max_nfev=200).x
    d = at(dt, project(p, P))
    return p, float(np.mean(d > 1.0)), float(np.mean((cap - np.minimum(d, cap)) / cap))


def solve(name, picks, cuts):
    big, dt = photo(name)
    size = (big.shape[1], big.shape[0])
    cap = 20.0 if name.startswith("pm") else 9.0
    scored = []
    for pts in hypotheses():
        X = np.array([pts[k] for k in picks])
        uv = np.array(list(picks.values()), float)
        sol = fit_points(X, uv, size)
        scored.append((sol.cost, sol.x, X, uv))
    scored.sort(key=lambda s: s[0])
    best_cost = scored[0][0]
    # Equal-cost hypotheses are the box's own symmetries; keep distinct ones of similar cost and
    # let the grooves decide between them.
    tried, results = [], []
    for cost, p, X, uv in scored:
        if cost > best_cost * 4 + 200 or len(results) >= 4:
            break
        lengths = tuple(np.round(np.linalg.norm(X[1:4] - X[0], axis=1), 3))
        if lengths in tried:
            continue
        tried.append(lengths)
        q, on, score = refine(p, dt, *cuts, X, uv, cap)
        results.append((score, on, cost, q, X, uv, lengths))
        print(f"  {name}: edges a,b,c = {lengths}  corner rms {np.sqrt(2 * cost / len(uv)):.1f}px"
              f"  grooves {on:.3f}  cost {score:.3f}")
    results.sort(key=lambda r: r[0])
    score, on, cost, p, X, uv, lengths = results[0]
    rms = float(np.sqrt(((project(p, X) - uv) ** 2).sum(1).mean()))
    print(f"{name}: f={np.exp(p[6]):.0f}  on groove {on:.3f}  corner rms {rms:.1f}px  near vertex {X[0].round(2)}")
    return dict(p=p, size=size, near=X[0], on=on, rms=rms, dt=dt, cap=cap)


def rotation(axis, angle):
    return cv2.Rodrigues(np.asarray(axis, float) / np.linalg.norm(axis) * angle)[0]


def solve_turn(cam, cuts):
    """museum-02 is museum-01 with its nearest corner partly turned: find how far."""
    big, dt = photo("museum-02")
    P, N = cuts
    p, near = cam["p"], cam["near"]
    sign = np.sign(near)
    origin = np.array([sign[0] / 2, 0, sign[2] / 2])
    ball = np.linalg.norm(P - near, axis=1) < RADIUS - 0.12
    mP, mN = P[ball], N[ball]
    cap = cam["cap"]

    def score(theta, q):
        R = rotation(sign, theta)
        X = (mP - origin) @ R.T + origin
        vis = visible(q, X, mN @ R.T)
        d = at(dt, project(q, X[vis]))
        return float(np.mean(np.minimum(d, cap) / cap)), float(np.mean(d > 1.0))

    grid = np.radians(np.arange(2, 119, 1.0))
    scores = [score(t, p)[0] for t in grid]
    theta = grid[int(np.argmax(scores))]
    second = max(s for t, s in zip(grid, scores) if abs(t - theta) > np.radians(8))

    # Refine the camera on the standing part, then the angle again.
    still = ~(np.linalg.norm(P - near, axis=1) < RADIUS + 0.1)
    vis = visible(p, P[still], N[still])
    S = P[still][vis]

    def res(q, c):
        return (c - np.minimum(at(dt, project(q, S)), c)) / c

    q = least_squares(res, p, args=(cap,), loss="soft_l1", f_scale=0.3, diff_step=1e-4,
                      x_scale=[.02, .02, .02, .1, .1, .6, .02, 6, 6], max_nfev=100).x
    fine = theta + np.radians(np.arange(-3, 3.01, 0.25))
    theta = fine[int(np.argmax([score(t, q)[0] for t in fine]))]
    s, on = score(theta, q)
    print(f"museum-02: turned {np.degrees(theta):.1f} deg about corner {sign.astype(int)}"
          f"  groove score {s:.3f} (best other angle {second:.3f}), on groove {on:.3f}")
    return q, float(theta), sign


# Face colours of the app (RGB, as in src/bubbloid/config.ts) by outward normal.
APP = {(0, 1, 0): "#f4f4f1", (0, -1, 0): "#ffd21f", (0, 0, 1): "#10a64e",
       (0, 0, -1): "#1c86e0", (1, 0, 0): "#d51c2f", (-1, 0, 0): "#ff7417"}


def colour_name(photo_bgr, p, normal):
    """The sticker colour the photo shows on the face with outward normal `normal` (None if hidden)."""
    axis = int(np.argmax(np.abs(normal)))
    if (eye_of(p)[axis] - normal[axis] * HALF[axis]) * normal[axis] <= 0:
        return None
    rng = np.random.default_rng(0)
    X = (rng.random((4000, 3)) * 2 - 1) * (HALF - 0.4)
    X[:, axis] = normal[axis] * HALF[axis]
    q = np.round(project(p, X)).astype(int)
    q = q[(q[:, 0] >= 0) & (q[:, 1] >= 0) & (q[:, 0] < photo_bgr.shape[1]) & (q[:, 1] < photo_bgr.shape[0])]
    px = photo_bgr[q[:, 1], q[:, 0]]
    px = px[px.max(axis=1) > 112]
    h, s, v = cv2.cvtColor(np.median(px, axis=0).astype(np.uint8)[None, None], cv2.COLOR_BGR2HSV)[0, 0]
    if s < 70:
        return "white"
    for name, top in (("red", 6), ("orange", 19), ("yellow", 38), ("green", 86), ("blue", 130), ("red", 181)):
        if h < top:
            return name


def match_colours(name, cam, p, sign=None):
    """The box looks the same after 8 rotations: pick the one whose face colours are the photo's.

    Returns the rotated camera, turning corner and the colour replacements the renderer must make (the
    museum's prototype is stickered in another arrangement than the shop puzzle the app copies)."""
    named = {"#f4f4f1": "white", "#ffd21f": "yellow", "#10a64e": "green",
             "#1c86e0": "blue", "#d51c2f": "red", "#ff7417": "orange"}
    big = photo(name)[0]
    seen = {n: colour_name(big, p, n) for n in APP}
    seen = {n: c for n, c in seen.items() if c}
    options = []
    for perm in itertools.permutations(range(3)):
        for s in itertools.product((1, -1), repeat=3):
            Q = np.zeros((3, 3))
            Q[range(3), perm] = s
            if np.linalg.det(Q) < 0 or not np.allclose(np.abs(Q) @ HALF, HALF):
                continue
            to = {n: tuple(int(v) for v in Q @ n) for n in seen}
            score = sum(named[APP[to[n]]] == c for n, c in seen.items())
            options.append((score, Q, to))
    score, Q, to = max(options, key=lambda o: o[0])
    swatch = {"white": "#f4f4f1", "yellow": "#ffd21f", "green": "#10a64e",
              "blue": "#1c86e0", "red": "#d51c2f", "orange": "#ff7417"}
    recolour = {APP[to[n]]: swatch[c] for n, c in seen.items() if APP[to[n]] != swatch[c]}
    q = p.copy()
    q[:3] = cv2.Rodrigues(cv2.Rodrigues(p[:3])[0] @ Q.T)[0].ravel()
    print(f"{name}: faces {sorted(seen.values())}, {score} of {len(seen)} in the app's arrangement")
    return q, None if sign is None else Q @ sign, recolour


def turn_branch(p, near, sign, theta, recolour):
    """The turned block's cut lines repeat every 120 degrees, so the grooves fix the angle only up to
    that; its sticker colours decide which of the three it is. Compares hues over the visible block."""
    big = photo("museum-02")[0]
    hsv = cv2.cvtColor(big, cv2.COLOR_BGR2HSV)
    origin = np.array([sign[0] / 2, 0, sign[2] / 2])
    rng = np.random.default_rng(1)
    X, N = [], []
    for axis in range(3):
        n = np.zeros(3)
        n[axis] = np.sign(near[axis])
        Q = (rng.random((3000, 3)) * 2 - 1) * HALF
        Q[:, axis] = near[axis]
        Q = Q[np.linalg.norm(Q - near, axis=1) < RADIUS - 0.5]
        X.append(Q)
        N.append(np.tile(n, (len(Q), 1)))
    X, N = np.vstack(X), np.vstack(N)

    def hue(code):
        rgb = np.array([[[int(code[k:k + 2], 16) for k in (1, 3, 5)]]], np.uint8)
        return float(cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)[0, 0, 0])

    app = np.array([hue(recolour.get(c, c)) for c in (APP[tuple(int(v) for v in n)] for n in N)])

    def cost(angle):
        R = rotation(sign, angle)
        Y = (X - origin) @ R.T + origin
        vis = visible(p, Y, N @ R.T)
        q = np.round(project(p, Y[vis])).astype(int)
        inside = (q >= 0).all(1) & (q[:, 0] < big.shape[1]) & (q[:, 1] < big.shape[0])
        px = hsv[q[inside, 1], q[inside, 0]]
        lit = (px[:, 2] > 112) & (px[:, 1] > 60)
        d = np.abs(px[lit, 0].astype(float) - app[vis][inside][lit])
        return float(np.mean(np.minimum(d, 180 - d)))

    options = [theta + k * 2 * np.pi / 3 for k in (-1, 0, 1)]
    costs = [cost(a) for a in options]
    best = options[int(np.argmin(costs))]
    print("turned block hue error by angle:",
          ", ".join(f"{np.degrees(a):.0f} deg: {c:.1f}" for a, c in zip(options, costs)))
    return best


def entry(name, p, size, extra=None):
    R = cv2.Rodrigues(p[:3])[0]
    return dict(name=name, width=size[0], height=size[1], R=R.ravel().tolist(), t=p[3:6].tolist(),
                f=float(np.exp(p[6])), c=p[7:9].tolist(), turn=None, **(extra or {}))


if __name__ == "__main__":
    refined_picks()
    cuts = face_cuts()
    cams = {name: solve(name, picks, cuts) for name, picks in PICKS.items()}
    out = []
    for n, c in cams.items():
        q, _, recolour = match_colours(n, c, c["p"])
        out.append(entry(n, q, c["size"]) | dict(recolour=recolour))
    p, theta, sign = solve_turn(cams["museum-01"], cuts)
    _, _, recolour = match_colours("museum-01", cams["museum-01"], cams["museum-01"]["p"])
    q, turned, _ = match_colours("museum-01", cams["museum-01"], p, sign)
    e = entry("museum-02", q, cams["museum-01"]["size"]) | dict(recolour=recolour)
    near = turned * np.abs(HALF)
    theta = turn_branch(q, near, np.round(turned), theta, recolour)
    e["turn"] = dict(sign=np.round(turned).astype(int).tolist(), angle=float(theta))
    out.append(e)
    (OUT / "cameras.json").write_text(json.dumps(out, indent=1))
