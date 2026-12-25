"""
The model's stickers laid over photos through a fitted perspective camera.
  python layover.py            (run from fit-out/voidmasterpent, after outlines.gen.ts and fit.py)

For each photo: the camera is fit-<name>.json (refined here for each model's own cut depth), the model's
stickers on the faces that look at the camera are filled, and the photo's sticker mask (anything brighter
than the black plastic) is compared with them inside those faces. The holes' middles are left out of both
(one sees the inside or the backdrop there). Writes layover-<name>.png: photo | render | blend | photo
with the model's outlines.
"""
import os, sys, json, numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, __file__.rsplit('\\',1)[0].rsplit('/',1)[0])
HERE = os.path.dirname(os.path.abspath(__file__))
from dodeca import *
from fit import project, camera_centre, visible_faces, fit

PHOTOS = {
    # name: (image, picks, has the centre stickers (caps in), used to fit the cut depth,
    #        brightness above which a pixel is sticker: about half way between the black plastic (~40) and the
    #        darkest sticker colour (~230); a lower level counts the blur round each upscaled sticker)
    'museum-4': ('big-4.png', 'picks-museum-4.json', False, False, 135),
    'museum-6': ('big-6b.png', 'picks-museum-6.json', False, False, 150),
    'museum-1': ('big-1.png', 'picks-museum-1.json', True, True, 135),
}
# museum-6 (a dim hand-held photo, brightened: v -> 2.2 v + 10) has layers standing a little out of line, and no
# one camera lays the whole solid on it. Only its front face, which the camera does fit, is compared.
ONLY = {'museum-6': [1]}
DIR = '../../dev-assets/dodeca9/mf8-void-master-pentultimate/photos/'
CUTS = {'fitted': 1-2/np.sqrt(5), 'shallow': 0.08, 'deep': 0.135}

def ring_on_face(f, inradius, k=60):
    """A pentagon of the given inradius in the middle of face f, turned like the centre piece."""
    poly = face_polygon(f); c = poly.mean(0)
    mids = (poly + np.roll(poly, -1, axis=0))/2 - c
    return np.array([c + m/np.linalg.norm(m)*inradius/np.cos(np.pi/5) for m in mids])

def mask_of(shape, polys, s=4):
    m = np.zeros((shape[0]*s, shape[1]*s), np.uint8)
    for q in polys: cv2.fillPoly(m, [np.round(q*s).astype(np.int32)], 255)
    return cv2.resize(m, (shape[1], shape[0]), interpolation=cv2.INTER_AREA) > 127

def soft(shape, polys):
    m = np.zeros(shape[:2], np.uint8)
    for q in polys: cv2.fillPoly(m, [np.round(q*16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32)/255

def refine(p, img, photo_all, faces, stickers, capped):
    """The camera, nudged to lay this model's stickers best on the photo's sticker pixels. The same is done
    for the fitted model and for the wrong-depth controls, so that each gets its best chance."""
    size = (img.shape[1], img.shape[0])
    ph = photo_all.astype(np.float32)
    steps = np.array([0.02, 0.02, 0.02, 0.02, 0.02, 0.0, 0.0, 0.01])
    steps[5] = 0.02*p[5]; steps[6] = 0.03*p[6]
    def cost(d):
        q = p + d*steps
        region = soft(img.shape, [project(q, face_polygon(f), size) for f in faces])
        if not capped: region *= 1 - soft(img.shape, [project(q, ring_on_face(f, 0.3), size) for f in faces])
        r = soft(img.shape, [project(q, np.array(s['points']), size) for s in stickers]) * region
        t = ph * region
        return 1 - 2*np.minimum(r, t).sum()/max(1, r.sum()+t.sum())
    d = np.zeros(8)
    for _ in range(2):
        res = minimize(cost, d, method='Powell', options={'maxiter': 12, 'xtol': 0.02, 'ftol': 1e-5,
                       'direc': np.eye(8)})
        d = res.x
    return p + d*steps

def scores(a, b):
    both = (a & b).sum()
    return 2*both/max(1, a.sum()+b.sum()), both/max(1, (a | b).sum())

models = json.load(open('outlines.json'))
# `python layover.py name ...` reruns only those photos and keeps the other rows of layover.json
table = json.load(open('layover.json')) if sys.argv[1:] else {}
def prepare(name, image):
    """The museum's 350 px photo scaled to 1050 px, as fitted (and brightened for museum-6)."""
    if os.path.exists(DIR+image): return
    big = cv2.resize(cv2.imread(DIR+name+'.jpg'), (1050, 1050), interpolation=cv2.INTER_CUBIC)
    if image.endswith('b.png'): big = np.clip(big*2.2+10, 0, 255).astype(np.uint8)
    cv2.imwrite(DIR+image, big)

for name, (image, picks, capped, used, level) in PHOTOS.items():
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    prepare(name, image)
    img = cv2.imread(DIR+image); h, w = img.shape[:2]; size = (w, h)
    picks = json.load(open(os.path.join(HERE, 'picks', picks)))
    bright = img.max(axis=2) > level
    for model, cut in CUTS.items():
        r = fit(img, picks, fix=cut)
        p = r['pose']; C = camera_centre(p)
        # faces seen at more than about 75 degrees from edge-on are a few pixels wide: left out
        faces = ONLY.get(name) or visible_faces(p, 0.28)
        wanted = [s for s in models[model] if s['face'] in faces and (capped or s['kind'] != 'centre')]
        p = refine(p, img, bright, faces, wanted, capped)
        region = mask_of(img.shape, [project(p, face_polygon(f), size) for f in faces])
        region = cv2.erode(region.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        hole = mask_of(img.shape, [project(p, ring_on_face(f, 0.3), size) for f in faces])
        if not capped: region &= ~hole
        stickers = [s for s in models[model] if s['face'] in faces and (capped or s['kind'] != 'centre')]
        polys = [project(p, np.array(s['points']), size) for s in stickers]
        render = mask_of(img.shape, polys) & region
        photo = bright & region
        dice, iou = scores(render, photo)
        fam = {}
        cells = {}
        for s, q in zip(stickers, polys): cells.setdefault(s['kind'], []).append(q)
        for kind, qs in cells.items():
            own = mask_of(img.shape, qs) & region
            near = cv2.dilate(own.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
            others = mask_of(img.shape, [q for k2, v in cells.items() if k2 != kind for q in v])
            near &= ~others
            fam[kind] = scores(own, photo & near)[0]
        count = lambda m: sum(1 for i, st in enumerate(cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)[2]) if i and st[4] >= 30)
        table[f'{name} {model}'] = dict(dice=round(float(dice), 3), iou=round(float(iou), 3), families={k: round(float(v), 3) for k, v in fam.items()},
                                       blobs=(count(render), count(photo)), faces=faces, used_in_fit=used)
        print(name, model, table[f'{name} {model}'], flush=True)
        print('  areas: model', int(render.sum()), 'photo', int(photo.sum()), 'model only', int((render & ~photo).sum()), 'photo only', int((photo & ~render).sum()))
        if model != 'fitted': continue
        diff = (img*0.35).astype(np.uint8)
        diff[render & photo] = (200, 200, 200)
        diff[render & ~photo] = (0, 0, 255)
        diff[photo & ~render] = (0, 255, 0)
        cv2.imwrite(f'diff-{name}.png', diff)
        out = np.full_like(img, 255)
        for f in faces:
            cv2.fillPoly(out, [np.round(project(p, face_polygon(f), size)).astype(np.int32)], (24, 22, 22))
        for s, q in zip(stickers, polys):
            m = mask_of(img.shape, [q])
            inside = img[m & bright]
            colour = tuple(int(v) for v in np.median(inside, axis=0)) if len(inside) else (128, 128, 128)
            cv2.fillPoly(out, [np.round(q*4).astype(np.int32)], colour, cv2.LINE_AA, 2)
        lines = img.copy()
        for q in polys: cv2.polylines(lines, [np.round(q*4).astype(np.int32)], True, (255, 255, 0), 1, cv2.LINE_AA, 2)
        blend = cv2.addWeighted(img, 0.5, out, 0.5, 0)
        cv2.imwrite(f'layover-{name}.png', np.hstack([img, out, blend, lines]))
json.dump(table, open('layover.json', 'w'), indent=1)
