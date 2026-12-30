"""Lays the app's final meshes over the photos, seen through the cameras of fit.py: python tools/masterball/layover.py  (after layover.gen.ts)

The cameras were fitted to the seams and the equator alone, so where the caps end is checked, not given. Every pixel of a photo takes the
colour it is nearest to, out of samples from the middles of its pieces. `all` compares the area of each colour with that of the model.
`caps` and `bands` compare piece by piece on the turned balls, a piece's colour counting up to 45 px beyond it as well, unless another
piece of that colour is there. `wrong` is the model with its caps cut 4 degrees too high. The samples are named by hand, so Dice says
nothing about the order of the colours: `named` is the share of samples whose hue is nearest to that of the app's colour of that name.
On photos of a solved ball the cap cut parts nothing by colour. There `cut` gives the distance of the model's cut from the nearest line
of the photo. Writes fit-out/masterball/layover-<photo>.png (photo | render | blend | outlines) and scores.json.
"""
import json
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from fit import OUT, S, edges, load, point, project, sample

Y, LG, DG, LB, DB, V, R, O = range(8)
SOLVED = [[Y, LG, DG, LB, DB, V, R, O]] * 4
# Colours read off the photos, by layer from the north pole down and by segment; None where it is not seen, or too near the rim to tell.
TURNED = {
    'tp570-04': [[Y, LG, DB, V, DG, O, R, LB], [LB, R, O, None, None, None, LG, Y], [DB, V, None, None, None, None, DG, O], [None] * 8],
    'tp570-08': [[LB, DG, LG, R, V, Y, O, DB], [DB, LG, None, None, None, O, Y, LB], [LB, None, None, None, None, None, O, DB], [None] * 8],
}
# Which colour stands in segment 0 on the solved ones; the segments run the same way round as in the app.
FIRST = {'tp570-01': DG, 'tp570-03': Y}


def arrangement(name):
    if name in TURNED:
        return TURNED[name]
    k = FIRST[name]
    return [[(k + s) % 8 for s in range(8)]] * 4


def render(mesh, cam, colors, table):
    """Slot per pixel (-1 beside the ball) and a shaded picture."""
    R3 = Rotation.from_rotvec(cam[:3])
    who, pic, deep = np.full((S, S), -1, np.int32), np.full((S, S, 3), 255, np.uint8), []
    lamp = np.array([-.35, .6, .72]) / np.linalg.norm([-.35, .6, .72])
    for slot, m in enumerate(mesh):
        P, N, I, L = np.array(m['p']).reshape(-1, 3), np.array(m['n']).reshape(-1, 3), np.array(m['i']).reshape(-1, 3), np.array(m['light'])
        uv, _ = project(cam, P)
        Q, W = R3.apply(P), R3.apply(N)
        a, b, c = uv[I[:, 0]], uv[I[:, 1]], uv[I[:, 2]]
        front = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0  # y runs down
        color = table[slot // 8][slot % 8]
        base = np.array([150, 150, 150.]) if color is None else np.array([int(colors[color][i:i + 2], 16) for i in (5, 3, 1)], float)
        light = (0.45 + 0.6 * np.clip(W @ lamp, 0, 1)) * L ** (1 / 2.2)
        for t in np.nonzero(front)[0]:
            deep.append((Q[I[t], 2].mean(), slot, uv[I[t]], np.clip(base * light[I[t]].mean(), 0, 255)))
    cv2.circle(pic, (round(cam[3]), round(cam[4])), round(.98 * cam[5]), (40, 40, 40), -1)  # the inner ball
    for _, slot, tri, col in sorted(deep, key=lambda d: d[0]):
        q = np.round(tri * 16).astype(np.int32)
        cv2.fillConvexPoly(who, q, slot, shift=4)
        cv2.fillConvexPoly(pic, q, col.tolist(), shift=4)
    return who, pic


def dice(a, b):
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


if __name__ == '__main__':
    cams, M, scores = json.loads((OUT / 'cameras.json').read_text()), json.loads((OUT / 'mesh.json').read_text()), {}
    for name in [*TURNED, *FIRST]:
        photo, cam, table = load(name), np.array(cams[name]['cam']), arrangement(name)
        lab = cv2.cvtColor(cv2.medianBlur(photo, 5), cv2.COLOR_BGR2LAB).astype(float) * [.45, 1, 1]
        scores[name], shown = {}, None
        # Samples from the middles of the pieces, the same for both models.
        look = [[] for _ in range(8)]
        for l, lat in enumerate((62, 22, -22, -62)):
            for s in range(8):
                uv, vis = project(cam, point(np.radians([lat]), np.radians(45 * s + 22.5)))
                if vis[0] > .15 and table[l][s] is not None:
                    x, y = np.round(uv[0]).astype(int)
                    look[table[l][s]].append(np.median(lab[y - 6:y + 7, x - 6:x + 7].reshape(-1, 3), 0))
        refs = [(c, p) for c in range(8) for p in look[c]]
        near = np.stack([((lab - p) ** 2).sum(2) for _, p in refs], -1).argmin(-1)
        cls = np.array([c for c, _ in refs])[near]
        hue = lambda q: np.arctan2(q[2] - 128, q[1] - 128)
        own = [hue(cv2.cvtColor(np.uint8([[[int(h[i:i + 2], 16) for i in (5, 3, 1)]]]), cv2.COLOR_BGR2LAB)[0, 0].astype(float)) for h in M['colors']]
        named = [int(np.argmin([abs(np.angle(np.exp(1j * (hue(p) - o)))) for o in own])) == c for c, p in refs]
        print(name, f'named {sum(named)}/{len(named)}', [('Y LG DG LB DB V R O'.split()[c]) for (c, _), ok in zip(refs, named) if not ok], flush=True)
        for kind in ('right', 'wrong'):
            who, pic = render(M[kind], cam, M['colors'], table)
            want = np.array([-1 if c is None else c for row in table for c in row] + [-1])[who]
            # The outermost 4 % of the ball, seen at a glancing angle, counts for nobody.
            yy, xx = np.mgrid[:S, :S]
            inside = (np.hypot(xx - cam[3], yy - cam[4]) < .96 * cam[5]) & (who >= 0) & (want >= 0)
            out = {}
            def note(label, each):
                out[label], out[f'{label} iou'] = round(float(np.mean(each)), 3), round(float(np.mean([d / (2 - d) for d in each])), 3)
            note('all', [dice(inside & (want == c), inside & (cls == c)) for c in range(8) if look[c] and (inside & (want == c)).sum() > 1500])
            if name in TURNED:
                ball = np.hypot(xx - cam[3], yy - cam[4]) < .96 * cam[5]
                each = {'caps': [], 'bands': []}
                for slot in range(32):
                    c, own_ = table[slot // 8][slot % 8], (who == slot) & ball
                    if c is None or not look[c] or own_.sum() < 1500:
                        continue
                    around = cv2.dilate(own_.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (91, 91))) > 0
                    each['bands' if slot // 8 in (1, 2) else 'caps'].append(dice(own_, around & ball & (cls == c) & ~((want == c) & (who != slot))))
                for label, d in each.items():
                    note(label, d)
            D = cv2.distanceTransform((~edges(photo)).astype(np.uint8), cv2.DIST_L2, 5)
            uv, vis = project(cam, point(np.radians(45 + 4 * (kind == 'wrong')), np.radians(np.arange(0, 360, 1.0))))
            out['cut'] = round(float(np.median(sample(D, uv)[vis > .15])), 2)
            scores[name][kind] = out
            print(name, kind, out, flush=True)
            if kind == 'right':
                line = cv2.morphologyEx(who.astype(np.int16), cv2.MORPH_GRADIENT, np.ones((2, 2))) > 0
                outlined = photo.copy()
                outlined[line] = 255
                cv2.imwrite(str(OUT / f'layover-{name}.png'), np.hstack([photo, pic, cv2.addWeighted(photo, .5, pic, .5, 0), outlined]))
    (OUT / 'scores.json').write_text(json.dumps(scores, indent=1))
