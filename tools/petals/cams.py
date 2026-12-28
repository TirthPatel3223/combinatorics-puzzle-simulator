"""Cameras for tools/rounds/lay.py from the plane-to-plane fits, and the colours of each photo read off under the model:
python tools/petals/cams.py D   (after layover.gen.ts). Adds the flat puzzles to tools/rounds/photos.json."""
import sys, json, os, numpy as np, cv2
sys.path.insert(0, 'tools/assorted')
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from pose import load, project
from layover import render
D = sys.argv[1]; TOP = .096
FLAT = ['mini-geranium', 'pocket-geranium', 'geranium-puzzle', 'geranium-plus', 'geranium-v', 'geranium-w', 'olympic-geranium', 'butterfly-geranium', 'super-geranium', 'super-geranium-plus']
def moved(mesh, pose):
    return mesh if pose is None else [dict(b, p=(np.array(b['p']).reshape(-1, 3) @ np.array(pose[k][:9]).reshape(3, 3).T + pose[k][9:]).ravel()) if k < len(pose) else b for k, b in enumerate(mesh)]
def camera(P, Y, w, h):
    """Camera for points of the model (P) and of the picture (Y)."""
    best = None
    for tilt in (.02, .3, .7, 1.1):
        for a in np.arange(0, 2 * np.pi, .5):
            q = np.r_[(Rot.from_euler('x', np.pi / 2 - tilt) * Rot.from_euler('y', a)).as_rotvec(), 0, 0, np.log(14.), 0]; s = np.ptp(project(q, P, w, h), 0).max(); q[6] += np.log(np.ptp(Y, 0).max() / s)
            g = lambda v: np.r_[(project(v, P, w, h) - Y).ravel(), 2 * (v[5] - np.log(14.))]
            r = least_squares(g, q, max_nfev=12); best = r if best is None or r.cost < best.cost else best
    r = least_squares(g, best.x, max_nfev=200); return r.x, np.sqrt(np.mean(g(r.x)[:-1] ** 2))
def colours(M, mesh, cam, im, extra=None):
    """The photo's own colour under every colour of the model."""
    h, w = im.shape[:2]; tag, who = render(mesh, cam, (w, h), 1, lambda q: q); out = {}
    for i, c in enumerate(M['colors']):
        m = cv2.erode((tag == i).astype(np.uint8), np.ones((3, 3))) > 0
        if m.sum() > 30: out[c] = '#%02x%02x%02x' % tuple(int(x) for x in np.median(im[m], axis=0)[::-1])
    return out
def entry(name, photo, P, Y, pose=None, turns=((0, 0, 0),), more={'plate': 1}):
    M = json.load(open(f'fit-out/assorted/mesh/{name}.json')); im = load(f'{D}/{photo}'); h, w = im.shape[:2]; mesh = moved(M['right'], M['poses'].get(pose)) if pose else M['right']
    cam, rms = camera(np.array(P), np.array(Y), w, h); got = colours(M, mesh, cam, im); n = len(M['colors']); plate = [M['colors'][k] for k in range(n - 3, n)] if more.get('plate') else []
    look, as_ = ['#202020'], {}
    for c, q in got.items():
        if c in plate[1:]: continue
        # Black stickers are told from black plastic by nothing.
        if c == '#1d1e21': as_[c] = look[0]; continue
        as_[c] = q; look.append(q)
    print(f'{name:34s} {photo:36s} rms {rms:.2f}px', got, flush=True)
    return dict(photo=photo, pose=pose, cam=[round(float(x), 4) for x in cam], look=look, skip=[as_[c] for c in plate[:1] if c in as_], **{k: v for k, v in more.items() if k != 'dark'}, turns=[list(t) for t in turns], **{'as': as_})
if __name__ == '__main__':
    from layouts import LAYOUT
    import glob
    J = json.load(open('tools/rounds/photos.json')); src = open('src/rounds/puzzles/petals.data.ts').read()
    import re
    def middle(n):
        s = src[src.index(f"'{n}': {{"):]; f = lambda k: json.loads(re.search(k + r': (\[.*?\]),\n', s).group(1)); p = np.array(f('discs') + f('hidden')); return (p.min(0) + p.max(0)) / 2
    def flat(n, i, photo, pose=None, H=None, spin=1):
        im0 = cv2.imdecode(np.fromfile(f'{D}/{photo}', np.uint8), 1); s = min(1, 1000 / max(im0.shape[:2])); H = np.array(json.load(open(f'{D}/fit/{H or n + "-g"}.json'))['H']); m = np.array([.35355, 0]) if n == 'eliac-puzzle' else middle(n); u = np.array([[x, y] for x in (-1, 0, 1) for y in (-1, 0, 1)], float); q = np.c_[u + m, np.ones(9)] @ np.linalg.inv(H).T; return entry('verypuzzle-' + n.replace('-puzzle', ''), photo, np.c_[spin * u[:, 0], np.full(9, TOP), -spin * u[:, 1]], q[:, :2] / q[:, 2:] * s, pose)
    todo = sys.argv[2:] or FLAT + ['eliac-puzzle', 'blog', 'clear', 'hex', 'snow']
    for n in todo:
        if n in ('blog', 'clear', 'hex', 'snow'): continue
        i = 'verypuzzle-' + n.replace('-puzzle', ''); J[i] = [flat(n, 0, f'photos/{n}-0.jpg', 'shop' if n in ('mini-geranium', 'pocket-geranium', 'geranium-puzzle') else None, 'eliac-puzzle-0' if n == 'eliac-puzzle' else None, -1 if n == 'pocket-geranium' else 1)]
        if n == 'pocket-geranium': J[i].append(dict(flat(n, 1, 'photos/pocket-geranium-1.jpg', None, 'pocket-geranium-1'), bare=1))
    if 'blog' in todo:
        im = load(f'{D}/more/ger-blog.jpg'); h, w = im.shape[:2]; Y = (np.array([[1173, 508], [1222, 545], [1205, 598], [1142, 598], [1123, 541]]) - [940, 392]) / 467 * w; c = np.array([[0, .73208], [.69625, .22623], [.43031, -.59227], [-.43031, -.59227], [-.69625, .22623]]) - middle('geranium-puzzle')
        J['verypuzzle-geranium'] = J['verypuzzle-geranium'][:1] + [entry('verypuzzle-geranium', 'more/ger-blog.jpg', np.c_[c[:, 0], np.full(5, TOP), -c[:, 1]], Y)]
    def ring(n, r, first, c, scale):
        # Five middles round a point, clockwise from `first`, as they are on a contact sheet.
        a = np.radians(first - 72 * np.arange(5)); return np.array(c) + scale * r * np.c_[np.cos(a), -np.sin(a)]
    if 'clear' in todo:
        for n, r, first, c, scale in (('geranium-plus', .73208, 110, (1136 - 941, 193), 93.6), ('geranium-v', 1.18453, 95, (192, 585 - 392), 73.5)):
            i = 'verypuzzle-' + n; a = np.radians(90 - 72 * np.arange(5)); q = r * np.c_[np.cos(a), np.sin(a)] - middle(n); w = load(f'{D}/more/{n}-front.webp').shape[1]; J[i] = J[i][:1] + [dict(entry(i, f'more/{n}-front.webp', np.c_[q[:, 0], np.full(5, TOP), -q[:, 1]], ring(n, r, first, c, scale) / 388 * w), bare=1)]
    if 'hex' in todo:
        F = json.load(open(f'{D}/fit/hex.json')); J['verypuzzle-hex-shaper'] = []; g = np.array([[r * np.cos(a), r * np.sin(a)] for r in (.4, 1, 1.6) for a in np.arange(0, 6.2, .7)]); z = -F['k'] * (g ** 2).sum(1)
        for k in (0, 1):
            c = np.array(F[f'cam{k}']); q = Rot.from_rotvec(c[:3]).apply(np.c_[g, z]) + c[3:6]; xy = np.c_[c[6] * q[:, 0] / q[:, 2] + c[7], c[6] * q[:, 1] / q[:, 2] + c[8]]; im = load(f'{D}/photos/hex-shaper-puzzle-{k}.jpg'); s = im.shape[1] / 1700; cam, rms = camera(np.c_[g[:, 0], .3 + z, -g[:, 1]], xy * s, im.shape[1], im.shape[0]); print('hex', k, 'rms', rms)
            J['verypuzzle-hex-shaper'].append(dict(photo=f'photos/hex-shaper-puzzle-{k}.jpg', pose='turned' if k else None, cam=[round(float(x), 4) for x in cam], look=['#202020', '#b4b4b0'], skip=['#b4b4b0'], turns=[[0, 0, 0]], fixed=1, **{'as': {}}))
    if 'snow' in todo:
        i = 'verypuzzle-snow-mystery'; J[i] = []; a = np.radians(60 * np.arange(6)); P = np.r_[np.c_[.76 * np.sin(a), np.full(6, .126), -.76 * np.cos(a)], [[0, .159, 0]]]
        for photo, width, org, pts, pose in (('photos/snow-mystery-0.jpg', 348, (941, 784), [(1133, 950), (1212, 980), (1212, 1060), (1130, 1100), (1058, 1060), (1058, 980), (1132, 1021)], 'half'), ('more/snow-1.jpg', 467, (941, 1568), [(1175, 1636), (1258, 1668), (1255, 1777), (1165, 1818), (1088, 1775), (1088, 1668), (1169, 1716)], None)):
            w = load(f'{D}/{photo}').shape[1]; J[i].append(entry(i, photo, P, (np.array(pts) - org) / width * w, pose, more={})); J[i][-1]['look'].append('#d9d6d0'); J[i][-1]['skip'].append('#d9d6d0')
    json.dump(J, open('tools/rounds/photos.json', 'w'), indent=1)
