"""Lay the app's final meshes over photos of the real puzzles.
  npx vitest run -c tools/octa/vitest.config.ts export     (once, writes fit-out/octa/mesh/<puzzle>.json)
  python tools/octa/layover.py [photo|puzzle ...]          -> fit-out/<puzzle>/<photo>.png, fit-out/octa/layover.json
Only the camera is fitted: rotation, position, scale, distance and how far off the photo's axis the puzzle stands.
Shapes, cuts and borders are the app's. The model with every cut 10% further out gets its own best camera too.
Dice compares sticker pixels of photo and model over the whole puzzle ("all") and over the faces seen at less than
60 degrees ("square"), and per kind of piece."""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np, cv2
cv2.setNumThreads(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photo as P
from stella import Stella
IDS = {'om1': 'octahedral-mixup-1', 'om1p': 'octahedral-mixup-1-plus', 'om2': 'octahedral-mixup-2', 'om2p': 'mike-armbrust-octahedral-mixup', 'om3': 'octahedral-mixup-3', 'om4': 'octahedral-mixup-4', 'om30': 'octahedral-mixup-30deg', '4d8': 'mefferts-4d8'}
def mesh(d):
    n = np.array([f['n'] for f in d['faces']], float); st = []
    for p in d['pieces']:
        for s in p['stickers']:
            Q = np.array(s['at']); m = n[s['face']] / np.linalg.norm(n[s['face']]); u = np.cross(m, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(m, u)
            h = cv2.convexHull(np.stack([Q @ u, Q @ w], 1).astype(np.float32), returnPoints=False)[:, 0]; st.append((s['face'], s['family'], Q[h]))
    if 'tip' in d['pieces'][0]:   # the 4D8 is not convex: its tips are drawn one by one, nearest last
        k = 0; tips = []
        for p in d['pieces']: tips.append((np.array(p['tip'] or [0, 0, 0], float), np.array(p['body']), st[k:k + len(p['stickers'])])); k += len(p['stickers'])
        return Stella([t for t in tips if t[2]], np.vstack([t[1] for t in tips if not t[2]]), [(f['n'], f['d']) for f in d['faces']])
    body = np.array([v for p in d['pieces'] for v in p['body']]); r = np.linalg.norm(body, axis=1)
    return P.Shape([(f['n'], f['d']) for f in d['faces']], body[r > .5 * r.max()], st)
def job(k):
    p, img, mask = P.load(k); name = IDS[p['puzzle']]; d = json.load(open(f'fit-out/octa/mesh/{name}.json')); flat = 'hull' not in p; res = {}; pics = [img]; ok = mask != 3
    start = json.load(open('fit-out/octa/fit.json'))[k]['cam']
    # faces in deep shadow cannot be told from the black plastic: their stickers are darker than the mask's floor
    m = mesh(d['right']); val = img.max(2); r = [P.render(m, start, mask.shape, lambda s, c, i=i: s[0] == i and c > .03) == 2 for i in range(len(m.n))]; skip = [i for i, q in enumerate(r) if np.count_nonzero(q) > 200 and np.median(val[q]) < 55]
    for which in ('right', 'wrong'):
        m = mesh(d[which]); R = m.R; cam = np.array([.03, .03, .03, 3, 3, 3, .02 / R, .04, .04])
        x, _ = P.refine(lambda _: m, res['right']['cam'] if which == 'wrong' else start, cam, mask, outline=.5 if flat else .1, levels=((2.5, 240), (1.5, 450), (1., 700)), rounds=1, skip=skip)
        r = P.render(m, x, mask.shape); fm, f = P.face_map(m, x, mask.shape); bad = np.isin(fm, [i + 1 for i in skip]) | ~ok; see = np.isin(fm, np.nonzero(f > .5)[0] + 1) & ~bad; A, B = mask == 2, r == 2; fam = {}
        for q in sorted({s[1] for s in m.st}):   # each photo sticker pixel goes with the nearest model sticker of its face
            lab = P.render(m, x, mask.shape, lambda s, c: s[1] == q and c > .5) == 2; oth = P.render(m, x, mask.shape, lambda s, c: s[1] != q and c > .5) == 2
            if np.count_nonzero(lab) < 30: continue
            near = cv2.distanceTransform((~lab).astype(np.uint8), cv2.DIST_L2, 5) <= cv2.distanceTransform((~oth).astype(np.uint8), cv2.DIST_L2, 5) if oth.any() else np.ones_like(lab); fam[q] = round(P.dice(A & near & see, B & near & see), 3)
        res[which] = dict(cam=[float(v) for v in x], all=round(P.dice(A & ~bad, B & ~bad), 3), square=round(P.dice(A & see, B & see), 3), families=fam, shadow=skip, **({'outline': round(P.dice((mask > 0) & ok, (r > 0) & ok), 3)} if flat else {}))
        pics.append(P.sheet(img, mask, r)[:, img.shape[1]:])
    os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/{k}.png', np.hstack(pics)); return k, p['puzzle'], res
if __name__ == '__main__':
    a = sys.argv[1:]; ks = [k for k in P.PHOTOS if not a or k in a or P.PHOTOS[k]['puzzle'] in a]; path = 'fit-out/octa/layover.json'; out = json.load(open(path)) if os.path.exists(path) else {}
    with ProcessPoolExecutor(min(len(ks), max(2, os.cpu_count() - 3))) as ex:
        for q in as_completed([ex.submit(job, k) for k in ks]):
            k, z, r = q.result(); out[k] = r; a, b = r['right'], r['wrong']
            print(f"{k:4} {z:5} all {a['all']:.3f} square {a['square']:.3f} outline {a.get('outline', '-')} | wrong {b['all']:.3f} {b['square']:.3f} | " + ' '.join(f'{x}:{v}' for x, v in a['families'].items()) + (f" | in shadow: {a['shadow']}" if a['shadow'] else ''), flush=True)
    json.dump(out, open(path, 'w'), indent=1)
