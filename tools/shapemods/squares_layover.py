"""Lays the app's FINAL meshes of the nine Squares over their photos: python tools/shapemods/squares_layover.py [id...]
(after layover.gen.ts, squares.py and lam.py). Writes fit-out/squares/layover-<id>.png: photo, model, the model's borders on the photo; and scores.json.
Tiled puzzles: Dice of the stickers. Stickerless ones: Dice of every colour's area, and of the grooves: lines between two pieces, against the dark lines
of the photo, both 1.2% of the puzzle's width to either side. The areas alone cannot tell a wrong cut on a solved one-coloured side. Kewbz sells the
Square-0 with yellow and white the other way round (or it was put together so): that photo is held out of the fit, only the camera is set, from seven corners."""
import sys, json, os; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from trace import View
from squares import IN, OUT, dark_of, outline
R, L, U, Dn, F, B = range(6)
# id -> [(result file, which photo of it, how the pieces of the photo's pattern are coloured)]
flip = {R: L, L: R, F: B, B: F, U: U, Dn: Dn}; upside = {U: Dn, Dn: U, R: R, L: L, F: F, B: B}
PUZZLES = {'shengshou-mr-m-square-0': [('sq0', 0), ('sq0', 1), ('kewbz', 0)], 'calvins-square-2': [('sq2', 0), ('sq2-v2', 0)], 'calvins-square-3-plus-v1': [('v1', 0)], 'calvins-square-3-plus-v2': [('v2', 0)],
           'ylogic-square-4': [('sq4', 'black'), ('sq4', 'clear')], 'square-5-cube-3-layers': [('sq5', 0)], 'lam-curvy-square-5': [('lam', 0)], 'kanyon-square-equal': [('equal', 0)], 'kanyon-2x3-square-1': [('two3', 0)]}
COLOURS = {'shengshou-mr-m-square-0': [(120, 225, 130), (0, 180, 245), (253, 235, 150), (238, 238, 238), (240, 0, 20), (255, 125, 0)], 'kanyon-square-equal': [(30, 150, 80), (60, 125, 195), (20, 20, 22), (225, 238, 240), (190, 5, 20), (230, 125, 25)], 'kanyon-2x3-square-1': [(70, 130, 200), (50, 180, 95), (50, 50, 52), (225, 235, 235), (195, 100, 15), (140, 25, 30)]}

def draw(mesh, cam, size, centre, k=2, turn=None, paint=None):
    """The face whose colour shows at each pixel; -1 on black plastic, -2 beside the puzzle; and the piece. turn, paint: per piece."""
    w, h = size; vw = View(cam, (w, h), 1, tuple(centre)); H, W = h * k, w * k; im = np.full((H, W), -2, np.int16); Z = np.zeros((H, W)); who = np.full((H, W), -1, np.int16)
    for num, b in enumerate(mesh):
        if not len(b['i']): continue
        q = np.array(b['p'], float).reshape(-1, 3); T = np.array(b['i'], int).reshape(-1, 3); a = 0 if turn is None else turn[num]
        if a: q = np.stack([q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), q[:, 1], -q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a)], 1)
        z = 1 / (q @ vw.R.T + vw.t)[:, 2]; P = (vw.project(q)[T] + .5) * k - .5; tone = np.array(b['c'], int)[T[:, 0]]
        if paint and paint[num]: tone = np.array([paint[num].get(t, t) for t in range(-1, 6)])[tone + 1]
        on = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 1, 1] - P[:, 0, 1]) * (P[:, 2, 0] - P[:, 0, 0]) < -1e-9
        for (A, Bq, C), d3, v in zip(P[on], z[T[on]], tone[on]):
            x0, x1 = max(int(np.ceil(min(A[0], Bq[0], C[0]))), 0), min(int(max(A[0], Bq[0], C[0])), W - 1); y0, y1 = max(int(np.ceil(min(A[1], Bq[1], C[1]))), 0), min(int(max(A[1], Bq[1], C[1])), H - 1)
            if x0 > x1 or y0 > y1: continue
            dd = (Bq[0] - A[0]) * (C[1] - A[1]) - (Bq[1] - A[1]) * (C[0] - A[0]); x, y = np.arange(x0, x1 + 1) - A[0], (np.arange(y0, y1 + 1) - A[1])[:, None]
            m = (x * (C[1] - A[1]) - y * (C[0] - A[0])) / dd; n = (y * (Bq[0] - A[0]) - x * (Bq[1] - A[1])) / dd; d = d3[0] + m * (d3[1] - d3[0]) + n * (d3[2] - d3[0]); V = Z[y0:y1 + 1, x0:x1 + 1]
            ok = (m >= -1e-6) & (n >= -1e-6) & (m + n <= 1 + 1e-6) & (d > V); V[ok] = d[ok]; im[y0:y1 + 1, x0:x1 + 1][ok] = v; who[y0:y1 + 1, x0:x1 + 1][ok] = num
    return im[k // 2::k, k // 2::k], who[k // 2::k, k // 2::k]
dice = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum())

def refine(mesh, cam, size, centre, middle, target, angle):
    """Camera and angle of the middle layer (nothing of the puzzle) on the photo's stickers. Drawn at 0.6 of the size, from the bottom
    layer up and black before stickers: seen from above that is the right order, as each layer is convex."""
    from scipy.optimize import minimize
    k = .6; w, h = size; W, H = round(w * k), round(h * k); goal = cv2.resize(target.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA); parts = [(np.array(b['p'], float).reshape(-1, 3), np.array(b['i'], int).reshape(-1, 3), np.array(b['c'], int), m) for b, m in zip(mesh, middle) if len(b['i'])]
    step = np.r_[np.abs(np.array(cam)) * 0 + .004, .02]; x0 = np.r_[cam, angle]; step[np.argmax(np.abs(cam))] = max(.004, .01 * np.abs(cam).max())
    def picture(x):
        vw = View(x[:-1], (w, h), 1, tuple(centre)); P, Z, C = [], [], []
        for q, T, c, m in parts:
            if m: a = x[-1]; q = np.stack([q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), q[:, 1], -q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a)], 1)
            t = vw.project(q)[T]; on = (t[:, 1, 0] - t[:, 0, 0]) * (t[:, 2, 1] - t[:, 0, 1]) - (t[:, 1, 1] - t[:, 0, 1]) * (t[:, 2, 0] - t[:, 0, 0]) < -1e-9; P.append(t[on]); tone = c[T[on][:, 0]] >= 0; C.append(tone); Z.append((1 if m else 0 if q[:, 1].mean() < 0 else 2) * 2 + tone)
        P, Z, C = map(np.concatenate, (P, Z, C)); im = np.zeros((H, W), np.uint8); o = np.argsort(Z, kind='stable'); Q = np.round(((P[o] + .5) * k - .5) * 16).astype(np.int32)
        for t, c in zip(Q, C[o]): cv2.fillConvexPoly(im, t, 255 if c else 0, cv2.LINE_AA, 4)
        return cv2.GaussianBlur(im.astype(np.float32) / 255, (0, 0), 1.2)
    soft = cv2.GaussianBlur(goal, (0, 0), 1.2); cost = lambda x: float(((picture(x) - soft) ** 2).mean()) * 1e3
    r = minimize(cost, x0, method='Nelder-Mead', options=dict(initial_simplex=np.vstack([x0, x0 + np.diag(step)]), maxfev=170, xatol=1e-5, fatol=1e-4)); print('   camera', len(r.x), 'cost %.2f -> %.2f' % (cost(x0), r.fun), flush=True); return r.x[:-1], r.x[-1]
def grooves(who, im, leave):
    """Dice of the lines between pieces and the photo's dark lines, away from the outline and from textured black."""
    solid = (who >= 0).astype(np.uint8); S = np.ptp(np.where(solid.any(0))[0]); r = max(2, round(.012 * S)); disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)
    inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * r + 1,) * 2)) > 0; e = np.zeros(who.shape, bool); e[1:] |= who[1:] != who[:-1]; e[:, 1:] |= who[:, 1:] != who[:, :-1]
    inner &= ~cv2.dilate(leave.astype(np.uint8), disc).astype(bool); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2); H = np.max([cv2.GaussianBlur(cv2.morphologyEx(c, cv2.MORPH_BLACKHAT, k), (0, 0), 1) for c in cv2.split(im)], 0).astype(float); top = np.sort(H[inner])
    d = (H > max(12, top[int(len(top) * .93)])).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(d); d = np.isin(lab, 1 + np.where(st[1:, 4] > 3 * r * r)[0])
    near = lambda m: cv2.dilate(m.astype(np.uint8), disc) > 0; e &= inner; d &= inner; a, b = (e & near(d)).sum() / max(1, e.sum()), (d & near(e)).sum() / max(1, d.sum()); return 2 * a * b / max(1e-9, a + b)
def held_out():
    from squares import shot
    p = shot('more/kewbz-sq0-14.png', 'LF', [((x - 700) * 1.52, y * 1.52) for x, y in ((958, 225), (769, 115), (1331, 157), (1112, 57), (972, 642), (783, 495), (1323, 553))], [], dims=(1, 1.036, 1)); return dict(cam=p['cam'].tolist(), file=p['file'], crop=[0, 0, *p['size']], how='colour', blank=[], centre=p['centre'])

def score(id, photo=None):
    M = json.load(open('fit-out/shapemods/mesh/' + id + '.json')); rows, out = [], []; low = lambda b: abs(np.array(b['p'], float).reshape(-1, 3)[:, 1]).max(initial=0) < .5; middles = {n: [low(b) for b in M[n]] for n in ('right', 'wrong')}
    for res, which in PUZZLES[id] if photo is None else [PUZZLES[id][photo]]:
        J = {} if res == 'kewbz' else json.load(open(OUT + res + '.json')); p = held_out() if res == 'kewbz' else J[which] if res == 'sq4' else dict(J, file='photos/lam-curvy-square-5-cube-ge-mod-0.png', crop=[0, 0, 900, 600], how='gold', blank=[], centre=[450, 300]) if res == 'lam' else J['photos'][which]
        x0, y0, x1, y1 = p['crop']; im = cv2.imread(IN + p['file'])[y0:y1, x0:x1]; h, w = im.shape[:2]; ok = np.ones((h, w), bool); turn = paint = None; note = {}
        for a, b, c, d in p['blank']: ok[max(b - y0, 0):d - y0, max(a - x0, 0):c - x0] = False
        if id.startswith('kanyon'):
            # The shop shows a pattern: corners turned half round, edges of the other layer. An edge lies within 25 degrees of front and back.
            def kind(b):
                q = np.array(b['p'] or [0, 0, 1], float).reshape(-1, 3); a = np.degrees(np.arctan2(abs(q[:, 0].mean()), abs(q[:, 2].mean()))); return a < 10 or (id == 'kanyon-square-equal' and a > 80)
            over = upside if id == 'kanyon-square-equal' else {U: Dn, Dn: U, F: B, B: F, R: R, L: L}
            paint = {n: [None if m else over if kind(b) else flip if id == 'kanyon-square-equal' else None for b, m in zip(M[n], middles[n])] for n in middles}
        if res == 'kewbz': paint = {n: [{U: Dn, Dn: U, F: B, B: F, R: R, L: L}] * len(M[n]) for n in middles}
        if res == 'sq4':
            # The middle layer stands turned in the photos: its angle is found by its own stickers.
            target = (dark_of(im, p['how']) < .5) & (outline(im) > 0); best = (0, 0)
            for span, step in ((np.pi / 2, .12), (.12, .03), (.03, .01)):
                for a in np.arange(best[1] - span, best[1] + span + 1e-9, step):
                    t = [a if m else 0 for m in middles['right']]; s, who = draw(M['right'], p['cam'], (w, h), p['centre'], 1, t); on = np.isin(who, np.where(middles['right'])[0]); e = ((s >= 0) == target)[on].mean(); best = max(best, (e, a))
            turn = {n: [best[1] if m else 0 for m in middles[n]] for n in middles}; cams = {n: refine(M[n], p['cam'], (w, h), p['centre'], middles[n], target, best[1]) for n in middles}; turn = {n: [cams[n][1] if m else 0 for m in middles[n]] for n in middles}; note['middle'] = round(float(np.degrees(cams['right'][1])), 1)
        got = {}; line = {}
        for name in ('right', 'wrong'):
            s, who = draw(M[name], cams[name][0] if res == 'sq4' else p['cam'], (w, h), p['centre'], 2, turn and turn[name], paint and paint[name]); solid = s > -2; on = ok & solid
            if p['how'] == 'gold': mask = (im.min(2) < 225).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(mask); got[name] = dice(solid, lab == 1 + np.argmax(st[1:, 4]))
            elif p['how'] == 'colour':
                C = np.array(COLOURS[id], float)[:, ::-1]; f = cv2.GaussianBlur(im, (0, 0), 1).astype(float); near = np.argmin(np.linalg.norm(f[:, :, None] - C, axis=3), 2)
                areas = [((s == i) & on, (near == i) & on) for i in range(6)]
                each = {i: round(float(dice(a, b)), 3) for i, (a, b) in enumerate(areas) if a.sum() > .015 * solid.sum()}; got[name] = float(np.mean(list(each.values())))
                if name == 'right': note['by colour'] = dict(zip([('green blue yellow white red orange' if 'mr-m' in id else 'green blue black white red orange' if 'equal' in id else 'blue green black white orange red').split()[i] for i in each], each.values()))
            else: got[name] = dice((s >= 0) & on, (dark_of(im, p['how']) < .5) & on)
            if p['how'] in ('colour', 'gold'): line[name] = grooves(np.where(solid, who, -1), im, (s == U) if 'kanyon' in id else s > 9)
            if name == 'right': keep = s, who
        s, who = keep; tint = np.full((h, w, 3), 255, np.uint8); col = {i: c[::-1] for i, c in enumerate(COLOURS.get(id, [(31, 160, 75), (31, 95, 196), (246, 220, 18), (243, 244, 246), (207, 36, 48), (245, 124, 26)]))}
        for i, c in col.items(): tint[s == i] = c
        tint[s == -1] = (20, 180, 225) if p['how'] == 'gold' else (30, 28, 27); lines = np.zeros((h, w), bool); key = np.where(s == -2, -9, who * 10 + s) if p['how'] in ('colour', 'gold') else np.where(s >= 0, 1, 0)
        lines[1:] |= key[1:] != key[:-1]; lines[:, 1:] |= key[:, 1:] != key[:, :-1]; o = im.copy(); o[lines] = (255, 0, 255) if p['how'] != 'gold' else (200, 0, 0)
        row = np.hstack([im, tint, o]); rows.append(cv2.resize(row, (1650, int(1650 * row.shape[0] / row.shape[1])), interpolation=cv2.INTER_AREA)); out.append(dict(photo=p['file'], right=round(float(got['right']), 3), wrong=round(float(got['wrong']), 3), **({'grooves': [round(float(line[n]), 3) for n in ('right', 'wrong')]} if line else {}), **note)); print(id, out[-1], flush=True)
    cv2.imwrite(OUT + 'layover-' + id + ('' if photo is None else '-%d' % photo) + '.png', np.vstack(rows)); json.dump(out, open(OUT + 'score-' + id + ('' if photo is None else '-%d' % photo) + '.json', 'w'))
if __name__ == '__main__':
    names = [a for n in sys.argv[1:] or list(PUZZLES) for a in ([n + ':0', n + ':1'] if n == 'ylogic-square-4' else [n])]
    if len(names) == 1: score(*[(n, int(i) if i else None) for n, _, i in [names[0].partition(':')]][0])
    else:
        import subprocess
        env = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'); [r.wait() for r in [subprocess.Popen([sys.executable, __file__, n], env=env) for n in names]]
