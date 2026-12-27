"""Lays an open puzzle's final mesh (layover.gen.ts) over its photos by the areas of its colours: python tools/assorted/frame.py [id [mesh]]

lay.py finds a camera by the outline and by lines, of which open frames have too many. Here the camera in photos.json (from the
tips and the middles of the edges) is refined until the coloured areas cover each other best; only the camera moves. Writes
fit-out/<id>/layover.png and scores.json: Dice of all that is coloured (areas), and the mean over the colours (faces)."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import minimize
from layover import render
B = 'dev-assets/misc41/'
def kinds(im):
    """0 yellow, 1 red, 2 blue, 3 green, 4 dark, -1 the backdrop."""
    h, s, v = np.moveaxis(cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int), 2, 0); out = np.full(h.shape, -1); c = (s > 95) & (v > 60)
    for k, (a, b) in enumerate(((21, 33), (0, 21), (80, 125), (33, 80))): out[c & (h >= a) & (h < b)] = k
    out[c & (h > 165)] = 1; out[(v <= 75) & (out < 0)] = 4; return out
def run(job):
    name, mesh, arg = job; cv2.setNumThreads(1); f, *flags = arg.split('!'); cam = np.array([float(x) for x in next(q for q in flags if q.startswith('cam='))[4:].split(',')])
    M = json.load(open(f'fit-out/assorted/mesh/{mesh}.json')); im = cv2.imread(B + f); im = cv2.resize(im, (640, 640 * im.shape[0] // im.shape[1]), interpolation=cv2.INTER_AREA); hh, ww = im.shape[:2]
    pal = np.array([[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in M['colors']] + [[24, 22, 20]], np.uint8); cls = np.append(kinds(pal[None])[0], -1); cls[-2] = 4
    small = {w: kinds(cv2.medianBlur(cv2.resize(im, (w, w * hh // ww), interpolation=cv2.INTER_AREA), 3)) for w in (160, 320, 640)}
    def look(which, c, w):
        t, _ = render(M[which], c, (w, w * hh // ww), 1, lambda p: p); return np.where(t == -2, -1, cls[np.where(t < 0, len(pal) - 1, t)])
    def score(which, c, w):
        a, b = look(which, c, w), small[w]; one = [2 * ((a == k) & (b == k)).sum() / max(1, (a == k).sum() + (b == k).sum()) for k in range(4)]; big = [k for k in range(4) if (b == k).sum() > .01 * b.size]
        A, D = (a >= 0) & (a < 4), (b >= 0) & (b < 4); return 2 * (A & D).sum() / max(1, A.sum() + D.sum()), float(np.mean([one[k] for k in big]))
    step = np.array([.05, .05, .05, .02, .02, .06, .06])
    for w, n in ((160, 220), (320, 90)):
        r = minimize(lambda c: -sum(score('right', c, w)), cam, method='Nelder-Mead', options=dict(maxfev=n, initial_simplex=np.vstack([cam] + [cam + step * np.eye(7)[k] for k in range(7)]))); cam = r.x; step = step / 4
    out = {w: dict(zip(('areas', 'faces'), (round(x, 3) for x in score(w, cam, 640)))) for w in ('right', 'wrong') if M.get(w)}
    t, who = render(M['right'], cam, (ww, hh), 1, lambda p: p); model = np.where((t == -2)[..., None], 255, pal[np.where(t < 0, len(pal) - 1, t)]).astype(np.uint8); e = (cv2.Laplacian((who * 7 + t).astype(np.float32), cv2.CV_32F) != 0)
    over = im.copy(); over[e] = (255, 0, 255); model[e] = 0; return f, out, np.hstack([im, model, over])
if __name__ == '__main__':
    name = sys.argv[1] if len(sys.argv) > 1 else 'fangshi-limcube-2x2-frame-pyraminx'; mesh = sys.argv[2] if len(sys.argv) > 2 else name; J = json.load(open('tools/assorted/photos.json'))[name]
    with ProcessPoolExecutor(3) as ex: R = list(ex.map(run, [(name, mesh, a) for a in J]))
    os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack([r[2] for r in R])); json.dump({r[0]: r[1] for r in R}, open(f'fit-out/{name}/scores.json', 'w'), indent=1)
    for r in R: print(mesh, r[0].split('/')[-1], r[1])
