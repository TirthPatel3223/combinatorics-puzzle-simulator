"""Layovers of the Overlapping Cube family, one photo after another in one process (after overlapping.ts).
  python tools/bandaged/layover_overlapping.py fit [part of a name...]     fits the ball's radius on all photos: fit.json
  python tools/bandaged/layover_overlapping.py score [part of a name...]   scores the model with that radius: scores.json and sheets
These puzzles are large areas of one colour. Dice of the colours tells whether the shape is right, so its wrong model is one with
a smaller ball; it cannot see a cut between two parts of one colour. 'lines' can: how much darker the photo is along the borders
of the model's parts than beside them, in grey levels, for the model and with its cuts pushed out or in.
Photos lie in dev-assets/tony29/photos: tony-* = TheCubicle, lm_* = Los Mundos de Rubik, ci_* = CubeIn."""
import sys, os, json, subprocess, time
import numpy as np
sys.path.insert(0, 'tools/bandaged'); import layover as L, cv2
cv2.setNumThreads(1)
UP = (0, 1, 0); D = '../tony29/photos/'
def ph(mesh, photo, box, at, **more): return (mesh, D + photo, box, 0, 0, {'at': (at, UP), 'hollow': 1, **more})
MINE = [
    ph('tony-ball-in-cube', 'lm_bic_2545.jpg', (.144, .125, .875, .875), (-.12, .45, 1)),
    ph('tony-ball-in-cube@chequer', 'tony-ball-in-cube_0.jpg', (.505, .19, .975, .885), (1, .7, 1)),
    ph('tony-v-dome-cube', 'lm_dome_4450.jpg', (.087, .055, .923, .955), (-.5, .35, 1)),
    ph('tony-v-dome-cube@base', 'tony-v-dome-cube_0.jpg', (.522, .245, .963, .875), (1, .5, 1)),
    ph('tony-v-robot-cube@head', 'tony-v-robot-cube_0.jpg', (.515, .245, .953, .85), (1, .5, 1)),
    ph('tony-v-robot-cube@other', 'lm_rob_4459.jpg', (.05, .06, .98, .955), (-.5, .45, 1)),
    ph('tony-v-robot-cube@plain', 'lm_rob_4460.jpg', (.045, .06, .935, .925), (-.4, .35, 1)),
    ph('tony-v-robot-cube@half', 'ci_rob_0.jpg', (.415, .35, .94, .857), (.6, .6, 1), swap={0: 3, 1: 2, 2: 1, 3: 0, 4: 5, 5: 4}),
    ph('tony-trophy-infinity-cube', 'tony-trophy-infinity-cube_0.jpg', (.515, .245, .96, .868), (1, .45, 1)),
    ph('tony-trophy-infinity-cube', 'lm_inf_4453.jpg', (.04, .055, .945, .932), (-.6, .4, 1)),
]
L.P = MINE; L.OUT = 'fit-out/bandaged/overlapping/'; os.makedirs(L.OUT, exist_ok=True); L.OLD = {}; os.environ['NOWRONG'] = '1'
RADII = ('1.9', '1.95', '2', '2.05', '2.1', '2.15', '2.2'); SMALL = '1.8'; PUSH = (-.05, -.025, 0, .025, .05)

def lines(name, swap, cam, photo, push, k=2):
    """push: the cuts at 1 move out by twice this, those at 1/3 by this; faces and middle stay."""
    J = json.load(open(f'fit-out/bandaged/mesh/{name}.json')); p = np.array(J['p']).reshape(-1, 3, 3); ln = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1); m = L.Mesh(name, False, swap); own = np.array(J['piece'])[ln > 1e-9]
    m.p = m.p + push * 2 * np.sin(np.pi * m.p / 2) * (np.abs(m.p) < 2); im = L.FINE[photo]; t = L.view(m, cam, (im.shape[0] // k, im.shape[1] // k), k); part = np.where(t >= 0, own[np.maximum(t, 0)], -1)
    border = np.zeros(part.shape, bool)
    for ax in (0, 1): q = np.roll(part, 1, ax); border |= (q != part) & (q >= 0) & (part >= 0)
    inner = cv2.erode((part >= 0).astype(np.uint8), np.ones((15, 15))) > 0; near = cv2.dilate(border.astype(np.uint8), np.ones((3, 3))) > 0; far = cv2.dilate(border.astype(np.uint8), np.ones((9, 9))) == 0
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); dark = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, np.ones((15, 15))).astype(float); return float(dark[near & inner].mean() - dark[far & inner].mean())

def todo(): return [(n, p) for n, p in enumerate(MINE) if not sys.argv[2:] or any(a in p[0] + ' ' + p[1] for a in sys.argv[2:])]
def at(n, size): os.environ['TRY'] = '~' + size; return L.one(n)
if __name__ == '__main__':
    start = time.time(); fit = L.OUT + 'fit.json'
    if sys.argv[1] == 'fit':
        rows = {}
        for n, p in todo():
            q = at(n, '2'); L.OLD[q['key']] = q; p[5]['lens'] = (1,); rows[p[1]] = [q['right'] if r == '2' else at(n, r)['right'] for r in RADII]
            a, b, _ = np.polyfit([float(r) for r in RADII], rows[p[1]], 2); print(f"{p[0]:32s} {p[1][17:]:32s} " + ' '.join(f'{r}:{d:.4f}' for r, d in zip(RADII, rows[p[1]])) + f'  best {-b / 2 / a:.3f}   {time.time() - start:.0f} s', flush=True)
        mean = np.mean(list(rows.values()), 0); a, b, _ = np.polyfit([float(r) for r in RADII], mean, 2); best = round(float(-b / 2 / a), 2) if a < 0 else float(RADII[int(np.argmax(mean))]); best = min(max(best, float(RADII[0])), float(RADII[-1]))
        print('mean ' + ' '.join(f'{r}:{d:.4f}' for r, d in zip(RADII, mean)), 'best', best); json.dump({'best': f'{best:g}', 'rows': rows}, open(fit, 'w'))
    else:
        best = json.load(open(fit))['best']; subprocess.run(f'npx vite-node tools/bandaged/overlapping.ts {best}', shell=True, check=True, stdout=subprocess.DEVNULL); file = L.OUT + 'scores.json'; out = {}
        for n, p in todo():
            small = at(n, SMALL)['right']; L.BEST.clear(); q = at(n, best); out[p[1]] = dict(q, small=small, lines=[round(lines(p[0] + '~' + best, p[5].get('swap'), np.array(q['cam']), p[1], w), 2) for w in PUSH]); json.dump(out, open(file, 'w'))
            print(f"{n:2d} {p[0]:32s} {p[1][17:]:32s} dice {q['right']:.3f}  ball {SMALL}: {small:.3f}  outline {q['outline']:.3f}  lines, cuts pushed {PUSH}: {out[p[1]]['lines']}   {time.time() - start:.0f} s", flush=True)
