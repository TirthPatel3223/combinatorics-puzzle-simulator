"""Checks a Master Mixup (or the Son-Mum Hybrid) against a photo of one of its faces.

  python -I layover.py <mesh.json> <layout> <face> <photo> <mode> x0,y0,x1,y1,x2,y2,x3,y3 <out.png>

layout  0 | i | ii | iii | vii | hybrid; 0@0.18301 is layout 0 with another T (LimCube 3x3 Mixup Ultimate)
mode    stickers   stickers on dark plastic (compares sticker area: Dice)
        grooves    no stickers (compares the cut lines: share of lines that meet a line)
The four points are the corners of the cube's face in the photo, in the order top left, top right, bottom
right, bottom left as the face is seen; they are refined.

Two separate results:
  1. FIT   a drawing of the layout whose cuts are free is fitted to the photo. Its cuts are a measurement.
           The rim of a real cube is rounded, so a photo cannot set the overall scale: the outermost cut is
           held at its theoretical place and the others are measured against it.
  2. DICE  the finished 3D mesh is laid over the photo with only the camera free, then once more with the
           cuts of the drawing pushed off by +-0.03 so that a wrong model can be told from a right one.
The sheet shows the straightened photo, the 3D model, both mixed, and the photo with the model's outlines.
"""
import json, sys
import cv2
import numpy as np
from scipy.optimize import minimize

R, PAD = 440, 0.06            # pixels across [-1-PAD, 1+PAD]
SC = R / (2 + 2 * PAD)
S3 = 3 ** 0.5
AX = {'U': (0, 2), 'D': (0, 2), 'F': (0, 1), 'B': (0, 1), 'R': (2, 1), 'L': (2, 1)}


def px(a):
    return (np.asarray(a, float) + 1 + PAD) * SC


def cells(layout, c):
    """Rectangles (u0, u1, v0, v1) of one face for the cuts c."""
    if layout == 'hybrid':
        a, b = c
        out = [(su * b if su > 0 else -1, 1 if su > 0 else -b, sv * b if sv > 0 else -1, 1 if sv > 0 else -b) for su in (-1, 1) for sv in (-1, 1)]
        for s in (-1, 1):
            lo, hi = sorted((s * b, s))
            out += [(lo, hi, -b, b), (-b, b, lo, hi)]
        g = [-b, -a, 0, a, b]
        return out + [(g[i], g[i + 1], g[j], g[j + 1]) for i in range(4) for j in range(4)]
    T, C1, C3 = c
    halved, csplit, isplit = layout != '0', layout in ('i', 'iii'), layout in ('i', 'ii')
    out = [(-1 if su < 0 else T, -T if su < 0 else 1, -1 if sv < 0 else T, -T if sv < 0 else 1) for su in (-1, 1) for sv in (-1, 1)]
    cp = [(-T, 0), (0, T)] if csplit else [(-T, T)]
    out += [(*p, *q) for p in cp for q in cp]
    bands = [(T, C1)] + ([(C1, (C1 + C3) / 2), ((C1 + C3) / 2, C3)] if isplit else [(C1, C3)]) + [(C3, 1)]
    for lo, hi in bands:
        for s in (-1, 1):
            r = tuple(sorted((s * lo, s * hi)))
            for m in ([(-T, 0), (0, T)] if halved else [(-T, T)]):
                out += [(*r, *m), (*m, *r)]
    return out


def draw(layout, c, inset, mode, rim=0.0):
    if mode == 'stickers':
        img = np.zeros((R, R), np.float32)
        for u0, u1, v0, v1 in cells(layout, c):
            u0, u1, v0, v1 = u0 + inset + rim * (u0 == -1), u1 - inset - rim * (u1 == 1), v0 + inset + rim * (v0 == -1), v1 - inset - rim * (v1 == 1)
            q = np.round(px([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) * 256).astype(np.int32)
            cv2.fillConvexPoly(img, q, 1.0, cv2.LINE_8, 8)
        return cv2.GaussianBlur(img, (0, 0), 1.0)
    img = np.zeros((R, R), np.float32)
    for u0, u1, v0, v1 in cells(layout, c):
        q = np.round(px([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) * 256).astype(np.int32)
        cv2.polylines(img, [q], True, 1.0, 2, cv2.LINE_8, 8)
    e = int(0.05 * SC + PAD * SC)          # the rim of the cube is not a groove
    img[:e] = img[-e:] = 0
    img[:, :e] = img[:, -e:] = 0
    return np.minimum(1, cv2.GaussianBlur(img, (0, 0), 1.6) * 1.6)


def mesh_face(path, face, mode):
    d = json.load(open(path))
    img = np.zeros((R, R), np.float32)
    au, av = AX[face]
    if mode == 'stickers':
        for p in d['pieces']:
            for s in p['stickers']:
                if s['face'] == face:
                    for t in np.array(s['tris'], float).reshape(-1, 3, 3):
                        cv2.fillConvexPoly(img, np.round(px(t[:, [au, av]]) * 256).astype(np.int32), 1.0, cv2.LINE_8, 8)
        return img
    # Grooves: what is not covered by the top of a body.
    ax = 3 - au - av
    sg = 1 if face in 'URF' else -1
    for p in d['pieces']:
        for t in np.array(p['bodyTris'], float).reshape(-1, 3, 3):
            if (t[:, ax] * sg > 0.999).all():
                cv2.fillConvexPoly(img, np.round(px(t[:, [au, av]]) * 256).astype(np.int32), 1.0, cv2.LINE_8, 8)
    img = 1 - img
    e = int(0.05 * SC + PAD * SC)
    img[:e] = img[-e:] = 0
    img[:, :e] = img[:, -e:] = 0
    return img


SQ = px([[-1, 1], [1, 1], [1, -1], [-1, -1]]).astype(np.float32)   # v up in the drawing, y down in the photo


def main():
    mesh, layout, face, photo, mode, pts, out = sys.argv[1:8]
    layout, _, given = layout.partition('@')
    im = cv2.imread(photo)
    quad = np.array(list(map(float, pts.split(','))), float).reshape(4, 2)
    size = np.sqrt(cv2.contourArea(quad.astype(np.float32)))
    k = 420 / size if size < 420 else min(1.0, 600 / size)
    if k != 1:
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)
        quad *= k
    im = im.astype(np.float32)

    def rect(q, src, flags=cv2.INTER_LINEAR):
        M = cv2.getPerspectiveTransform(SQ, np.asarray(q, np.float32).reshape(4, 2))
        return cv2.warpPerspective(src, M, (R, R), flags=flags | cv2.WARP_INVERSE_MAP)

    first = rect(quad, im)
    inner = first[int(.06 * R):int(.94 * R), int(.06 * R):int(.94 * R)]
    if mode == 'stickers':
        # Sticker colour = the middle of the corner pieces; plastic = the darkest pixels.
        col = np.median(np.concatenate([first[int(a * R):int((a + .1) * R), int(b * R):int((b + .1) * R)].reshape(-1, 3) for a in (.1, .8) for b in (.1, .8)]), 0)
        v = inner.reshape(-1, 3)
        dark = np.median(v[v.sum(1) < np.percentile(v.sum(1), 6)], 0)
        w = col - dark
        soft = np.clip(((im - dark) @ w) / (w @ w), 0, 1)
        soft = cv2.GaussianBlur(soft.astype(np.float32), (0, 0), 0.7)
    else:
        g = cv2.GaussianBlur(cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 0.8)
        ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
        lines = np.maximum(cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, ker), 0)
        rl = rect(quad, lines)
        soft = np.clip(lines / np.percentile(rl, 95), 0, 1)

    e = int(PAD * SC) + 2          # only the face itself: beside it is table or background
    def cost_img(q, model):
        d = rect(q, soft) - model
        return float((d[e:-e, e:-e] ** 2).mean())

    def ok(q):
        return np.abs(np.asarray(q).reshape(4, 2) - quad).max() < 0.09 * np.sqrt(cv2.contourArea(quad.astype(np.float32)))

    T = float(given) if given else 3 * S3 - 5
    a0 = 1 / (1 + 2 * 2 ** .5)
    theory = [a0, 2 * a0] if layout == 'hybrid' else [T, (1 - 2 * T) / S3, (1 + 2 * T) / S3]
    n = len(theory)

    # 1. free cuts
    def f(x):
        q, c, ins, rim = x[:8], [*x[8:7 + n], theory[-1]], x[7 + n], x[8 + n]
        if not ok(q) or not (0 <= ins < .07) or abs(rim) > .06 or np.abs(np.array(c) - theory).max() > .12 or min(np.diff([0, *c, 1])) < .03:
            return 1.0
        return cost_img(q, draw(layout, c, ins, mode, rim))
    x = np.array([*quad.flatten(), *theory[:-1], .035, 0])
    dirs = np.diag([3.0] * 8 + [.02] * (n - 1) + [.01, .01])
    for _ in range(4):
        r = minimize(f, x, method='Powell', options={'direc': dirs, 'xtol': 1e-3, 'ftol': 1e-8, 'maxiter': 60})
        x = r.x
    res = {'photo': photo.replace('\\', '/').split('/')[-1], 'face': face, 'mode': mode,
           'fit_cuts': [round(float(c), 4) for c in x[8:7 + n]], 'theory': [round(c, 4) for c in theory[:-1]]}
    if mode == 'stickers':
        res['fit_border_mm'] = round(float(x[7 + n]) * 33, 2)
    res['fit_cost'] = round(f(x), 4)

    # 2. the finished mesh, camera only
    m = mesh_face(mesh, face, mode)
    ms = cv2.GaussianBlur(m, (0, 0), 1.0) if mode == 'stickers' else np.minimum(1, cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))), (0, 0), 1.6) * 1.6)
    def camera(model, q0):
        q = np.array(q0, float)
        for _ in range(3):
            q = minimize(lambda q: cost_img(q, model) if ok(q) else 1.0, q, method='Powell', options={'direc': np.eye(8) * 3, 'xtol': 1e-3, 'ftol': 1e-8, 'maxiter': 40}).x
        return q
    def score(model, q):
        s = rect(q, soft)[e:-e, e:-e]
        a = model[e:-e, e:-e] > .5
        if mode == 'stickers':
            b = s > .5
            return 2 * (a & b).sum() / (a.sum() + b.sum())
        # Lines: a line counts as met when one of the other picture passes within 1.2 % of the face.
        rim = int(.06 * R)
        a, b = a[rim:-rim, rim:-rim], (s > .45)[rim:-rim, rim:-rim]
        a = cv2.ximgproc.thinning(a.astype(np.uint8) * 255) > 0 if hasattr(cv2, 'ximgproc') else a
        da = cv2.distanceTransform((~a).astype(np.uint8), cv2.DIST_L2, 5)
        db = cv2.distanceTransform((~b).astype(np.uint8), cv2.DIST_L2, 5)
        r = .012 * 2 * SC
        return 2 / (1 / max(1e-6, (db[a] < r).mean()) + 1 / max(1e-6, (da[b] < r).mean()))
    q = camera(ms, x[:8])
    res['score'] = round(float(score(ms, q)), 4)
    res['off_by_0.03'] = []
    for d in (-.03, .03):
        for i in range(n):
            c = list(theory); c[i] += d
            md = draw(layout, c, 1.15 / 33 if mode == 'stickers' else 0, mode)
            res['off_by_0.03'].append(round(float(score(md, camera(md, q))), 4))
    print(json.dumps(res))

    ph = np.clip(rect(q, im, cv2.INTER_CUBIC), 0, 255).astype(np.uint8)
    m8 = cv2.cvtColor((np.clip(m, 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    o = ph.copy()
    cs, _ = cv2.findContours((m > .5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(o, cs, -1, (255, 0, 255), 1)
    sheet = np.hstack([cv2.flip(z, 0) for z in (ph, m8, cv2.addWeighted(ph, .5, m8, .5, 0), o)])
    cv2.imwrite(out, sheet)


main()
