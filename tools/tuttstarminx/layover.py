"""Lays the app's final meshes (export.gen.ts) over photos of the real puzzle.

  python tools/tuttstarminx/camera.py                                    first cameras, from sticker centres
  npx vitest run -c tools/tuttstarminx/vitest.config.ts export
  python tools/tuttstarminx/layover.py                                   -> fit-out/tuttstarminx/layover-<photo>.png, layover.json

Only the camera (pose, distance, focal length, principal point) is refined here. Shape, cuts, borders and
colours are the app's. The two wrong models (cuts 3 % too deep / shallow) get their own best camera too.
Dice compares sticker pixels of the photo (not black, inside the puzzle) with sticker pixels of the model."""
import sys, os, json
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
from camera import project, rodr, AX, OUT
import scheme
SIZE = 1100; PHOTOS = ['cubicle-5', 'cubicle-6', 'c-1', 'c-2', 'cubicle-1']
d = json.load(open(OUT + 'mesh.json')); N = np.array(d['normals']); DI = np.array(d['dist'])
COL = np.array([[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in d['colours']], float)
def outline(P, n):
    P = np.array(P); u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u)
    return P[cv2.convexHull(np.stack([P @ u, P @ w], 1).astype(np.float32), returnPoints=False)[:, 0]]
RIGHT = [dict(face=s['face'], kind=p['kind'] + ('/pentagon' if s['face'] < 12 else '/hexagon'), at=outline(s['at'], N[s['face']])) for p in d['pieces'] for s in p['stickers']]
WRONG = {k: [dict(face=s['face'], kind='any', at=np.array(s['at'])) for s in v] for k, v in d['wrong'].items()}
BODY = [np.array(p['body']) for p in d['pieces']]
def facing(p):
    R = rodr(p[:3]); n = N @ R.T; c = (N * DI[:, None]) @ R.T + p[3:6]; return -(n * c).sum(1) / np.linalg.norm(c, axis=1)
def fill(o, uv, v): cv2.fillPoly(o, [np.round(uv * 16).astype(np.int32)], v, cv2.LINE_AA if isinstance(v, tuple) else cv2.LINE_8, 4)
def body(p, shape):
    o = np.zeros(shape, np.uint8)
    for B in BODY: fill(o, cv2.convexHull(project(B, p).astype(np.float32))[:, 0].astype(float), 1)
    return o
def stickers(st, p, shape, least=0., val=None):
    o = np.zeros(shape, np.uint8); f = facing(p)
    for i, s in enumerate(st):
        if f[s['face']] > least: fill(o, project(s['at'], p), 1 if val is None else val(i, s))
    return o
def picture(p, shape):
    o = np.full((*shape, 3), 255, np.uint8); b = body(p, shape); o[b > 0] = (22, 20, 20); f = facing(p)
    for s in RIGHT:
        if f[s['face']] > 0: fill(o, project(s['at'], p), tuple(float(x) for x in COL[s['face']]))
    return o
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def refine(st, mask, p, least=.25):
    """Gauss-Newton on blurred masks, over the faces that look towards the camera."""
    p = np.array(p, float); step = np.array([1e-3, 1e-3, 1e-3, 2e-3, 2e-3, .3, p[6] * .002, 1., 1.])
    for sig, it in ((4, 10), (2.2, 8), (1.4, 8)):
        lam = 1e-2; keep = None
        def cost(q):
            f = facing(q); reg = np.zeros(mask.shape, np.uint8)
            for i in np.nonzero(f > least)[0]:
                P = np.concatenate([s['at'] for s in RIGHT if s['face'] == i]); fill(reg, cv2.convexHull(project(P, q).astype(np.float32))[:, 0].astype(float), 1)
            return reg
        reg = cv2.dilate(cost(p), np.ones((9, 9), np.uint8)) > 0; T = blur(mask, sig)
        r = lambda q: (blur(stickers(st, q, mask.shape), sig) - T)[reg]
        e = r(p)
        for _ in range(it):
            J = np.stack([(r(p + step * (np.arange(9) == k)) - r(p - step * (np.arange(9) == k))) / 2 for k in range(9)], 1)
            H = J.T @ J; g = J.T @ e
            for _ in range(6):
                q = p - step * np.linalg.solve(H + lam * np.diag(np.diag(H)) + 1e-9 * np.eye(9), g); e2 = r(q)
                if (e2 ** 2).sum() < (e ** 2).sum(): gain = 1 - (e2 ** 2).sum() / (e ** 2).sum(); p, e = q, e2; lam = max(lam / 4, 1e-6); break
                lam *= 5
            else: break
            if gain < 1e-4: break
    return p
def dice(a, b): return float(2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b)))
def iou(a, b): return float(np.count_nonzero(a & b) / max(1, np.count_nonzero(a | b)))
def turn_to_app(k):
    """Rotation from the photo camera's model frame to the app's frame (white on top), from the colour scheme."""
    g = scheme.seen[scheme.done[k]]; glob = scheme.glob; inv = {n: f for f, n in glob.items()}
    y = AX[inv['white']]; z = AX[inv['greenP']]; z = z - y * (z @ y); z /= np.linalg.norm(z); return np.array([np.cross(y, z), y, z]) @ g
if __name__ == '__main__':
    for k in ('cubicle-3', 'cubicle-5', 'cubicle-1', 'c-5', 'c-2', 'cubicle-6', 'c-6', 'c-1'): scheme.merge(k)
    cams = json.load(open(OUT + 'cams.json')); res = {}
    for k in sys.argv[1:] or PHOTOS:
        img = cv2.imread(cams[k]['path']); p = np.array(cams[k]['p']); p[:3] = cv2.Rodrigues(rodr(p[:3]) @ turn_to_app(k).T)[0].ravel()
        if k == 'cubicle-1': img = img[190:590, 385:800]; p[7:9] -= (385, 190)
        s = SIZE / max(img.shape[:2]); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC); p[6:9] *= s
        lit = (img.max(axis=2) > 88).astype(np.uint8); lit = cv2.morphologyEx(lit, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); shape = lit.shape; out = {}
        for name, st in dict(right=RIGHT, **WRONG).items():
            q = refine(st, lit, p); hull = body(q, shape) > 0; f = facing(q); A = (lit > 0) & hull; B = stickers(st, q, shape) > 0
            reg = np.zeros(shape, np.uint8)      # face number + 1 of every pixel, for the faces seen at less than 60 degrees
            for i in np.nonzero(f > .5)[0]:
                P = np.concatenate([b for b in BODY]); P = P[np.abs(P @ N[i] - DI[i]) < 1e-4]; fill(reg, cv2.convexHull(project(P, q).astype(np.float32))[:, 0].astype(float), int(i) + 1)
            sq = reg > 0; o = dict(all=dice(A, B), square=dice(A & sq, B & sq), iou=iou(A & sq, B & sq), p=q.tolist())
            if name == 'right':
                kinds = sorted({s['kind'] for s in st}); lab = np.zeros(shape, np.uint8)
                for s_ in st:
                    if f[s_['face']] > .5: fill(lab, project(s_['at'], q), kinds.index(s_['kind']) + 1)
                _, near = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
                t = np.zeros(near.max() + 1, np.uint8); t[near[lab > 0]] = lab[lab > 0]; near = t[near]
                o['families'] = {n: round(dice(A & sq & (near == i + 1), B & sq & (near == i + 1)), 3) for i, n in enumerate(kinds)}
                # Would wider or narrower stickers fit better? Grow the model's stickers by e mm.
                inn = cv2.distanceTransform(B.astype(np.uint8), cv2.DIST_L2, 5); ou = cv2.distanceTransform((~B).astype(np.uint8), cv2.DIST_L2, 5); sd = np.where(B, -(inn - .5), ou - .5); mm = q[6] / (q[5] - 2.3) * d['mm']
                o['grow'] = {f'{e:+.2f}': round(dice(A & sq, (sd < e * mm) & sq), 4) for e in np.arange(-.3, .61, .1)}; o['px_per_mm'] = mm
                pic = picture(q, shape); line = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(line, cs, -1, (255, 0, 255), 1)
                cv2.imwrite(f'{OUT}layover-{k}.png', np.hstack([img, pic, cv2.addWeighted(img, .5, pic, .5, 0), line]))
            out[name] = o
        res[k] = out; r = out['right']
        print(f"{k:10} Dice all {r['all']:.3f} square {r['square']:.3f} IoU {r['iou']:.3f} | deep {out['deep']['square']:.3f} shallow {out['shallow']['square']:.3f} |", r['families'], '| grow', r['grow'], 'dist', round(r['p'][5] / 2.478, 2), flush=True)
    json.dump(res, open(OUT + 'layover.json', 'w'), indent=1)
