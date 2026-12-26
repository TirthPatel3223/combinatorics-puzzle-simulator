"""Which turns lead to the state of a photo of the jumbled puzzle? Tries every state one or two turns from solved
(`npx vitest run -c tools/eto/vitest.config.ts states` first): a camera is fitted to the middles of a few stickers picked
by hand on the photo. python tools/eto/jumblestate.py"""
import itertools, json, sys
import numpy as np, cv2
from scipy.optimize import least_squares
import common
from common import fit, layover as L
D = json.load(open(f'{fit.WORK}/states.json')); MAT = np.array(D['mats']).reshape(-1, 3, 3)
NAME = dict(W='UFR', G='UFL', E='UBL', P='UBR', B='DFR', Y='DBL', O='DBR', S='DFL')   # E red, S grey
PHOTOS = {   # sticker colour, kind of piece, group (same letter = same piece), pixels
    'pm02': [('E', 'centre', '', 475, 850), ('P', 'centre', '', 780, 350), ('W', 'centre', '', 1080, 700), ('E', 'corner', 'a', 415, 1255), ('P', 'corner', 'b', 260, 320), ('W', 'corner', 'b', 185, 460), ('W', 'corner', 'c', 1430, 560),
             ('G', 'wing', 'd', 660, 625), ('W', 'wing', 'd', 760, 600), ('P', 'wing', 'e', 405, 420), ('W', 'wing', 'e', 360, 505), ('E', 'wing', '', 820, 975), ('B', 'wing', '', 1127, 270), ('E', 'flat', '', 685, 860), ('P', 'flat', '', 520, 340), ('W', 'flat', '', 940, 580), ('W', 'flat', '', 1230, 640)],
    # museum pictures 11 and 12, enlarged to 700 px
    'm11': [('W', 'centre', '', 275, 360), ('P', 'centre', '', 515, 395), ('W', 'corner', '', 55, 270), ('W', 'corner', 'a', 390, 180), ('G', 'corner', 'a', 480, 185), ('G', 'wing', 'b', 445, 305), ('W', 'wing', 'b', 390, 285), ('W', 'corner', 'c', 610, 140), ('P', 'corner', 'c', 645, 225), ('W', 'wing', 'd', 545, 205), ('P', 'wing', 'd', 565, 265)],
    'm12': [('B', 'centre', '', 295, 160), ('P', 'centre', '', 285, 420), ('W', 'centre', '', 85, 260), ('B', 'corner', '', 525, 230), ('W', 'corner', '', 630, 155), ('W', 'corner', '', 525, 330), ('P', 'corner', '', 275, 645), ('G', 'wing', 'a', 210, 290), ('W', 'wing', 'a', 180, 245), ('P', 'wing', '', 485, 400), ('W', 'wing', '', 400, 310)],
}
def options(kind, colours):
    """Pieces of a kind that carry all the colours, with the sticker for each colour."""
    out = []
    for i, p in enumerate(D['pieces']):
        f = {s['face']: s for s in p['stickers']}
        if p['kind'] == kind and all(NAME[c] in f for c in colours): out.append((i, [np.array(f[NAME[c]]['at']) for c in colours], [np.array(f[NAME[c]]['n']) for c in colours]))
    return out
def affine(Y, u):
    A = np.c_[Y, np.ones(len(Y))]; P, *_ = np.linalg.lstsq(A, u, rcond=None); return P, np.linalg.norm(A @ P - u, axis=1)
def solve(name):
    obs = PHOTOS[name]; groups = {}
    for j, o in enumerate(obs): groups.setdefault(o[2] or f'_{j}', []).append(j)
    gs = [(js, options(obs[js[0]][1], [obs[j][0] for j in js])) for js in groups.values()]; u = np.array([o[3:] for o in obs], float); res = []
    fixed = [g for g in gs if len(g[1]) == 1]; loose = [g for g in gs if len(g[1]) > 1]; loose.sort(key=lambda g: len(g[1]))
    for st in D['states']:
        R = MAT[st['orients']]; at = lambda js, o: (js, [R[o[0]] @ q for q in o[1]], [R[o[0]] @ q for q in o[2]])
        first = [at(js, os[0]) for js, os in fixed]; best = None; base = loose[:2]
        for pick in itertools.product(*[os for _, os in base]):
            S = first + [at(js, o) for (js, _), o in zip(base, pick)]; J = [j for js, _, _ in S for j in js]; Y = np.array([q for _, a, _ in S for q in a]); N = np.array([q for _, _, a in S for q in a])
            P, e = affine(Y, u[J]); a, b = P[:3, 0], -P[:3, 1]; la, lb = np.linalg.norm(a), np.linalg.norm(b)
            if min(la, lb) < 1 or abs(la / lb - 1) > .5 or abs(a @ b) / la / lb > .4 or (N @ np.cross(a / la, b / lb) < -.1).any(): continue
            # every other sticker: the nearest candidate
            for js, os in loose[2:]:
                c = min((at(js, o) for o in os), key=lambda s: np.linalg.norm(np.c_[np.array(s[1]), np.ones(len(s[1]))] @ P - u[js], axis=1).sum() + 1e3 * (np.array(s[2]) @ np.cross(a / la, b / lb) < -.1).sum()); S.append(c)
            J = [j for js, _, _ in S for j in js]; Y = np.array([q for _, a, _ in S for q in a]); P, e = affine(Y, u[J])
            if best is None or e.mean() < best[0]: best = (e.mean(), Y, u[J], P, J)
        if best: res.append((best[0], st['moves'], *best[1:]))
    res.sort(key=lambda r: r[0]); out = []
    for _, mv, Y, w, P, J in res[:40]:
        a, b = P[:3, 0], -P[:3, 1]; s = (np.linalg.norm(a) + np.linalg.norm(b)) / 2; a = a / np.linalg.norm(a); b = b - (a @ b) * a; b /= np.linalg.norm(b); x0 = np.r_[cv2.Rodrigues(np.array([a, b, np.cross(a, b)]))[0].ravel(), P[3], s, .1, 0, 0]
        r = least_squares(lambda y: np.r_[(L.project(Y, y) - w).ravel(), y[7:9] * 60, (y[6] - .15) * 60], x0, loss='soft_l1', f_scale=10); e = np.linalg.norm(L.project(Y, r.x) - w, axis=1); out.append((e.mean(), e.max(), mv, r.x))
    out.sort(key=lambda r: r[0]); print(name, len(D['states']), 'states')
    for o in out[:6]: print(f'  mean {o[0]:.1f} px, max {o[1]:.1f}: {" ".join(o[2])}', np.round(cv2.Rodrigues(o[3][:3])[0], 3).tolist())
for n in sys.argv[1:] or PHOTOS: solve(n)
