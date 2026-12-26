"""Fits half the thickness of the body and the reach of the pins on photos taken at an angle, in pitches, with the app's own model.
python tools/clocks/thick.py <dev server url> <id> <photo number> [id number ...]"""
import sys; sys.path.insert(0, 'tools/clocks')
import layover as Y
from layover import *
url = sys.argv[1]
for name, k in zip(sys.argv[2::2], sys.argv[3::2]):
    k = int(k); own = [(fit, ph, ph[4] if len(ph) > 4 else 1) for ph in PHOTOS[name]] + [(fit_corners, ph, ph[2]) for ph in CORNERS.get(name, [])]
    how, ph, side = own[k]; r = how(name, ph); im = r['im']; h, w = im.shape[:2]; n = len(L[name]['pins']); o = outline(im, 'qiyi' not in name); H = r['H']
    halves = [.24, .28, .32, .36, .40, .44, .48, .52]; reaches = [.22, .27, .32, .37, .42]; jobs = []; Y.HALF = lambda _: 0; keep = cameras(r, name)
    def job(tag, c, half, reach):
        # The dials stay where they are; the body grows backwards from them.
        P = np.array(c[1]); up = P[:, 2]; V = np.c_[P[:, :3], P[:, 3] - up * half].tolist()
        jobs.append((f'thick-{tag}.png', dict(id=name, side=side, w=w, h=h, view=V, up=[side > 0] * n if name else [], labels=True, half=half, reach=reach)))
    for i, c in enumerate(keep):
        for a in halves: job(f'{i}-{a}', c, a, .3)
    for d in (0,): draw(jobs, url)
    near = np.linalg.norm(im - r['dial'], axis=2) < np.linalg.norm(im - r['plate'], axis=2); got = []
    l, m = o if o else (None, 0)
    for i, c in enumerate(keep):
        for a in halves:
            b = labels(f'thick-{i}-{a}')['body']
            if l is None: got.append((0, i, a)); continue
            q = np.bincount(l[b], minlength=m + 1); q[0] = 0; got.append((dice(b, l == q.argmax()), i, a))
    got.sort(reverse=True); print(name, k, 'half', [(round(float(s), 3), round(keep[i][0] / max(w, h), 1), a) for s, i, a in got[:5]])
    _, i, a = got[0]; jobs = []
    for q in reaches: job(f'r{q}', keep[i], a, q)
    draw(jobs, url); res = []; ins = np.zeros((h, w), np.uint8); t = np.arange(0, 6.3, .2); R = float(np.median(r['r'])) + .02
    for d in L[name]['dials']: cv2.fillPoly(ins, [project(H, np.array(d) + R * np.c_[np.cos(t), np.sin(t)]).astype(np.int32)], 1)
    dark = im.sum(2) < 230; zone = np.zeros((h, w), np.uint8)
    for d in L[name]['pins']: cv2.fillPoly(zone, [project(H, np.array(d) + .5 * np.c_[np.cos(t), np.sin(t)]).astype(np.int32)], 1)
    for q in reaches: res.append((round(float(dice(labels(f'thick-r{q}')['pin'] & (zone > 0) & (ins == 0), (near | dark) & (zone > 0) & (ins == 0))), 3), q))
    print('   reach', sorted(res, reverse=True))
