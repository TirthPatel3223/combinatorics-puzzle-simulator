"""Photo layover of the app's own meshes. Run from the repo root: python tools/cloveroct/layover.py [names]

Cameras come from final_fit.py (groove fit) and are refined on the sticker mask with the model held fixed; the
meshes are rendered through them (render.gen.ts) and the sticker masks compared. Sheets go to fit-out/cloveroct/.
Controls: CONE=0.55 TAG=_narrow rebuilds the model with a wrong cone (vitest.config.ts).
"""
import sys, json, os, subprocess, itertools
sys.path.insert(0, 'tools/cloveroct')
import cv2, numpy as np
import cams as C
OUT = 'fit-out/cloveroct/'
COL = {(1,1,1):'red',(1,1,-1):'green',(1,-1,-1):'yellow',(1,-1,1):'blue',(-1,-1,1):'orange',(-1,1,1):'pink',(-1,1,-1):'silver',(-1,-1,-1):'purple'}
SEEN = {
  'zii_01': {(1,1,1):'red',(1,1,-1):'green',(1,-1,1):'blue',(1,-1,-1):'yellow'},
  'zii_02': {(1,1,1):'silver',(-1,1,1):'green',(1,-1,1):'purple',(1,1,-1):'pink'},
  'zii_03': {(1,1,1):'yellow',(1,1,-1):'blue',(1,-1,1):'green',(1,-1,-1):'red'},
  'zii_05': {(1,1,1):'yellow',(-1,1,1):'blue',(1,-1,1):'purple',(-1,-1,1):'orange'},
  'cub_black': {(1,1,1):'yellow',(1,-1,1):'purple',(1,1,-1):'green',(1,-1,-1):'silver'},
  **C.TURNED_SEEN,
}
MOVES = {'zii_11': 'BU2-'}; PART = {'zii_11': ['BR', 95]}  # found by turned.py and part.py
ROT = []
for p in itertools.permutations(range(3)):
    for s in itertools.product((1, -1), repeat=3):
        m = np.zeros((3, 3)); m[range(3), p] = s
        if np.linalg.det(m) > 0: ROT.append(m)
def app_from_photo(name):
    ok = [g for g in ROT if all(COL[tuple(int(v) for v in g @ np.array(f))] == c for f, c in SEEN[name].items())]
    assert len(ok) >= 1, name; return ok[0]
def sticker(im, a, col):
    """Sticker pixels: brighter than halfway between the black plastic and the stickers of that side of the puzzle."""
    v = cv2.GaussianBlur(im, (0, 0), .6).max(2).astype(float); key = (col.astype(int) * [1, 256, 65536]).sum(2)
    _, lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    near = np.zeros(lab.max() + 1, int); near[lab[a]] = key[a]; side = near[lab]; core = cv2.erode(a.astype(np.uint8), np.ones((5, 5))) > 0; out = np.zeros_like(a)
    for k in np.unique(key[a]):
        m = side == k
        if (core & m).sum() < 40: continue
        s = np.median(v[core & m]); black = np.percentile(v[m & ~a & (cv2.dilate(a.astype(np.uint8), np.ones((5, 5))) > 0)], 10); out |= m & (v > (s + black) / 2)
    return out
def render(jobs):
    json.dump(jobs, open(OUT + f"cams{os.environ.get('TAG', '')}.json", 'w'))
    r = subprocess.run('npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts render.gen', shell=True, env={**os.environ, 'CAMS': OUT + f"cams{os.environ.get('TAG', '')}.json"}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-2000:])
def job(name, p, moves='', tag=''):
    im = cv2.imread(C.P + name + '.jpg'); R, _ = cv2.Rodrigues(p[:3].reshape(3, 1)); G = app_from_photo(name)
    return dict(out=OUT + 'r_' + name + tag, R=(R @ G.T).ravel().tolist(), t=p[3:6].tolist(), f=float(p[6]), cx=float(p[7]), cy=float(p[8]), W=im.shape[1], H=im.shape[0], moves=moves)
KINDS = ['tip','edge tip','petal','sliver','sliver','kite','horn','saddle','leaf bar','leaf tip','leaf tip','lens bar','lens tip','centre']
def score(name, tag='', sheet=True):
    im = cv2.imread(C.P + name + '.jpg'); o = OUT + 'r_' + name + tag
    mk = cv2.imread(o + '_mask.pgm', 0); col = cv2.imread(o + '.ppm'); ids = cv2.imread(o + '_id.pgm', 0)
    a = mk == 255; b = sticker(im, a, col) & (cv2.erode((mk > 0).astype(np.uint8), np.ones((3, 3))) > 0)
    d = lambda x, y: 2 * (x & y).sum() / max(1, x.sum() + y.sum())
    _, lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    near = np.zeros(lab.max() + 1, np.uint8); near[lab[a]] = ids[a]; fam = near[lab]
    per = {}
    for k in dict.fromkeys(KINDS):
        i = [j + 1 for j, n in enumerate(KINDS) if n == k]; per[k] = d(a & np.isin(ids, i), b & np.isin(fam, i))
    big = lambda q: sum(s[4] > 12 for s in cv2.connectedComponentsWithStats(q.astype(np.uint8), connectivity=4)[2][1:])
    if sheet:
        cs, _ = cv2.findContours(a.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); o2 = im.copy(); cv2.drawContours(o2, cs, -1, (255, 0, 255), 1)
        cv2.imwrite(OUT + f'layover_{name}{tag}.png', np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), o2]))
    return d(a, b), (a & b).sum() / (a | b).sum(), per, big(a), big(b), a.sum() / b.sum()
if __name__ == '__main__':
    d = np.load(OUT + 'border.npy', allow_pickle=True).item()
    names = sys.argv[1:] or [*d['cams'], 'cub_black', 'zii_11']; tag = os.environ.get('TAG', '')
    cam = {**d['cams'], **{n: C.load_cam(n) for n in names if n not in d['cams']}}
    if 'SKIP' not in os.environ: render([{**job(n, cam[n], MOVES.get(n, ''), tag), **({'part': PART[n]} if n in PART else {})} for n in names])
    for n in names:
        s = score(n, os.environ.get('TAG', '')); print(f"{n:10s} Dice {s[0]:.3f} IoU {s[1]:.3f} stickers {s[3]} vs {s[4]} area ratio {s[5]:.3f} | " + ' '.join(f'{k} {v:.2f}' for k, v in s[2].items()))
