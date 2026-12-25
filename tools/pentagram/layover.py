"""Photo layover of the app's own meshes, through the cameras of fit.py (run that first).
python tools/pentagram/layover.py    -> fit-out/pentagram/layover.png"""
import json, os, subprocess, sys
from model import *
KINDS = ['corner', 'triangle', 'tip', 'centre']
dice = lambda x, y: 2 * (x & y).sum() / max(1, x.sum() + y.sum())
fits = json.load(open(OUT + 'fit.json')); cams = []
for name in PHOTOS:
    im, *_ = load(name); H, W = im.shape[:2]; q = fits[name][1]; rot, t, f, c = camera(q[:9], (W / 2, H / 2))
    cams.append(dict(name=name, q=q, out=OUT + 'lay_' + name.replace(' ', '_'), R=rot.ravel().tolist(), t=t.tolist(), f=f, cx=c[0], cy=c[1], W=W, H=H))
json.dump(cams, open(OUT + 'cams.json', 'w'))
r = subprocess.run('npx vitest run --disable-console-intercept -c tools/pentagram/vitest.config.ts render', shell=True, env={**os.environ, 'CAMS': OUT + 'cams.json'}, capture_output=True, text=True, encoding='utf-8')
if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-2000:])
sheet = []
for cam in cams:
    im, *_ = load(cam['name']); col = cv2.imread(cam['out'] + '.ppm'); mk = cv2.imread(cam['out'] + '_mask.pgm', 0); ids = cv2.imread(cam['out'] + '_id.pgm', 0); H, W = mk.shape
    b = (sticker_mask(im) > .5) & (mk > 0); a = mk == 255
    _, lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    near = np.zeros(lab.max() + 1, np.uint8); near[lab[a]] = ids[a]; fam = near[lab]
    per = ' '.join('%s %.3f' % (k, dice(a & (ids == i + 1), b & (fam == i + 1))) for i, k in enumerate(KINDS))
    yy, xx = np.mgrid[0:H, 0:W]; q = cam['q']; ctl = []; o, d = rays(q[:9], xx, yy, (W / 2, H / 2)); den = d @ F.T
    # the face seen most nearly straight on, scored by itself; controls: ideal stickers with the cut 3 % off
    with np.errstate(divide='ignore', invalid='ignore'): s = (1 - F @ o) / den
    face = np.where(den < 0, s, -np.inf).argmax(-1); front = max(range(12), key=lambda f: ((face == f) & (mk > 0)).sum()); sel = face == front
    for k in (1, .97, 1.03):
        m, hit = model(q[:9], xx, yy, (W / 2, H / 2), d=CRIT * k, m=q[10], me=q[11]); ctl.append('%.3f' % dice((m > .5) & hit, b))
    n = lambda q: sum(s[4] > 40 for s in cv2.connectedComponentsWithStats(q.astype(np.uint8))[2][1:])
    print(f"{cam['name']:18s} {PHOTOS[cam['name']][2]:8s} Dice {dice(a, b):.3f} IoU {(a & b).sum() / (a | b).sum():.3f} | front face {dice(a & sel, b & sel):.3f} | {per} | stickers {n(a)} vs {n(b)} | ideal at 100/97/103 %: {' '.join(ctl)}")
    cs, _ = cv2.findContours(a.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); ov = im.copy(); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    row = np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), ov]); sheet.append(cv2.resize(row, (3200, int(row.shape[0] * 3200 / row.shape[1])), interpolation=cv2.INTER_AREA))
cv2.imwrite(OUT + 'layover.png', np.vstack(sheet))
