"""Overlay the app's stickers on photos of the real puzzle and score the overlap (Dice).

    npx vitest run -c tools/multiskewb/vitest.config.ts export
    python -I tools/multiskewb/layover.py <photo folder>

The photo folder (not part of the repository) holds:
  pm_012002.1534168745.jpg  puzzlemaster.ca product photo, three faces, solved
  face185.jpg               the face-on frame at 3:05 of youtube.com/watch?v=0u6YsuEowrI
  face_target.png           its 13 face stickers as a mask (written by fit_face.py)

For each photo a pinhole camera (pose and focal length) is solved from points on the cube's outline and
then refined on the shell stickers. The stickers drawn are the app's meshes. Overlays are written to
fit-out/multiskewb/.
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

OUT = "fit-out/multiskewb"
AXES = np.eye(3)


def loops(indices):
    """The outline of a flat or gently curved triangle patch: its boundary edges, joined up."""
    edges = {}
    for k in range(0, len(indices), 3):
        a, b, c = indices[k : k + 3]
        for u, v in ((a, b), (b, c), (c, a)):
            if (v, u) in edges:
                del edges[(v, u)]
            else:
                edges[(u, v)] = True
    after = {u: v for u, v in edges}
    out = []
    while after:
        start, at = after.popitem()
        loop = [start]
        while at != start:
            loop.append(at)
            at = after.pop(at)
        out.append(loop)
    return out


def load():
    stickers = []
    for s in json.load(open(os.path.join(OUT, "stickers.json"))):
        points = np.array(s["points"])
        rings = [points[loop] for loop in loops(s["indices"])]
        centre = points.mean(0)
        if s["layer"] == "shell":
            normal = AXES[np.argmax(np.abs(centre))] * np.sign(centre[np.argmax(np.abs(centre))])
        else:
            normal = centre / np.linalg.norm(centre)
        stickers.append({"layer": s["layer"], "rings": rings, "centre": centre, "normal": normal})
    return stickers


def camera_matrix(f, size):
    return np.array([[f, 0, size[1] / 2], [0, f, size[0] / 2], [0, 0, 1.0]])


def draw(params, stickers, size, layer, scale=4):
    """The visible stickers of one layer, anti-aliased, as a float mask."""
    rvec, tvec, f = params[:3], params[3:6], params[6]
    rot, _ = cv2.Rodrigues(rvec)
    eye = -rot.T @ tvec
    img = np.zeros((size[0] * scale, size[1] * scale), np.uint8)
    for s in stickers:
        if s["layer"] != layer or s["normal"] @ (eye - s["centre"]) <= 0:
            continue
        outlines = []
        for ring in s["rings"]:
            p, _ = cv2.projectPoints(ring, rvec, tvec, camera_matrix(f, size), None)
            outlines.append(np.round(((p[:, 0] + 0.5) * scale - 0.5) * 16).astype(np.int32))
        # filled together, an inner outline is a hole
        cv2.fillPoly(img, outlines, 255, cv2.LINE_8, 4)
    return cv2.resize(img, (size[1], size[0]), interpolation=cv2.INTER_AREA).astype(float) / 255


def window_mask(params, size):
    """The six windows' openings as seen by this camera."""
    rvec, tvec, f = params[:3], params[3:6], params[6]
    rot, _ = cv2.Rodrigues(rvec)
    eye = -rot.T @ tvec
    img = np.zeros(size, np.uint8)
    half = 0.29 * np.sqrt(2)  # the window's corners, from config.ts
    for axis in range(3):
        for sign in (1, -1):
            normal = AXES[axis] * sign
            if normal @ (eye - normal) <= 0:
                continue
            u, v = AXES[(axis + 1) % 3], AXES[(axis + 2) % 3]
            ring = np.array([normal + half * u, normal + half * v, normal - half * u, normal - half * v])
            p, _ = cv2.projectPoints(ring, rvec, tvec, camera_matrix(f, size), None)
            cv2.fillPoly(img, [np.round(p[:, 0]).astype(np.int32)], 1)
    return img.astype(float)


def window_ring(radius=None, n=24):
    """The outline of the front window (a rounded square turned 45°, as in config.ts): on the face, or
    where its wall meets the inside of a shell of the given radius."""
    half, r = 0.29, 0.11
    points = []
    for k, (cx, cy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for a in np.radians(90 * k + np.linspace(0, 90, n)):
            u, v = cx * (half - r) + r * np.cos(a), cy * (half - r) + r * np.sin(a)
            x, y = (u - v) / np.sqrt(2), (u + v) / np.sqrt(2)
            points.append((x, y, 1.0 if radius is None else np.sqrt(radius**2 - x * x - y * y)))
    return np.array(points)


def ball_through_window(photo, params, stickers, size):
    """The ball seen through the front window of the three-face photo, for a range of ball radii.

    A point of the ball is seen if the ray to the camera is inside the window both where it leaves the
    shell's hollow and where it leaves the face. This angled view is what fixes the radius: the radius
    shifts the ball against the window. A head-on view barely changes with it.
    """

    def region(ring):
        p, _ = cv2.projectPoints(ring, params[:3], params[3:6], camera_matrix(params[6], size), None)
        img = np.zeros(size, np.uint8)
        cv2.fillPoly(img, [np.round(p[:, 0]).astype(np.int32)], 1)
        return img

    face = cv2.erode(region(window_ring()), np.ones((7, 7)))
    grey = cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY)
    level, _ = cv2.threshold(grey[face > 0].reshape(-1, 1), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    seen = ((grey > level) * face).astype(float)
    ball = [s for s in stickers if s["layer"] == "ball"]
    # the app's own radius, as its stickers were exported
    own = np.mean([np.linalg.norm(ring, axis=1).mean() for s in ball for ring in s["rings"]])
    for radius in sorted([0.65, 0.70, 0.73, 0.79, 0.82, round(float(own), 2)]):
        k = radius / own
        scaled = [dict(s, rings=[ring * k for ring in s["rings"]], centre=s["centre"] * k) for s in ball]
        shown = draw(params, scaled, size, "ball") * face * region(window_ring(radius + 0.02))
        mark = "  <- the app's" if abs(radius - own) < 0.005 else ""
        print("  ball radius %.2f: seen through the window, Dice %.4f%s" % (radius, dice(shown, seen), mark))


def dice(a, b):
    return 2 * np.minimum(a, b).sum() / (a.sum() + b.sum())


def solve(stickers, size, pixels, cube, target, keep):
    """Pose and focal length: from the corresponding points, then refined on the shell stickers."""
    pixels, cube = np.array(pixels, float), np.array(cube, float)
    best = None
    for f in np.geomspace(0.8, 8, 12) * max(size):
        ok, rvec, tvec = cv2.solvePnP(cube, pixels, camera_matrix(f, size), None, flags=cv2.SOLVEPNP_ITERATIVE)
        if not ok:
            continue
        p, _ = cv2.projectPoints(cube, rvec, tvec, camera_matrix(f, size), None)
        err = np.sqrt(((p[:, 0] - pixels) ** 2).sum(1).mean())
        if best is None or err < best[0]:
            best = (err, np.concatenate([rvec[:, 0], tvec[:, 0], [f]]))
    err, start = best

    def loss(q):
        return np.abs(draw(q, stickers, size, "shell", 2) * keep - target).sum()

    params = start
    step = np.array([0.05, 0.05, 0.05, 0.05, 0.05, 0.4, 0.1 * start[6]])
    for _ in range(3):
        # searched in units of `step`, so that every parameter moves at a sensible rate
        res = minimize(
            lambda x: loss(params + x * step),
            np.zeros(7),
            method="Powell",
            options={"maxiter": 60, "xtol": 1e-3, "ftol": 1e-6},
        )
        params = params + res.x * step
        step *= 0.4
    return err, params


def overlay(path, photo, params, stickers, size):
    img = photo.copy()
    for layer, colour in (("shell", (255, 0, 255)), ("ball", (255, 255, 0))):
        m = (draw(params, stickers, size, layer) > 0.5).astype(np.uint8)
        if layer == "ball":
            m &= window_mask(params, size).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(img, cs, -1, colour, 1)
    cv2.imwrite(path, img)


def main(folder):
    stickers = load()

    # Three faces. The outline's corners, as (pixel, cube point); the cube is drawn with white on its
    # front face (z+), red on the right (x+) and blue on top (y+).
    photo = cv2.imread(os.path.join(folder, "pm_012002.1534168745.jpg"))
    size = photo.shape[:2]
    pixels = [(5, 76), (10, 541), (398, 607), (399, 102), (634, 494), (638, 66), (250, 32)]
    cube = [(-1, 1, 1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (1, -1, -1), (1, 1, -1), (-1, 1, -1)]
    hull = np.zeros(size, np.uint8)
    cv2.fillConvexPoly(hull, cv2.convexHull(np.array(pixels, np.int32)), 1)
    # stickers are bright in at least one channel, the plastic is near black
    target = ((photo.max(2) > 110) & (hull > 0)).astype(float)
    err, params = solve(stickers, size, pixels, cube, target, hull)
    shell = draw(params, stickers, size, "shell") * hull
    inside = window_mask(params, size)
    print(
        "three faces: corner error %.1f px, focal %.0f px, shell stickers Dice %.4f (outside the windows %.4f)"
        % (err, params[6], dice(shell, target), dice(shell * (1 - inside), target * (1 - inside)))
    )
    rot, _ = cv2.Rodrigues(params[:3])
    eye = -rot.T @ params[3:6]
    print("three faces: camera direction", np.round(eye / np.linalg.norm(eye), 3).tolist(), "up", np.round(-rot[1], 3).tolist())
    overlay(os.path.join(OUT, "layover_three.png"), photo, params, stickers, size)
    ball_through_window(photo, params, stickers, size)

    # One face, head on: the four corners of the face.
    photo = cv2.imread(os.path.join(folder, "face185.jpg"))[:, :836]
    size = photo.shape[:2]
    target = cv2.imread(os.path.join(folder, "face_target.png"), 0)[:, :836].astype(float) / 255
    pixels = [(371, 2), (794, 373), (429, 779), (18, 426)]
    cube = [(1, 1, 1), (1, -1, 1), (-1, -1, 1), (-1, 1, 1)]
    face = np.zeros(size, np.uint8)
    cv2.fillConvexPoly(face, np.array(pixels, np.int32), 1)
    err, params = solve(stickers, size, pixels, cube, target, face)
    inside = window_mask(params, size)
    shell = draw(params, stickers, size, "shell") * face
    # The stickers under the window are shaded: split them from the black plastic by Otsu's threshold
    # of the window's own pixels.
    inside = cv2.erode(inside, np.ones((7, 7)))
    grey = cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY)
    level, _ = cv2.threshold(grey[inside > 0].reshape(-1, 1), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    seen = (grey > level) * inside
    ball = draw(params, stickers, size, "ball") * inside
    print(
        "one face: corner error %.1f px, focal %.0f px, shell stickers Dice %.4f, ball in the window Dice %.4f"
        % (err, params[6], dice(shell, target), dice(ball, seen))
    )
    overlay(os.path.join(OUT, "layover_face.png"), photo, params, stickers, size)


if __name__ == "__main__":
    main(sys.argv[1])
