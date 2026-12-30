"""Turns the fits (fit-out/ghosts/<name>2.json) into the values of GHOSTS_FIT (src/remold/ghosts.ts) and their cameras into entries of
tools/remold/layover.json.   python tools/ghosts/toapp.py <name> ... [--save]
Each mechanism can be named in as many ways as it has rotations; the one that needs the smallest turn is taken."""
import sys, json, itertools, numpy as np
from scipy.spatial.transform import Rotation as Rn
nrm = lambda v: np.array(v, float) / np.linalg.norm(v)
G = (1 + 5 ** .5) / 2
DODECA = [nrm(v) for a in (1, -1) for b in (G, -G) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
OCTA = None
def from_fit(): y = DODECA[0]; z = nrm(DODECA[1] - y * (y @ DODECA[1])); return np.stack([np.cross(y, z), y, z])
F = from_fit(); B = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]); I = np.eye(3); D = np.pi / 180
ring = lambda az, s: np.array([np.cos(np.arctan(.5)) * np.sin(az * D), s * np.sin(np.arctan(.5)), np.cos(np.arctan(.5)) * np.cos(az * D)])
MINX = dict(U=np.array([0, 1, 0]), F=ring(0, 1), R=ring(72, 1), BR=ring(144, 1), BL=ring(216, 1), L=ring(288, 1), D=np.array([0, -1, 0]), DR=ring(36, -1), DBR=ring(108, -1), B=ring(180, -1), DBL=ring(252, -1), DL=ring(324, -1))
AX = dict(U=(0, 1, 0), D=(0, -1, 0), F=(0, 0, 1), B=(0, 0, -1), R=(1, 0, 0), L=(-1, 0, 0))
name = lambda s: nrm(np.sum([AX[c] for c in s], 0))
CORNERS = {n: name(n) for n in ('UFR', 'UBL', 'DFL', 'DBR', 'DBL', 'DFR', 'UBR', 'UFL')}
EDGES = {n: name(n) for n in ('UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL')}
def symmetries(V):
    V = np.array(V); out = []
    for i in range(len(V)):
        for j in range(len(V)):
            if abs(V[i] @ V[j] - V[0] @ V[2]) > 1e-6 or i == j: continue
            f = lambda a, b: np.stack([a, nrm(np.cross(a, b)), np.cross(a, nrm(np.cross(a, b)))]); R = f(V[i], V[j]).T @ f(V[0], V[2])
            if all(min(np.linalg.norm(R @ v - w) for w in V) < 1e-6 for v in V): out.append(R)
    return out
KIND = dict(mega=('megaminx', F, MINX, 'manish-megaminx-mirror', 'minx'), kilo=('kilohexaminx', I, MINX, 'manish-kilohexaminx-mirror', ''), hexa=('hexaminx', I, MINX, 'manish-hexaminx-ghost', ''), cmirror=('copterMirror', I, EDGES, 'manish-curvy-copter-mirror', ''),
            cghost=('copterGhost', I, EDGES, 'manish-curvy-copter-ghost', ''), rhomdo=('rhomdo', B, CORNERS, 'manish-rhomdo-ghost-skewb', 'trap'), fto=('fto', F, CORNERS, 'ji-ghost-fto', 'minx'))
def tools_axes(k):
    if k == 'minx': return DODECA
    sys.path.insert(0, 'tools/ghosts'); import fits; return fits.EDGE if k == 'edge' else [np.array(v) for v in fits.OCTA]
def convert(n):
    d = json.load(open(f'fit-out/ghosts/{n}2.json')); key, body, names, id, frame = KIND[n]; x = d['x']; axes = tools_axes('minx' if names is MINX else 'edge' if names is EDGES else 'octa'); R = Rn.from_rotvec(x['r']).as_matrix(); mine = np.array([body @ R @ a for a in axes]); V = np.array(list(names.values())); best = None
    base = body @ R @ (F.T if names is MINX else I)
    for g in symmetries(V):
        t = Rn.from_matrix(base @ g).as_rotvec()
        if best is None or np.linalg.norm(t) < np.linalg.norm(best) - 1e-9: best = t
    ends = Rn.from_rotvec(best).apply(V); who = [list(names)[int(np.argmax(ends @ m))] for m in mine]; off = max(np.degrees(np.arccos(min(1, max(ends @ m)))) for m in mine)
    out = dict(turn=np.round(best, 4).tolist(), tilt=round(float(np.degrees(np.linalg.norm(best))), 2)); print(n, key, out, 'names off by', round(off, 3), 'deg')
    if 'c' in x: print('  center', np.round(body @ np.array(x['c']), 4).tolist())
    if 'h' in x: print('  curve', [[l, round(h, 4)] for l, h in zip(d['L'], x['h'])])
    if 'p' in x: print('  cut', round(x['p'], 4))
    if d['pre']: print('  odd', [[who[j], round(float(np.degrees(a)), 1)] for j, a in zip(d['pre'], x['a'])])
    print('  borders', d['border'], 'rims', d['rim'], 'loss', np.round(d['loss'], 4).tolist())
    return {k: dict(puzzle=id, cam=np.round(c, 5).tolist(), **({'light': True} if n in ('cmirror', 'rhomdo') else {}), **({'frame': frame} if frame else {})) for k, c in zip(d['keys'], d['cams'])}
if __name__ == '__main__':
    new = {}
    for n in sys.argv[1:]:
        if n != '--save': new.update(convert(n))
    if '--save' in sys.argv:
        f = 'tools/remold/layover.json'; U = json.load(open(f))
        for k, v in new.items(): U[k] = {**{q: w for q, w in U.get(k, {}).items() if q not in v}, **v}
        if any(k.startswith('hexa') for k in new):   # frames of a video: hands, and all that lies outside the cube, do not count
            import cv2; from fits import photo_of
            for k in [k for k in new if k.startswith('hexa')]:
                p = photo_of(k); H, W = p.raw.shape[:2]; c = np.array(new[k]['cam']); q = np.array(list(itertools.product((1.03, -1.03), repeat=3))) @ Rn.from_rotvec(c[:3]).as_matrix().T + [c[3], c[4], -c[5]]; S = max(H, W)
                xy = np.stack([(q[:, 0] / -q[:, 2] * np.exp(c[6]) + W / S) * S / 2, (H / S - q[:, 1] / -q[:, 2] * np.exp(c[6])) * S / 2], 1); hull = cv2.convexHull(np.int32(np.round(xy))).reshape(-1, 2); keep = np.zeros((H, W), np.uint8); cv2.fillPoly(keep, [hull], 1); keep &= (p.weight > .5).astype(np.uint8)
                U[k]['blank'] = [[[0, 0], [W, 0], [W, H], [0, H], [0, 0]] + (lambda o: o + o[:1])(max(cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_TC89_KCOS)[0], key=cv2.contourArea).reshape(-1, 2).tolist())]
        dump = lambda f, U: open(f, 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
        dump(f, U); f = 'tools/remold/photos.json'; P = json.load(open(f)); sys.path.insert(0, 'tools/ghosts'); from photos import MARKS
        for k in new: P[k] = ['chunk22/' + MARKS[k][0], None]
        dump(f, P)
