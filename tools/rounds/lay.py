"""Lays the app's final meshes over photos, colour by colour: python tools/rounds/lay.py [id...]  (after layover.gen.ts)

For puzzles whose outline does not tell the camera: flat ones, and white on white. photos.json gives each photo ("file@crop" as in
tools/assorted/photos.json), the colours to tell apart on it, and a camera found from points marked on the photo. Only the camera is
moved, to where the colours agree best; one marked `fixed` stays where the marked points put it. Every pixel of the photo takes the colour it is nearest to; Dice compares the area of each
colour on the photo with that of the model. `wrong` is the model with its cuts moved by 0.05, its camera free to adapt as well.
`lines`: share of the model's grooves that lie within 2 px of a dark line on the photo, and the same for those of the moved model.
Writes fit-out/<id>/layover.png and scores.json."""
import sys, json, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assorted')); sys.stdout.reconfigure(encoding='utf-8')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from pose import load, project
from layover import render, dice

ROOT = os.environ.get('ASSETS', 'dev-assets')
def lab(im): return cv2.cvtColor(np.asarray(im, np.uint8), cv2.COLOR_BGR2LAB).astype(float)
def hexes(cs): return np.array([[[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in cs]], np.uint8)
def stuck(im, two):
    """Stickers of any colour against plastic: 1 where the photo is coloured (white plastic) or not dark (black plastic)."""
    im = cv2.medianBlur(im, 3).astype(int); hi, lo = im.max(2), im.min(2); return ((hi - lo > two[1]) | (hi < two[2]) if two[0] == 'white' else (hi > two[1]) | (hi - lo > two[2])).astype(int)
def classes(im, look):
    """The number of the colour every pixel is nearest to, hue counting more than shade."""
    d = (lab(cv2.medianBlur(im, 3))[:, :, None] - lab(hexes(look))[0]) * [.35, 1, 1]; return (d ** 2).sum(3).argmin(2)

def look_up(A, xy): return cv2.remap(A, xy[:, 0].astype(np.float32).reshape(-1, 1), xy[:, 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[:, 0]

def one(job):
    name, k, p, kind = job; cv2.setNumThreads(1); f, _, b = p['photo'].partition('@'); full = load(next(q for q in (f'{ROOT}/rounds/{f}', f'{ROOT}/vpcircles/{f}', f'{ROOT}/hkcircles7/{f}', f'{ROOT}/hkcircles/{f}') if os.path.exists(q)), [float(x) for x in b.split(',')] if b else None)
    M = json.load(open(f'fit-out/assorted/mesh/{name}.json')); mesh = M[kind]; pose = M['poses'].get(p.get('pose')); mesh = mesh if pose is None else [dict(b, p=(np.array(b['p']).reshape(-1, 3) @ np.array(pose[k][:9]).reshape(3, 3).T + pose[k][9:]).ravel()) if k < len(pose) else b for k, b in enumerate(mesh)]; look = p['look']; of = np.array([look.index(p['as'][c]) if c in p['as'] else 0 for c in M['colors']] + [0]); of = np.array([1] * len(M['colors']) + [0]) if p.get('two') else of
    def scene(cam, im):
        h, w = im.shape[:2]; tag, who = render(mesh, cam, (w, h), 1, lambda q: q); m = np.where(who < 0, -1, np.where(tag >= 0, of[tag], of[-1]))
        # `bare`: a drawing or clear pieces without plastic round their colour. The whole piece counts as its sticker.
        if p.get('bare'): all_ = np.array([max(b['c']) if k < len(M['kinds']) and M['kinds'][k] < len(M['names']) else -1 for k, b in enumerate(mesh)]); m = np.where((who >= 0) & (m == 0) & (all_[who] >= 0), of[all_[who]], m)
        return m, who
    def score(cam, im, cls, each=False):
        m, who = scene(cam, im); out = {}
        for i, c in enumerate(look):
            if c in p.get('skip', []) or (p.get('bare') and i == 0): continue
            a, q = m == i, cls == i
            # What the photo shows beside the puzzle in the same colour (a box, a shadow) is not the puzzle's.
            q = q & (cv2.dilate(((who >= 0) & (np.array(M['kinds'] + [-1])[who] < (len(M['names']) if p.get('plate') else 9999))).astype(np.uint8), np.ones((1, 1) if p.get('two') else (3, 3) if p.get('plate') else (9, 9))) > 0)
            if a.sum() > 40 * im.shape[1] / 260 or q.sum() > 100: out[c] = dice(a, q)
        return out if each else float(np.mean(list(out.values()))) if out else 0
    h, w = full.shape[:2]; cls = stuck(full, p['two']) if p.get('two') else classes(full, look); u = max(h, w) / 100; soft = [np.dstack([cv2.GaussianBlur((cls == i).astype(np.float32), (0, 0), s * u) for i in range(len(look))]) for s in (1.2, .5, .25)]
    tri = [(np.array(b['p']).reshape(-1, 3)[np.array(b['i']).reshape(-1, 3)], np.array(b['c'])[np.array(b['i']).reshape(-1, 3)[:, 0]], k) for k, b in enumerate(mesh) if b['i']]; T = np.concatenate([q[0] for q in tri]); C = np.concatenate([q[1] for q in tri]); W = np.concatenate([np.full(len(q[1]), q[2]) for q in tri]); X = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a = np.linalg.norm(X, axis=1); rng = np.random.default_rng(1)
    def visible(cam):
        """Points of the model that can be seen on the photo, as many of every colour."""
        tag, who = render(mesh, cam, (w, h), 1, lambda q: q); R = Rot.from_rotvec(cam[:3]); front = ((np.array([0, 0, np.exp(cam[5])]) - R.apply(T[:, 0])) * R.apply(X)).sum(1) > .1 * a; out = []
        for c in np.unique(of):
            g = np.where(C >= 0, of[C], of[-1]) == c; pr = a * front * g
            if pr.sum() < 1e-9: continue
            i = rng.choice(len(T), 6000, p=pr / pr.sum()); r = np.sort(rng.random((6000, 2)), 1); P = T[i, 0] * r[:, :1] + T[i, 1] * (r[:, 1:] - r[:, :1]) + T[i, 2] * (1 - r[:, 1:]); xy = np.round(project(cam, P, w, h)).astype(int); ok = (xy >= 0).all(1) & (xy < [w, h]).all(1); ok[ok] = (who[xy[ok, 1], xy[ok, 0]] == W[i][ok]) & (tag[xy[ok, 1], xy[ok, 0]] == C[i][ok])
            if ok.sum() > 60: out.append((c, P[ok][:900]))
        return out
    def off(cam, pts, l): return np.concatenate([(1 - look_up(soft[l][..., c], project(cam, P, w, h))) * np.sqrt(900 / len(P)) for c, P in pts])
    ends = []
    for turn in p['turns']:
        c = np.array(p['cam'], float); c[:3] = (Rot.from_rotvec(c[:3]) * Rot.from_rotvec(np.radians(turn))).as_rotvec(); pts = visible(c); ends.append((np.mean(off(c, pts, 0) ** 2), tuple(c)))
    cam = np.array(min(ends)[1])
    for l in () if p.get('fixed') else (0, 1, 2):
        pts = visible(cam); c0 = cam.copy(); cam = least_squares(lambda v: np.r_[off(v, pts, l), 3 * (v[5] - c0[5])], cam, max_nfev=20, diff_step=2e-4, x_scale=[.02, .02, .02, .01, .01, .3, .3]).x
    each = score(cam, full, cls, True); m, who = scene(cam, full)
    on = cv2.erode((who >= 0).astype(np.uint8), np.ones((5, 5))) > 0; edge = np.zeros(who.shape, bool); edge[1:] |= who[1:] != who[:-1]; edge[:, 1:] |= who[:, 1:] != who[:, :-1]; face = m > 0 if (m > 0).any() else np.array(M['kinds'] + [-1])[who] == np.array(M['kinds'] + [-1])[who].clip(0, len(M['names']) - 1); edge &= on & face
    L = lab(full)[..., 0].astype(np.uint8); n = max(7, full.shape[1] // 90 | 1); hat = cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, np.ones((n, n))); dark = hat > max(8, np.percentile(hat[on & face], 80)); near = cv2.dilate(dark.astype(np.uint8), np.ones((5, 5))) > 0
    lines = float((edge & near).sum() / max(1, edge.sum())); hull = None
    if p.get('backdrop'):
        d = np.abs(lab(full) - lab(hexes([p['backdrop']]))[0, 0]).max(2) > 14; q, t, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(d.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5)))); hull = dice(t == 1 + st[1:, 4].argmax(), who >= 0)
    # Every kind of piece by itself: its stickers on the model against what has their colours on the photo, over its own pieces.
    kinds = {}; bg = [look.index(c) for c in p.get('skip', [])]; own = np.array(M['kinds'] + [-1])[who]
    for i, n in enumerate(M.get('names', [])):
        z = own == i
        if z.sum() > 200: kinds[n] = dice(z & (m > 0), z & (cls == np.where(m > 0, m, -2)) | z & (m <= 0) & (cls > 0) & ~np.isin(cls, bg))
    pic = None
    if kind == 'right':
        pal = np.array([[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in look]); g = np.where(m[..., None] >= 0, pal[m], 255).astype(np.uint8); g[edge] = 25; o = full.copy(); o[edge | (cv2.morphologyEx(m.astype(np.int16), cv2.MORPH_GRADIENT, np.ones((2, 2))) > 0)] = (255, 0, 255); seen = pal[cls].astype(np.uint8); pic = np.hstack([full, g, seen, o]); q = 1800 / pic.shape[1]; pic = cv2.resize(pic, None, fx=q, fy=q, interpolation=cv2.INTER_AREA)
    return name, k, kind, dict(photo=f, mean=round(float(np.mean(list(each.values()))), 3), each=each, kinds=kinds, lines=round(lines, 3), outline=hull, cam=[round(x, 4) for x in cam]), pic

if __name__ == '__main__':
    J = json.load(open('tools/rounds/photos.json')); ids = sys.argv[1:] or list(J); got = {}
    with ProcessPoolExecutor(8) as ex:
        for name, k, kind, r, pic in ex.map(one, [(i, k, p, kind) for i in ids for k, p in enumerate(J[i]) for kind in ('right', 'wrong')]):
            got.setdefault(name, {})[k, kind] = (r, pic); print(name, kind, {a: b for a, b in r.items() if a != 'cam'}, flush=True)
    for name, d in got.items():
        os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack([p for _, p in d.values() if p is not None])); json.dump([dict(kind=k[1], **r) for k, (r, _) in d.items()], open(f'fit-out/{name}/scores.json', 'w'), indent=1)
