"""Fits Ge's Square-8, 5-layer Square-5 and Square-5 Plus to their photos: python tools/shapemods/bigsq.py [name...]
-> fit-out/bigsq/<name>.json, .png. Photos: dev-assets/bigsq/photos. Every photo shows a top and two sides: in its own frame the
left side is -x and the right side +z. Cuts are given as degrees from the middle of a side; the four sides are alike."""
import sys, os, json; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from trace import *
IN = 'dev-assets/bigsq/photos/'; OUT = 'fit-out/bigsq/'; os.makedirs(OUT, exist_ok=True)
BOX = [('plane', (-1, 0, 0), 1.), ('plane', (0, 0, 1), 1.), ('plane', (0, 1, 0), 1.), ('plane', (0, -1, 0), 1.), ('plane', (1, 0, 0), 1.), ('plane', (0, 0, -1), 1.)]
CORNERS = [(-1, 1, 1), (-1, 1, -1), (1, 1, 1), (1, 1, -1), (-1, -1, 1), (-1, -1, -1), (1, -1, 1)]
D = np.pi / 180
# a cut at `a` degrees from the right side's middle, towards its right end
spoke = lambda a: ('plane', (np.cos(a * D), 0., -np.sin(a * D)), 0.)
def dark_of(im):
    a = im.astype(float); hi, lo = a.max(2), a.min(2); return np.clip((95 - hi) / 45, 0, 1)
def photo(name, marks, hole=.2, blank=()):
    im = cv2.imread(IN + name); h, w = im.shape[:2]; p = dict(dark=dark_of(im), image=im, file=name, centre=(w / 2, h / 2), size=(w, h))
    p['cam'], e = pose_from(np.array(marks, float), CORNERS, (w, h), 2600, centre=p['centre']); print(name, 'pose off by %.1f px' % e, flush=True)
    v = View(p['cam'], (w, h), 1, p['centre']); face, room, P, _, _ = shoot(v, BOX, []); m = np.ones((h, w)); m[(face == 2) & (np.hypot(P[..., 0], P[..., 2]) < hole)] = 0
    m[cv2.dilate((face >= 0).astype(np.uint8), np.ones((9, 9))) == 0] = 0
    for a, b, c, d in blank: m[b:d, a:c] = 0
    p['mask'] = m; return p
def geometry(tops, levels, slices):
    """tops: cuts of a side in degrees; levels: heights of the level cuts from the middle outwards; slices: one list per photo."""
    walls = [('plane', (0, 1, 0), h) for h in levels] + [('plane', (0, 1, 0), -h) for h in levels]; n = len(levels)
    for t in tops:
        for q in (0, 90): walls += [(spoke(t + q), [(0, 1)]), (spoke(t + q), [(n, -1)])]
    return walls + [(spoke(s), [(0, -1), (n, 1)]) for s in slices]
class Many(Fit):
    """The slices lie elsewhere in the frame of every photo: build(x, i) for photo i."""
    def residual(self, v, step, blur, prior):
        out = []; photos, build = self.photos, self.build; x, cams = self.split(v); r0 = []
        for i, p in enumerate(photos):
            one = Fit(lambda x, i=i: build(x, i), x, [p]); r0.append(one.residual(np.r_[x, cams[i]], step, blur, 0.))
        return np.concatenate(r0)
def finish(name, f, names):
    rows = []; dice = []
    for i, p in enumerate(f.photos):
        body, walls, border = f.build(f.x0, i); v = View(p['cam'], p['size'], 1, p['centre']); d = dark_image(v, body, walls, border, .004); a = p['dark'] > .5; b = d > .5; m = p['mask'] > .5
        face = shoot(v, body, walls)[0] >= 0; s, t = ~a & face & m, ~b & face & m; dice.append((2 * (a & b & m).sum() / ((a & m).sum() + (b & m).sum()), 2 * (s & t).sum() / (s.sum() + t.sum())))
        im = p['image'].copy(); e = cv2.morphologyEx((b & face).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0; im[e] = (255, 0, 255); rows.append(np.hstack([p['image'], im]))
    cv2.imwrite(OUT + name + '.png', np.vstack(rows)); x = dict(zip(names, np.round(f.x0, 4).tolist())); print(name, x, 'plastic, sticker dice', np.round(dice, 3).tolist(), 'cost %.4f' % f.cost, flush=True)
    json.dump(dict(x=x, photos=[dict(file=p['file'], cam=p['cam'].tolist(), centre=p['centre'], size=p['size']) for p in f.photos], dice=dice), open(OUT + name + '.json', 'w'))
PLAN = ((5, 3), (3, 1.4))
SHOTS = {  # near, left, right, back at the top; near, left, right at the bottom
    'sq5/01.jpg': [(414, 340), (137, 226), (703, 242), (431, 125), (413, 720), (147, 574), (695, 576)],
    'sq5/03.jpg': [(378, 303), (84, 185), (706, 201), (430, 76), (378, 728), (102, 566), (703, 572)],
    'sq8/06.jpg': [(392, 368), (112, 226), (683, 243), (407, 107), (384, 723), (115, 571), (670, 572)],
    'sq8/10.jpg': [(355, 352), (113, 197), (690, 240), (442, 95), (355, 720), (122, 545), (680, 582)],
    'sq8/11.jpg': [(495, 290), (77, 198), (722, 172), (340, 75), (467, 730), (73, 612), (700, 592)],
    'five/02.jpg': [(460, 322), (112, 205), (755, 187), (420, 80), (460, 752), (132, 600), (745, 580)],
    'five/03.jpg': [(500, 355), (88, 258), (705, 175), (325, 77), (490, 752), (113, 630), (700, 605)],
}
def run(name):
    globals()[name]()
def plus():
    ph = [photo(n, SHOTS[n]) for n in ('sq5/01.jpg', 'sq5/03.jpg')]
    def build(x, i):
        RIM[0] = x[2]; a, b = 100 * x[3], 100 * x[4]; s = 100 * x[5]
        mid = (s, s + 60, s + 120); return BOX, geometry((a, b, -a, -b), [x[0]], [m + (90 if i else 0) for m in mid]), x[1]
    f = Many(build, [.33, .03, .01, .15, .30, .30], ph); f.run(PLAN); finish('plus', f, 'h border rim a b slice'.split())
def eight(shots=(('sq8/06.jpg', 0), ('sq8/10.jpg', 0)), name='eight'):
    ph = [photo(n, SHOTS[n], .32) for n, _ in shots]
    def build(x, i):
        RIM[0] = x[2]; t = [100 * q for q in x[3:7]]; s = 100 * x[7]
        return BOX, geometry([0] + t + [-q for q in t], [x[0]], [s] + ([s + 90] if shots[i][1] else [])), x[1]
    f = Many(build, [.33, .025, .01, .10, .15, .25, .30, .10], ph); f.run(PLAN); finish(name, f, 'h border rim a b c d slice'.split())
def eight2(): eight((('sq8/11.jpg', 1),), 'eight2')
def five():
    ph = [photo(n, SHOTS[n]) for n in ('five/02.jpg', 'five/03.jpg')]
    def build(x, i):
        RIM[0] = x[3]; t = [100 * q for q in x[4:7]]; return BOX, geometry(t + [-q for q in t], [x[0], x[1]], [90 - 100 * x[7] if i else 100 * x[7]]), x[2]
    f = Many(build, [.2, .6, .03, .01, .045, .135, .315, .135], ph); f.run(PLAN); finish('five', f, 'h h2 border rim a b c slice'.split())
if __name__ == '__main__':
    for n in sys.argv[1:]: run(n)
