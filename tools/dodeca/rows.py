"""Depths of the straight cuts of a many-layered Megaminx, read off a photo.
  python tools/dodeca/rows.py <key> ...      keys in PHOTOS
The camera comes from the outline and the colours of the faces (fit.py, no cuts). Every face seen is laid flat, dark lines
are brought out, and their darkness is averaged along the lines parallel to each edge, by depth n.x of the plane through
them. Peaks are the cuts; a first row and an even step after it are then fitted to them all."""
import sys, os, json, numpy as np, cv2, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import fit
from seams import flats, S
from model import *
D = 'dev-assets/dodeca27/'
PHOTOS = {
 'exa-04': (5, 'photos/cut/exa-04.png', None), 'exa-s': (5, 'photos/shengshou-examinx/00.jpg', [.56, .24, .99, .82]), 'zet-s': (6, 'photos/shengshou-zettaminx/00.jpg', [.5, .24, .97, .88]), 'zet-01': (6, 'museum/10786-01.jpg', None), 'zet-02': (6, 'museum/10786-02.jpg', None),
 'yot-s': (7, 'photos/shengshou-yottaminx/00.jpg', [.48, .25, .97, .96]), 'yot-03': (7, 'museum/01185-03.jpg', [0, .2, .435, .85]), 'yot-01': (7, 'museum/01185-01.jpg', None),
 'ron-06a': (8, 'photos/shengshou-ronnaminx/06.jpg', [.14, .425, .49, .68]), 'ron-06b': (8, 'photos/shengshou-ronnaminx/06.jpg', [.53, .425, .99, .68]),
}
if __name__ == '__main__':
    for key in sys.argv[1:]:
        n, path, box = PHOTOS[key]; torch.set_grad_enabled(True); r = fit('none', D + path, box, quiet=True); fl = flats(r, 3); bins = np.linspace(.55, 1, 361); mid = (bins[1:] + bins[:-1]) / 2; prof = []; pics = []
        for f, P, ok, hat, pic in fl:
            h = hat.cpu().numpy(); o = ok.cpu().numpy(); near = torch.nonzero((F @ F[f] > .4))[:, 0].tolist()
            for g in near:
                d = (P @ F[g]).cpu().numpy(); others = [(P @ F[k]).cpu().numpy() for k in near if k != g]; use = (P.cpu().numpy() @ F.cpu().numpy().T).copy(); use[:, f] = 0; m = (use.max(1) < .995); i = np.digitize(d[m], bins) - 1; w = np.bincount(i.clip(0, 359), h[m], 360) / np.maximum(1, np.bincount(i.clip(0, 359), None, 360)); prof.append(w)
            pics.append(pic)
        prof = np.array(prof); prof = prof / prof.std(1, keepdims=True); best = None
        smooth = np.stack([np.interp(mid, mid, cv2.GaussianBlur(p[None].astype(np.float32), (0, 0), 1.2)[0]) for p in prof])
        def score(c): return float(np.mean([np.interp(c, mid, p) - np.interp(np.r_[c[0] + (c[0] - c[1]) / 2, (c[1:] + c[:-1]) / 2], mid, p) for p in smooth]))
        for c1 in np.arange(.8, .97, .002):
            for cn in np.arange(.6, .72, .002):
                v = score(np.linspace(c1, cn, n))
                if best is None or v > best[0]: best = (v, c1, cn)
        c = np.linspace(best[1], best[2], n); free = []
        for k in c: near = np.abs(mid - k) < .006; free.append(round(float(mid[near][smooth.mean(0)[near].argmax()]), 4))
        print(key, n, 'loss', r['loss'], 'score', round(best[0], 3), 'even', np.round(c, 4).tolist(), 'peaks', free, flush=True)
        big = np.hstack([cv2.resize(p, (420, 420)) for p in pics]); g = np.zeros((120, 1260), np.uint8); y = smooth.mean(0); y = (y - y.min()) / np.ptp(y)
        for x in range(1259): g[119 - int(118 * np.interp(.55 + .45 * x / 1259, mid, y)):, x] = 255
        for k in c: g[:, int((k - .55) / .45 * 1259)] = 120
        cv2.imwrite(f'fit-out/dodeca/rows-{key}.png', np.vstack([big, np.repeat(g[..., None], 3, 2)])); json.dump(dict(cam=r['cam'], photo=D + path, box=box, even=c.tolist()), open(f'fit-out/dodeca/rows-{key}.json', 'w'))
