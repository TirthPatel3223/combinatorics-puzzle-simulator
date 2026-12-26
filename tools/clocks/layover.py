"""Lays the app's own model over the product photos. python tools/clocks/layover.py <dev server url> [id ...]
The dials found in a photo say where their plane is. The direction out of it depends on the focal length, which a nearly straight
view hardly shows, and on which of two mirror poses it is; of those candidates the one that covers the outline best is kept. The page layover.html draws the model on the graphics card.
Dice: `body` the whole outline (plain backgrounds only), `dials` the dial faces with their hands, `hands` the pointers or the line
of a maze. Run tools/clocks/specs.gen.ts first. Writes fit-out/clocks/layover/<id>-<k>.png (photo, model, borders of the model on the photo) and scores.json."""
import os, subprocess, sys; sys.path.insert(0, 'tools/clocks')
from fit import *
OUT = 'fit-out/clocks/layover'; os.makedirs(OUT, exist_ok=True)
SPECS = json.load(open('fit-out/clocks/specs.json')); HALF = lambda name: SPECS[name]['half']

def cameras(r, name):
    """Every candidate as (focal length, 3 x 4 matrix from the model to pixels). The plane of the dials goes exactly where the fit has
    it, so a cropped photo does no harm; the camera only says where the direction out of that plane goes."""
    h, w = r['im'].shape[:2]; D = np.array(L[name]['dials']); H = r['H'] / r['H'][2, 2]; img = project(H, D).astype(np.float64); out = []
    for k in (1.2, 1.7, 2.4, 3.4, 5, 8, 14):
        f = k * max(w, h); K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1.]])
        n, rs, ts, errs = cv2.solvePnPGeneric(np.c_[D, np.zeros(len(D))], img, K, None, flags=cv2.SOLVEPNP_IPPE)
        for rv, t, e in zip(rs, ts, errs):
            R = cv2.Rodrigues(rv)[0]; z = float(t[2, 0]); up = K @ R[:, 2]
            out.append((float(e[0]), f, np.c_[H[:, :2] * z, up, H[:, 2] * z - up * HALF(name)].tolist()))
    best = min(o[0] for o in out); return [o[1:] for o in out if o[0] < best * 1.6 + .4]

def draw(jobs, url):
    todo = [{'url': 'tools/clocks/layover.html', 'load': 2500, 'steps': [{'js': f'draw({json.dumps(a)})', 'save': n} for n, a in jobs]}]
    json.dump(todo, open(OUT + '/job.json', 'w'))
    r = subprocess.run(['node', 'tools/clocks/shot.mjs', url, OUT, OUT + '/job.json'], capture_output=True, text=True, encoding='utf8', env={**os.environ, 'GPU': '1'})
    if 'no console errors' not in r.stdout: print(r.stdout[-1500:], r.stderr[-500:])

def labels(n):
    m = np.array(Image.open(f'{OUT}/{n}.png').convert('RGB')).astype(int)
    return dict(body=~((m > 240).all(2)), dial=(m[..., 0] > 200) & (m[..., 1] < 90), pin=(m[..., 1] > 200) & (m[..., 0] < 90), hand=(m[..., 2] > 200) & (m[..., 0] < 90))
dice = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum())

def outline(im, colour):
    """The clock on a plain background, or None."""
    e = np.concatenate([im[:10].reshape(-1, 3), im[-10:].reshape(-1, 3), im[:, :10].reshape(-1, 3), im[:, -10:].reshape(-1, 3)]); bg = np.median(e, axis=0)
    if np.mean(np.linalg.norm(e - bg, axis=1) < 40) < .8: return None
    # Colourful, or black like the gears; a shadow on the table is neither. A white QiYi case only shows against a white background.
    f = im - (bg - bg.mean()); on = f.max(2) - f.min(2) > 30
    skin = (im[..., 0] > im[..., 1] + 8) & (im[..., 1] > im[..., 2]) & (im[..., 0] > 90) & (im[..., 1] > 60); on &= ~skin
    if bg.min() > 245 and not colour: on = np.linalg.norm(im - bg, axis=2) > 34
    fg = ndimage.binary_fill_holes(ndimage.binary_opening(ndimage.binary_closing(on | (im.sum(2) < 150) & ~skin, iterations=2), iterations=3)); l, n = ndimage.label(fg)
    return l, n

if __name__ == '__main__':
    url = sys.argv[1]; names = sys.argv[2:] or list(PHOTOS); P = {}; jobs = []
    for name in names:
        own = [(fit, ph, ph[4] if len(ph) > 4 else 1) for ph in PHOTOS[name] if 'maze-4x4' not in name] + [(fit_line if len(ph[1]) > 8 else fit_corners, ph, ph[2]) for ph in CORNERS.get(name, [])]
        for k, (how, ph, side) in enumerate(own):
            r = how(name, ph); print(f"{name}-{k} dials found {r['inliers']}/{len(L[name]['dials'])} mean error {r['err'].mean():.4f}")
            key = f'{name}-{k}'; h, w = r['im'].shape[:2]; P[key] = dict(r=r, name=name, side=side, cams=cameras(r, name), n=len(L[name]['pins']))
            p = P[key]; p['args'] = lambda cam, up, lb, p=p, w=w, h=h, name=name: dict(id=name, side=p['side'], w=w, h=h, view=cam[1], up=[bool(u) == (p['side'] > 0) for u in up], labels=lb)
            for i, c in enumerate(p['cams']):
                for u in (0, 1): jobs.append((f'{key}-c{i}u{u}.png', p['args'](c, [u] * p['n'], True)))
    draw(jobs, url); jobs = []
    for key, p in P.items():
        im, H, name = p['r']['im'], p['r']['H'], p['name']; h, w = im.shape[:2]; o = outline(im, 'qiyi' not in name); best = None
        near = np.linalg.norm(im - p['r']['dial'], axis=2) < np.linalg.norm(im - p['r']['plate'], axis=2); dark = im.sum(2) < 200
        for i, c in enumerate(p['cams']):
            lab = [labels(f'{key}-c{i}u{u}') for u in (0, 1)]; up = []; tot = 0
            for q in L[name]['pins']:
                x, y = project(H, [q])[0]; s = scale(H, q) * .6; cut = np.s_[int(max(0, y - s)):int(min(h, y + s)), int(max(0, x - s)):int(min(w, x + s))]
                e = [dice(lab[u]['pin'][cut] | lab[u]['dial'][cut] | lab[u]['hand'][cut], near[cut] | dark[cut]) for u in (0, 1)]; up.append(e[1] > e[0]); tot += max(e) / p['n']
            body = lab[1]['body'] if sum(up) * 2 > len(up) else lab[0]['body']; b = 0
            if o: l, n = o; k = np.bincount(l[body], minlength=n + 1); k[0] = 0; p['fg'] = l == k.argmax(); b = dice(body, p['fg'])
            if best is None or b + tot > best[0]: best = (b + tot, c, up, i)
        p['cam'], p['up'] = best[1:3]; print(key, 'camera', best[3], 'of', len(p['cams']), 'focal', round(best[1][0] / max(w, h), 1))
        for lb in (True, False): jobs.append((f"{key}-{'labels' if lb else 'look'}.png", p['args'](p['cam'], p['up'], lb)))
    draw(jobs, url)
    S = json.load(open(OUT + '/scores.json')) if os.path.exists(OUT + '/scores.json') else {}
    for key, p in P.items():
        im, H, name = p['r']['im'], p['r']['H'], p['name']; m = labels(key + '-labels'); h, w = im.shape[:2]; dialc, platec = p['r']['dial'], p['r']['plate']; away = lambda c: np.linalg.norm(im - c, axis=2)
        inside = np.zeros((h, w), np.uint8); a = np.arange(0, 6.3, .2)
        for d in L[name]['dials']: cv2.fillPoly(inside, [project(H, np.array(d) + .5 * np.c_[np.cos(a), np.sin(a)]).astype(np.int32)], 1)
        see = (inside > 0) & ~ndimage.binary_dilation(m['pin'], iterations=2)
        core = ndimage.binary_erosion(m['hand'], iterations=1); handc = np.median(im[core if core.any() else m['hand']], axis=0)
        hand = (away(handc) < away(dialc)) & (('qiyi' in name) | (away(handc) <= away(platec))) & ndimage.binary_erosion(m['dial'] | m['hand'], iterations=2)
        if 'maze' in name: hand = (im[..., 0] - np.maximum(im[..., 1], im[..., 2]) > 25) & (see | ('4x4' in name))
        if 'maze-4x4' in name: see = np.ones_like(see)
        dial = ((away(dialc) < away(platec)) | hand) & see
        s = dict(body=round(float(dice(m['body'], p['fg'])), 3) if 'fg' in p else None, dials=round(float(dice((m['dial'] | m['hand']) & see, dial)), 3), hands=round(float(dice(m['hand'] & see, hand)), 3), pins=''.join('^' if u else 'v' for u in p['up']))
        if 'maze-4x4' in name: s['dials'] = None
        S[key] = s; print(key, s)
        look = np.array(Image.open(f'{OUT}/{key}-look.png').convert('RGB')); edge = np.zeros((h, w), bool)
        for q in m.values(): edge |= q ^ ndimage.binary_erosion(q)
        o = im.astype(np.uint8).copy(); o[edge] = (255, 255, 0)
        Image.fromarray(np.concatenate([im.astype(np.uint8), look, o], 1)).save(f'{OUT}/{key}.png')
    json.dump(S, open(OUT + '/scores.json', 'w'), indent=1)
