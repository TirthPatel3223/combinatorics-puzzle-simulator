"""Lays the app's final meshes of the stickerless Dual Octahedron over pictures of the real one.
  npx vitest run -c tools/octahedra/vitest.config.ts dual_mesh     (writes <OCTA_OUT>/mesh-dual.json)
  PYTHONUTF8=1 python tools/octahedra/dual_fit.py                  (first camera of every photo)
  PYTHONUTF8=1 python tools/octahedra/dual_layover.py              -> <OCTA_OUT>/layover/<photo>.png, layover.json
Only the camera is fitted here; the app's mesh, and the two with cuts 10% off, each get their own best one.

Tiles: every cap of the model against the patch of the photo it lies on. The patches are cut out of the photo
by a watershed on its own gradient; the model only gives one dot to start each from (its innermost point), so
their outlines are the photo's. Dice, weighted by area, per family of pieces.
Lines: Dice of the model's outlines and the photo's lines, both thickened to 7 px of a 700 px crop.
Colour: share of caps whose patch in the photo has the colour of the cap."""
import os, sys, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dual_common import *
from dual_fit import STEP, TAU, nelder, OUT

CUTS = dict(right=1.0, wide=1.1, deep=0.9)

def flat_cap(at, n):
    """The cap's outline: hull of its mesh, laid into the face it covers, wound anticlockwise from outside."""
    n = np.array(n, float); P = np.array(at); P = P - np.outer(P @ n - 1, n) / (n @ n)
    u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u); w /= np.linalg.norm(w)
    h = cv2.convexHull(np.stack([P @ u, P @ w], 1).astype(np.float32), returnPoints=False, clockwise=False)[:, 0]
    q = P[h]
    if np.cross(q[1] - q[0], q[2] - q[1]) @ n < 0: q = q[::-1]
    return q

def core_faces(tri, smallest=.004):
    """The flat faces of a core's mesh (its bevel strips left out), wound anticlockwise from outside."""
    groups = {}
    for t in tri:
        n = np.cross(t[1] - t[0], t[2] - t[0]); a = np.linalg.norm(n)
        if a < 1e-9: continue
        n = n / a; groups.setdefault(tuple(np.round([*n, n @ t[0]], 2) + 0.0), []).append(t)
    out = []
    for key, ts in groups.items():
        n = np.array(key[:3]); n /= np.linalg.norm(n); P = np.concatenate(ts)
        u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u)
        flat = np.stack([P @ u, P @ w], 1).astype(np.float32); h = cv2.convexHull(flat, returnPoints=False, clockwise=False)[:, 0]
        if len(h) < 3 or cv2.contourArea(flat[h]) < smallest: continue
        q = P[h]
        if np.cross(q[1] - q[0], q[2] - q[1]) @ n < 0: q = q[::-1]
        out.append(q)
    return out

def scene(mesh, cut, turn):
    """-> [(label, face, polygon)], info per cap label: (face, family). Label 1 is the pale plastic."""
    faces, info, label = [], {}, 1
    for p in mesh['pieces']:
        M = np.eye(3); c = np.array(p['centre'])
        if turn and c @ np.array(CORNER_AT[turn['axis']], float) > cut: M = rotation(CORNER_AT[turn['axis']], turn['degrees'])
        for cap in p['caps']:
            label += 1; info[label] = (cap['face'], p['family'])
            faces.append((label, cap['face'], flat_cap(cap['at'], mesh['faces'][cap['face']]['n']) @ M.T))
        # Unturned, the plastic under the caps is only ever seen down the gaps: left out.
        if turn: faces += [(1, None, q @ M.T) for q in core_faces(np.array(p['core']).reshape(-1, 3, 3))]
    return faces, info

def bgr(c): return (c & 255, c >> 8 & 255, c >> 16 & 255)
def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
def thick(m, r=3): return cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)) > 0

def patches(img, lab, region):
    """Watershed of the photo from one dot inside every region of the render; 1 is what lies outside."""
    marks = np.zeros(lab.shape, np.int32); marks[~region] = 1; ids = {}
    def dot(m, key):
        if np.count_nonzero(m) < 60: return
        d = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5); y, x = np.unravel_index(d.argmax(), d.shape)
        ids[key] = len(ids) + 2; cv2.circle(marks, (int(x), int(y)), min(3, max(1, int(d.max()) - 1)), ids[key], -1)
    for l in np.unique(lab):
        if l > 1: dot(lab == l, l)
    n, comp = cv2.connectedComponents((lab == 1).astype(np.uint8))
    for i in range(1, n): dot(comp == i, -i)
    cv2.watershed(cv2.bilateralFilter(img, 5, 30, 3), marks)
    return marks, ids

def refit(faces, img_dt, ys, xs, shape, cam):
    def parts(x):
        c = x.copy(); c[6] = max(1e-3, abs(c[6])); b = boundaries(zbuffer(faces, c, shape)[0])
        if b.sum() < 100: return 2 * TAU
        dm = np.minimum(cv2.distanceTransform((~b).astype(np.uint8), cv2.DIST_L2, 5), TAU)
        return float(img_dt[b].mean()) + float(dm[ys, xs].mean()) + 2 * max(0, abs(x[7]) - .3) + 2 * max(0, abs(x[8]) - .3) + 4 * max(0, abs(x[6]) - .3)
    return nelder(parts, np.array(cam, float), STEP[:9], 2, 450)

def job(name):
    p, img, picks = load(name); data = json.load(open(f'{OUT}/mesh-dual.json')); shape = img.shape[:2]
    start = json.load(open(f'{OUT}/fit.json'))[name]['cam']; corner_cam, _ = camera_from_picks(picks)
    region = inside(corner_cam, shape, -4, p.get('turn'))
    edges = photo_edges(img) & region
    keep = np.ones(shape, bool)   # the maker's logo is not modelled
    H, W = cv2.imread('dev-assets/octa6/' + p['file']).shape[:2]; c = p['crop']; x0, y0 = int(c[0] * W), int(c[1] * H); s = WIDTH / (int(c[2] * W) - x0)
    for x, y, r in p.get('ignore', []):
        cv2.circle(disc := keep.astype(np.uint8), (int((x - x0) * s), int((y - y0) * s)), int(r * s), 0, -1); keep = disc > 0
    edges &= keep
    dt = np.minimum(cv2.distanceTransform((~edges).astype(np.uint8), cv2.DIST_L2, 5), TAU); ys, xs = np.nonzero(edges & inside(corner_cam, shape, 6, p.get('turn')))
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    res = {}; pics = {}
    for which, f in CUTS.items():
        mesh = data[which]; faces, info = scene(mesh, data['cut'] * f, p.get('turn'))
        cam = refit(faces, dt, ys, xs, shape, start); lab, _ = zbuffer(faces, cam, shape)
        lines = boundaries(lab) & keep
        score = dict(lines=round(dice(thick(lines) & region, thick(edges) & region), 3))
        fam = {}; seen_caps = []; marks, ids = patches(img, lab, region)
        for l, (face, family) in info.items():
            m = (lab == l) & keep
            area = np.count_nonzero(m)
            if area < 250: continue   # caps turned almost edge-on
            # The watershed line itself is half of this patch.
            comp = thick(marks == ids[l], 1) & keep if l in ids else np.zeros(shape, bool)
            fam.setdefault(family, []).append((dice(m, comp), area))
            core = cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            if core.sum() > 30: seen_caps.append((face, np.median(hsv[core], 0)))
        total = [x for v in fam.values() for x in v]
        score['tiles'] = round(sum(d * a for d, a in total) / sum(a for _, a in total), 3)
        score['families'] = {k: round(sum(d * a for d, a in v) / sum(a for _, a in v), 3) for k, v in sorted(fam.items())}
        score['caps'] = len(total)
        # Colour: the face whose typical patch colour (over the whole photo) is nearest.
        typical = {face: np.median([c for g, c in seen_caps if g == face], 0) for face in {g for g, _ in seen_caps}}
        weigh = np.array([.6, 1.5, 1.5])
        score['colour'] = round(np.mean([min(typical, key=lambda g: np.linalg.norm((typical[g] - c) * weigh)) == face for face, c in seen_caps]), 3)
        score['typical'] = {mesh['faces'][g]['key']: [int(v) for v in cv2.cvtColor(np.uint8([[typical[g]]]), cv2.COLOR_LAB2BGR)[0, 0][::-1]] for g in typical}
        score['cam'] = cam.tolist(); res[which] = score
        ws = img.copy(); ws[marks == -1] = (0, 255, 0)
        draw = np.full(img.shape, 40, np.uint8); draw[lab == 1] = (193, 209, 217)
        for l, (face, _) in info.items(): draw[lab == l] = bgr(mesh['faces'][face]['color'])
        over = img.copy(); over[lines] = (0, 255, 255) if which == 'right' else (0, 255, 0)
        if name == 'dual-shop1': over[lines] = (0, 0, 0)
        blend = cv2.addWeighted(img, .5, draw, .5, 0); blend[lab == 0] = img[lab == 0]
        diff = np.zeros_like(img); A, B = thick(edges), thick(lines); diff[A & B] = (220, 220, 220); diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 140, 0)
        pics[which] = np.hstack([img, draw, blend, over, ws, diff])
    os.makedirs(f'{OUT}/layover', exist_ok=True)
    cv2.imwrite(f'{OUT}/layover/{name}.png', pics['right']); cv2.imwrite(f'{OUT}/layover/{name}-perturbed.png', np.vstack([pics['wide'], pics['deep']]))
    return name, res

if __name__ == '__main__':
    names = sys.argv[1:] or list(PHOTOS); path = f'{OUT}/layover/layover.json'
    with ProcessPoolExecutor(min(len(names), int(os.environ.get('OCTA_JOBS', 3)))) as ex:
        res = dict(ex.map(job, names))
    for k, r in res.items():
        for which, s in r.items():
            print(f"{k:12} {which:6} tiles {s['tiles']:.3f} " + ' '.join(f'{a} {b:.3f}' for a, b in s['families'].items()) + f"  lines {s['lines']:.3f}  colour {s['colour']:.3f} ({s['caps']} caps)")
        print(k, 'photo colours', r['right']['typical'])
    old = json.load(open(path)) if os.path.exists(path) else {}
    json.dump({**old, **res}, open(path, 'w'), indent=1)
