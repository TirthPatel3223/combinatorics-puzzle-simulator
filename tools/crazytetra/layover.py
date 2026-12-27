"""Lays the app's final meshes over the photos: python tools/crazytetra/layover.py [id...]   (after fit.py and mesh.gen.ts)
Writes fit-out/<id>/layover.png (photo, model, model's lines on the photo) and scores.json. Every pixel of the photo gets the nearest of the
colours that the photo shows where the model has a face, plastic or backdrop. Dice of
  faces     every visible face's outside, plastic included on stickerless puzzles, stickers only on the others; all of them together
  stickers  all stickers against plastic and backdrop, and `families` the same for each kind of piece (stickered puzzles)
  lines     share of the grooves and edges that have one in the other picture within 3 of 700 pixels
`wrong_...` is the same puzzle with every cut moved by 0.06 of the distance from the centre to a face."""
import sys, json, os; sys.path.insert(0, 'tools/crazytetra')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
from fit import G, lines_of, residual, SCALE
from lines import N, V, project, rot, seen
from layover_render import mesh_of, render
dice = lambda a, b: round(float(2 * (a & b).sum() / max(1, a.sum() + b.sum())), 3)
SETS = {'aj-double-crazy-pyramid': 'aj', 'calvins-full-function-crazy-tetrahedron': 'ff', **{f'mf8-crazy-tetrahedron-plus-{p}': 'mf8all' for p in 'mercury venus earth mars jupiter saturn uranus neptune'.split()}}
MUSEUM = {'earth': '03706', 'jupiter': '03707', 'mars': '03708', 'mercury': '03709', 'neptune': '03710', 'saturn': '03711', 'uranus': '03712', 'venus': '03713'}
def group():
    out = [np.eye(3)]
    for q in out:
        for v in V[:2]:
            m = Rot.from_rotvec(v * 2 * np.pi / 3).as_matrix() @ q
            if not any(np.abs(m - o).max() < 1e-6 for o in out): out.append(m)
    return out
def settle(tag, cam, size, far, see, ball):
    """The camera moved until the stickers' outlines lie on the photo's; the model stays as it is."""
    rim = lambda on: np.argwhere(on - cv2.erode(on, np.ones((3, 3))))[:, ::-1].astype(float)
    tree = cKDTree(rim(cv2.morphologyEx((see >= 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))))); xy = rim((tag >= 0).astype(np.uint8)); w, h = size
    # Back to the faces' balls: where the line of sight has entered all four.
    f = np.exp(cam[6]) * w; eye = np.array([0, 0, np.exp(cam[5])]); ray = np.c_[(xy[:, 0] - w / 2) / f - cam[3], (h / 2 - xy[:, 1]) / f - cam[4], -np.ones(len(xy))]; M = rot(cam[:3]); t = np.zeros(len(xy))
    for n in N:
        o = eye - M @ n * (1 - ball); A, B, C = (ray ** 2).sum(1), ray @ o, o @ o - ball ** 2; t = np.maximum(t, (-B - np.sqrt(np.maximum(B * B - A * C, 0))) / A)
    P = ((eye + t[:, None] * ray) @ M)[:: max(1, len(xy) // 2500)]; near = cam.copy()
    for cap in (12, 6, 4): near = least_squares(lambda x: np.r_[np.minimum(tree.query(project(P, x, size)[0])[0], cap), 30 * (x[5] - far)], near, x_scale=SCALE, max_nfev=25).x
    return near
def run(args):
    id, k = args; cv2.setNumThreads(1); name = SETS[id]; fit = json.load(open(f"fit-out/crazytetra/{'points' if name == 'ff' else name}.json")); M = mesh_of(id); p = [p for p in G[name]['photos'] if name != 'mf8all' or id.split('-')[-1] in p['file'] or MUSEUM[id.split('-')[-1]] in p['file']][k]
    cam = np.array(fit['cams'][p['file']]); im, size, tree, _, pts = lines_of(p, 3); w, h = size; code = {'mercury': '1000', 'venus': '0122', 'earth': '2220', 'mars': '1100', 'jupiter': '1110', 'saturn': '0112', 'uranus': '2000', 'neptune': '2200'}.get(id.split('-')[-1], '0000')
    # The solid turned so that its faces without a circle are where the photo has none. code: D R L F.
    skip = {i for i in range(4) if code[i] == '2'}; order = {'D': 0, 'R': 1, 'L': 2, 'F': 3}; best = None
    for g in group():
        to = [int(np.argmax(N @ (g @ N[i]))) for i in range(4)]
        if {to[i] for i in skip} == set(p.get('skip', [])): best = g; break
    if best is None: best = np.eye(3)
    r = dict(photo=p['file'], rotated=best is not None and not np.allclose(best, np.eye(3)))
    lab = cv2.cvtColor(cv2.medianBlur(im, 5), cv2.COLOR_BGR2LAB).astype(float) * [.6, 1, 1]; keep = None; res = {}
    for kind in (['first'] if not M['stickerless'] else []) + ['right', 'wrong']:
        if kind == 'wrong' and not M[kind]: continue
        mesh = M['right' if kind == 'first' else kind]
        tag, who = render(mesh, cam, size, 1, lambda q: q @ best.T); on = who >= 0; tag = tag.copy(); nf = 4
        tag[tag >= nf] = np.where(tag[tag >= nf] - nf < 4, tag[tag >= nf] - nf, -1)
        if M['stickerless']:
            # what little plastic shows takes the face beside it
            _, near = cv2.distanceTransformWithLabels((tag < 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(near.max() + 1, int); idx[near[tag >= 0]] = tag[tag >= 0]; tag = np.where(on, idx[near], tag)
        band = (cv2.dilate(on.astype(np.uint8), np.ones((41, 41))) > 0) & ~(cv2.dilate(on.astype(np.uint8), np.ones((9, 9))) > 0); look = lambda m, n=7: cv2.erode(m.astype(np.uint8), np.ones((n, n))) > 0
        cls = [t for t in range(4) if look(tag == t).sum() > 120]; have = [('back', band)] + ([] if M['stickerless'] else [('plastic', look((tag == -1) & on, 3))]) + [(t, look(tag == t)) for t in cls]
        # Two shades each, so that a glint or a shaded side stays with its colour.
        cen, own = [], []
        for t, m in have:
            q = lab[m]
            if len(q) < 30: continue
            _, _, c = cv2.kmeans(q[:: max(1, len(q) // 4000)].astype(np.float32), min(3, len(q)), None, (3, 20, .5), 2, cv2.KMEANS_PP_CENTERS); cen += list(c); own += [t] * len(c)
        zone = cv2.dilate(on.astype(np.uint8), np.ones((25, 25))) > 0; names = np.array([-2 if t == 'back' else -1 if t == 'plastic' else t for t in own]); see = np.full((h, w), -2); see[zone] = names[cKDTree(np.array(cen)).query(lab[zone])[1]]
        if kind == 'first': cam = settle(tag, cam, size, fit['cams'][p['file']][5], see, fit['geo'][0]); continue
        s = {t: dice(tag == t, see == t) for t in cls}; res[kind + '_faces'] = round(float(2 * sum(((tag == t) & (see == t)).sum() for t in cls) / sum((tag == t).sum() + (see == t).sum() for t in cls)), 3)
        edge = np.zeros((h, w), bool); edge[1:] |= who[1:] != who[:-1]; edge[:, 1:] |= who[:, 1:] != who[:, :-1]
        P = seen(cam, fit['geo'] if kind == 'right' else [fit['geo'][0], fit['geo'][1] + .06, *fit['geo'][2:4], [q + .06 for q in fit['geo'][4]]], size, p.get('skip', ()))
        res[kind + '_lines'] = round(float((tree.query(P)[0] < 3).mean() + (cKDTree(P).query(pts)[0] < 3).mean()) / 2, 3)
        if not M['stickerless']:
            res[kind + '_stickers'] = dice(tag >= 0, see >= 0); kinds = np.array(M['kinds'] + [-1] * 9)
            if kind == 'right':
                near = tag >= 0; _, lb = cv2.distanceTransformWithLabels((~near).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lb.max() + 1, int); idx[lb[near]] = kinds[who[near]]; mine = np.where(near, kinds[who], -1); theirs = np.where(see >= 0, idx[lb], -1); res['families'] = {int(q): dice(mine == q, theirs == q) for q in np.unique(mine[near]) if (mine == q).sum() > 150}
        if kind == 'right': res['outline'] = dice(on, see != -2); keep = (tag, on, edge)
    tag, on, edge = keep; col = np.array([[int(c[q:q + 2], 16) for q in (5, 3, 1)] for c in M['colors']] , float); g = np.full_like(im, 245); g[on] = [int(M['plastic'][q:q + 2], 16) for q in (5, 3, 1)]; m = tag >= 0; g[m] = col[tag[m]]; g[edge] = g[edge] // 2; o = im.copy(); o[edge] = (255, 0, 255)
    row = np.hstack([im, g, o]); os.makedirs(f'fit-out/{id}', exist_ok=True); return id, {**r, **res}, cv2.resize(row, (1500, int(row.shape[0] * 1500 / row.shape[1])), interpolation=cv2.INTER_AREA)
if __name__ == '__main__':
    todo = [i for i in (sys.argv[1:] or SETS) if os.path.exists(f'fit-out/crazytetra/mesh/{i}.json')]; jobs = [(i, k) for i in todo for k in range(2 if 'mf8' in i else len(G[SETS[i]]['photos']))]; got = {}
    with ProcessPoolExecutor(3) as ex:
        for id, r, row in ex.map(run, jobs): got.setdefault(id, []).append((r, row)); print(id, json.dumps(r), flush=True)
    for id, l in got.items(): cv2.imwrite(f'fit-out/{id}/layover.png', np.vstack([x[1] for x in l])); json.dump([x[0] for x in l], open(f'fit-out/{id}/scores.json', 'w'), indent=1)
