"""Can the model reproduce a photo of the shape-shifted puzzle?

For each photo, every state up to two moves from solved is rendered in perspective from many camera
angles and compared pixel by pixel by colour class (background, black plastic, six sticker colours).
The best candidates are then refined. A real match needs the right pieces to have moved the right
way, so it tests the turning geometry, not just the solved pattern.

Run from the repo root: python -I tools/duoaxis/shape_match.py [photo ...]
Writes fit-out/duoaxis/shape_<photo>.png (photo | best render | 50/50) and shape_match.json.
"""
import json
import os
import sys
import time

import cv2
import numpy as np
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation

PHOTOS = "dev-assets/duoaxis/photos"
OUT = "fit-out/duoaxis"
DEFAULT = ["zii_06.jpg", "cubein_Mf8-AJ-Duo-Axis-Cube-1.jpg", "zii_04.jpg"]

# Colour classes.
BG, BLACK, WHITE, YELLOW, ORANGE, RED, GREEN, BLUE = range(8)
CLASS_OF_FACE = {"U": WHITE, "D": YELLOW, "L": ORANGE, "R": RED, "F": GREEN, "B": BLUE}
PREVIEW = np.array(
    [(236, 232, 236), (30, 27, 26), (245, 245, 242), (31, 210, 255), (19, 106, 255), (44, 20, 208),
     (79, 169, 17), (214, 87, 21)],
    np.uint8,
)


def classify(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = [hsv[:, :, i].astype(int) for i in range(3)]
    out = np.full(h.shape, BLACK, np.uint8)
    out[(v >= 110) & (s < 70)] = WHITE
    colour = (v >= 80) & (s >= 70)
    out[colour & ((h < 6) | (h >= 165))] = RED
    out[colour & (h >= 6) & (h < 17)] = ORANGE
    out[colour & (h >= 17) & (h < 40)] = YELLOW
    out[colour & (h >= 40) & (h < 95)] = GREEN
    out[colour & (h >= 95) & (h < 140)] = BLUE
    # Background: pale pixels connected to the image border (stickers are ringed by black plastic).
    pale = ((v > 170) & (s < 45)).astype(np.uint8)
    n, labels = cv2.connectedComponents(pale, connectivity=4)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    out[np.isin(labels, border[border != 0])] = BG
    return out


class Model:
    def __init__(self, mesh):
        verts, polys, normals, kinds, owner = [], [], [], [], []
        for i, piece in enumerate(mesh["pieces"]):
            for face in piece["faces"]:
                polys.append((len(verts), len(verts) + len(face["verts"])))
                verts.extend(face["verts"])
                normals.append(face["n"])
                kinds.append(BLACK)
                owner.append(i)
            for st in piece["stickers"]:
                polys.append((len(verts), len(verts) + len(st["outline"])))
                verts.extend(st["outline"])
                normals.append(st["normal"])
                kinds.append(CLASS_OF_FACE[st["face"]])
                owner.append(i)
        self.verts = np.array(verts)
        self.polys = polys
        self.normals = np.array(normals)
        self.kinds = np.array(kinds)
        self.owner = np.array(owner)
        self.first = np.array([p[0] for p in polys])
        self.rot = np.array(mesh["rotations"]).reshape(-1, 3, 3)
        self.mech = np.array(mesh["mech"])
        self.centroid = np.array([np.mean([v for f in p["faces"] for v in f["verts"]], axis=0) for p in mesh["pieces"]])
        self.split = [p["splitAxis"] for p in mesh["pieces"]]
        self.half = [p["half"] for p in mesh["pieces"]]

    def posed(self, orient):
        r = self.rot[orient]
        verts = np.einsum("vij,vj->vi", r[self.owner].repeat([b - a for a, b in self.polys], axis=0), self.verts)
        normals = np.einsum("pij,pj->pi", r[self.owner], self.normals)
        q = np.einsum("nij,nj->ni", r, self.centroid) @ self.mech.T
        cell = np.where(q > 1 / 3, 1, np.where(q < -1 / 3, -1, 0))
        # Split plane of each split piece in its current place: axis, side of the axis.
        axis = np.zeros(len(orient), int)
        side = np.zeros(len(orient))
        outer = np.zeros(len(orient))
        for i, j in enumerate(self.split):
            if j is None:
                continue
            e = self.mech @ r[i] @ self.mech[j]
            axis[i] = int(np.argmax(np.abs(e)))
            side[i] = np.sign(q[i, axis[i]])
            outer[i] = 1 if self.half[i] == "outer" else -1
        return verts, normals, cell, axis, side, outer


def render(model, posed, params, shape):
    verts, normals, cell, axis, side, outer = posed
    rot = Rotation.from_rotvec(params[:3]).as_matrix()
    tx, ty, scale, dist = params[3:]
    eye = rot[2] * dist  # camera position in cube coordinates
    q = model.mech @ eye
    camcell = np.where(q > 1 / 3, 1, np.where(q < -1 / 3, -1, 0))
    # Exact painter's order: farthest mechanism cells first, then the farther half within a cell.
    far = np.abs(cell - camcell).sum(axis=1)
    beyond = np.where(side * q[axis] > 2 / 3, 1, -1)
    order_key = far * 10 - outer * beyond
    rank = np.empty(len(order_key), int)
    rank[np.argsort(-order_key, kind="stable")] = np.arange(len(order_key))

    cam = verts @ rot.T
    k = scale * dist / (dist - cam[:, 2])
    pts = np.stack([tx + cam[:, 0] * k, ty - cam[:, 1] * k], 1)
    visible = np.einsum("pi,pi->p", normals, eye[None, :] - verts[model.first]) > 0
    idx = np.nonzero(visible)[0]
    # Within a piece, plastic first and stickers on top.
    idx = idx[np.lexsort((model.kinds[idx] != BLACK, rank[model.owner[idx]]))]
    img = np.zeros(shape, np.uint8)
    ipts = np.round(pts * 16).astype(np.int32)
    for p in idx:
        a, b = model.polys[p]
        cv2.fillConvexPoly(img, ipts[a:b], int(model.kinds[p]), 8, 4)
    return img


def agreement(photo, img):
    union = (photo != BG) | (img != BG)
    return float(((photo == img) & union).sum()) / max(int(union.sum()), 1)


def small(img, width):
    h = round(img.shape[0] * width / img.shape[1])
    return cv2.resize(img, (width, h), interpolation=cv2.INTER_AREA)


def fit_frame(model, posed, rotvec, target, shape):
    """Scale and place a pose so its outline matches the photo's bounding box."""
    rot = Rotation.from_rotvec(rotvec).as_matrix()
    cam = posed[0] @ rot.T
    dist = 14.0
    k = dist / (dist - cam[:, 2])
    x, y = cam[:, 0] * k, -cam[:, 1] * k
    x0, x1, y0, y1 = target
    scale = np.sqrt((x1 - x0) * (y1 - y0) / ((x.max() - x.min()) * (y.max() - y.min())))
    tx = (x0 + x1) / 2 - scale * (x.max() + x.min()) / 2
    ty = (y0 + y1) / 2 - scale * (y.max() + y.min()) / 2
    return np.array([*rotvec, tx, ty, scale, dist])


def bbox(classes):
    ys, xs = np.nonzero(classes != BG)
    return np.percentile(xs, [0.1, 99.9]).tolist() + np.percentile(ys, [0.1, 99.9]).tolist()


def refine(model, posed, p0, photo, iterations):
    steps = np.array([0.12, 0.12, 0.12, 4.0, 4.0, p0[5] * 0.05, 3.0])
    simplex = np.vstack([p0, p0 + np.diag(steps)])

    def loss(p):
        if not 7 < p[6] < 60 or p[5] <= 0:
            return 1.0
        return 1.0 - agreement(photo, render(model, posed, p, photo.shape))

    res = minimize(loss, p0, method="Nelder-Mead",
                   options={"initial_simplex": simplex, "maxiter": iterations, "xatol": 1e-3, "fatol": 1e-5})
    return res.x, 1.0 - res.fun


def main():
    mesh = json.load(open(os.path.join(OUT, "mesh.json")))
    model = Model(mesh)
    states = mesh["states"]
    posed = [model.posed(s["orient"]) for s in states]
    rotations = Rotation.random(1500, random_state=7).as_rotvec()
    results = {}
    result_path = os.path.join(OUT, "shape_match.json")
    if os.path.exists(result_path):
        results = json.load(open(result_path))

    for name in sys.argv[1:] or DEFAULT:
        start = time.time()
        full = cv2.imread(os.path.join(PHOTOS, name))
        # Classify once at working size; nearest keeps classes pure when shrinking further.
        big = classify(small(full, 480))
        low = cv2.resize(big, (120, round(big.shape[0] / 4)), interpolation=cv2.INTER_NEAREST)
        target = bbox(low)

        # Round 1: one-move states at every angle, two-move states at fewer.
        scored = []
        for si, state in enumerate(states):
            moves = 0 if state["name"] == "solved" else len(state["name"].split())
            for rv in rotations[: 1500 if moves < 2 else 400]:
                p = fit_frame(model, posed[si], rv, target, low.shape)
                scored.append((agreement(low, render(model, posed[si], p, low.shape)), si, p))
            scored = sorted(scored, key=lambda t: -t[0])[:400]
        print(name, "round 1 done in %.0f s, best %.3f" % (time.time() - start, scored[0][0]), flush=True)

        # Round 2: refine the best candidates at low size, a few per state.
        mid = cv2.resize(big, (240, round(big.shape[0] / 2)), interpolation=cv2.INTER_NEAREST)
        per_state, second = {}, []
        for score, si, p in scored:
            if per_state.get(si, 0) >= 4:
                continue
            per_state[si] = per_state.get(si, 0) + 1
            p2 = p.copy()
            p2[3:6] *= 2
            x, s = refine(model, posed[si], p2, mid, 220)
            second.append((s, si, x))
        second.sort(key=lambda t: -t[0])

        # Round 3: polish the leaders at full working size.
        third = []
        for s, si, p in second[:12]:
            p3 = p.copy()
            p3[3:6] *= 2
            x, s3 = refine(model, posed[si], p3, big, 600)
            x, s3 = refine(model, posed[si], x, big, 600)
            third.append((s3, si, x))
        third.sort(key=lambda t: -t[0])

        best_score, best_state, best_p = third[0]
        runner = next((s for s, si, _ in third[1:] if si != best_state), 0.0)
        label = states[best_state]["name"]
        print(name, "best", label, "agreement %.3f (next state %.3f), %.0f s" % (best_score, runner, time.time() - start))
        leaders = {}
        for s, si, _ in third:
            leaders.setdefault(states[si]["name"], round(s, 3))
        print(name, "leaders", list(leaders.items())[:5])
        results[name] = {"state": label, "agreement": best_score, "next": runner, "leaders": leaders}
        json.dump(results, open(result_path, "w"), indent=1)

        img = PREVIEW[render(model, posed[best_state], best_p, big.shape)]
        photo = small(full, 480)
        sheet = np.hstack([photo, img, cv2.addWeighted(photo, 0.5, img, 0.5, 0)])
        cv2.putText(sheet, "%s   state: %s   colour-class agreement %.3f" % (name, label, best_score), (8, 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA)
        cv2.imwrite(os.path.join(OUT, "shape_%s.png" % os.path.splitext(name)[0]), sheet)


if __name__ == "__main__":
    main()
