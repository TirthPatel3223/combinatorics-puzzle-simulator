"""Which disc is turned on a photo, and by how much: python tools/petals/turned.py  (camera and colours from tools/rounds/photos.json).
Every disc is tried at every angle; the best single turn is kept, and then a second one is looked for on top of it."""
import sys, json, os; sys.path[:0] = ['tools/rounds', 'tools/assorted']; sys.stdout.reconfigure(encoding='utf-8')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
import lay; classes, ROOT = lay.classes, lay.ROOT
from layover import render, dice
from pose import load, project
def turn(P, c, a): t = np.radians(a); x, z = P[:, 0] - c[0], P[:, 2] - c[1]; return np.c_[c[0] + np.cos(t) * x - np.sin(t) * z, P[:, 1], c[1] + np.sin(t) * x + np.cos(t) * z]   # clockwise from above
def run(job):
    name, k, grips = job; cv2.setNumThreads(1); p = json.load(open('tools/rounds/photos.json'))[name][k]; M = json.load(open(f'fit-out/assorted/mesh/{name}.json')); im = load(f"{ROOT}/vpcircles/{p['photo']}"); h, w = im.shape[:2]; look = p['look']; cls = classes(im, look); of = np.array([look.index(p['as'][c]) if c in p['as'] else 0 for c in M['colors']] + [0]); cam = np.array(p['cam'], float)
    s = .5; W, H = int(w * s), int(h * s); small = cv2.resize(cls.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST); names = M['names']; n = sum(1 for q in M['kinds'] if q < len(names))
    base = []
    for b in M['right'][:n]:
        P = np.array(b['p']).reshape(-1, 3); T = np.array(b['i']).reshape(-1, 3); c = np.array(b['c']); keep = (c[T[:, 0]] >= 0) & (P[T][:, :, 1].min(1) > .09); base.append(dict(P=P, i=T[keep].ravel().tolist(), c=b['c']))
    def score(Q, cam=cam):
        tag, who = render([dict(p=q.ravel(), i=b['i'], c=b['c']) for q, b in zip(Q, base)], cam, (W, H), 1, lambda q: q); m = np.where(who < 0, 0, of[tag]); return np.mean([dice(m == i, small == i) for i in np.unique(of) if i and look[i] not in p['skip']])
    mid = lambda q: (q[:, [0, 2]].max(0) + q[:, [0, 2]].min(0)) / 2
    Q = [b['P'] for b in base]; best = score(Q); out = [(None, 0, round(float(best), 3))]
    for depth in range(2):
        found = None
        for g, c in grips:
            on = [np.hypot(*(mid(q) - c)) < 1 - .02 for q in Q]
            for a in range(6, 360, 6):
                v = score([turn(q, c, a) if o else q for q, o in zip(Q, on)])
                if v > best + .01: best, found = v, (g, c, a, on)
        if not found: break
        g, c, a, on = found; tries = [(score([turn(q, c, x) if o else q for q, o in zip(Q, on)]), x) for x in np.arange(a - 5, a + 5.1, 1)]; best, a = max(tries); Q = [turn(q, c, a) if o else q for q, o in zip(Q, on)]; out.append((g, float(a), round(float(best), 3)))
    return name, p['photo'], out
if __name__ == '__main__':
    import re
    src = open('src/rounds/puzzles/petals.data.ts').read(); jobs = []
    for n in sys.argv[1:] or ['mini-geranium', 'pocket-geranium', 'geranium-puzzle', 'geranium-plus']:
        s = src[src.index(f"'{n}': {{"):]; f = lambda k: np.array(json.loads(re.search(k + r': (\[.*?\]),\n', s).group(1))).reshape(-1, 2); d, e = f('discs'), f('hidden'); q = np.r_[d, e]; m = (q.min(0) + q.max(0)) / 2; i = 'verypuzzle-' + n.replace('-puzzle', '')
        jobs += [(i, 0, [('ABCDEFGHIJK'[j], ((c - m) * [1, -1]).tolist()) for j, c in enumerate(d)])]
    with ProcessPoolExecutor(6) as ex:
        for r in ex.map(run, jobs): print(*r, flush=True)
