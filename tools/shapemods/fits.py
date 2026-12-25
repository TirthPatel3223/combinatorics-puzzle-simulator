"""Fits every puzzle's measurements to its photos: python tools/shapemods/fits.py <name>...   -> fit-out/shapemods/<name>.png, .json"""
import sys, json, os; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from trace import *; from square import *
D15 = 'dev-assets/shapemods15/'; OUT = 'fit-out/shapemods/'; os.makedirs(OUT, exist_ok=True)

def photo(name, crop, marks, points, f0=1500, dark=(60, 120), blank=(), scale=1.0, light=False, border=None, start=None):
    """A crop (x0, y0, x1, y1) of a photo. Marks are in crop pixels. `blank` are crop rectangles left out (logos, other things)."""
    im = cv2.imread(D15 + name, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    h, w = im.shape[:2]; x0, y0, x1, y1 = crop; im = im[y0:y1, x0:x1]
    if scale != 1: im = cv2.resize(im, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    v = im.max(2).astype(float); d = np.clip((dark[1] - v) / (dark[1] - dark[0]), 0, 1); d = 1 - d if light else d
    m = np.ones(v.shape)
    for a, b, c, e in blank: m[int(b * scale):int(e * scale), int(a * scale):int(c * scale)] = 0
    centre = ((w / 2 - x0) * scale, (h / 2 - y0) * scale)
    p = dict(dark=d, mask=m, image=im, centre=centre)
    if border is not None: p['border'] = border
    cam, e = pose_from(np.array(marks) * scale, points, im.shape[1::-1], f0 * scale, start=start, centre=centre); p['cam'] = cam; print(name, 'pose off by %.1f px' % e)
    return p
def corners(b):
    xr, xl, yu, yd, zf, zb = b
    return [(xr, yu, zf), (-xl, yu, zf), (xr, yu, -zb), (-xl, yu, -zb), (xr, -yd, zf), (-xl, -yd, zf), (xr, -yd, -zb)]
def finish(name, f, names):
    s = f.score(1); f.draw(OUT + name + '.png'); print(name, dict(zip(names, np.round(f.x0, 4).tolist())), 'dark/sticker dice', np.round(s, 3).tolist())
    json.dump(dict(x=dict(zip(names, f.x0.tolist())), cams=[p['cam'].tolist() for p in f.photos], dice=np.array(s).tolist()), open(OUT + name + '.json', 'w'))
PLAN = ((4, 3), (3, 1.6), (2, .8))
k = 1.017 / 2.2
M = lambda *q: np.array(q) * k

def super_sq1():
    """The 2-layer Super Square-1 (its front layer is the mechanism's top) and, below, the 2-layer cheese."""
    x0 = [.9, 1.05, .45, .45, .37, .05]; b = lambda x: (x[0], 2 - x[0], x[2], x[3], x[1], 2 - x[1])
    def build(x):
        disc = ('cyl', (0, 0, 0), (0, 1, 0), x[4]); w = [disc, ('plane', (0, 1, 0), 0.)]
        return box(*b(x)), w + [(spoke(a), [(0, 1)]) for a in SQ1] + [(spoke(75), [(0, -1)])], x[5]
    xr, xl, yu, yd, zf, zb = b(x0); pts = [(-xl, yu, -zb), (xr, yu, -zb), (xr, yu, zf), (-xl, yu, zf), (-xl, -yd, -zb), (xr, -yd, -zb), (-xl, -yd, zf)]
    p = photo('calvins-mirror-2-layer-super-square-1-00.jpg', (190, 40, 700, 560), np.array([(215, 148), (935, 90), (908, 850), (225, 955), (48, 90), (828, 38), (60, 822)]) / 1.9, pts, dark=(45, 100))
    f = Fit(build, x0, [p]); f.run(PLAN); finish('super-sq1', f, 'xr zf yu yd disc border'.split())
def cheese():
    x0 = [-.1, .15, .5, .5, .04]
    def rim(x, a, y):
        d = np.array([np.cos(a * D), 0, -np.sin(a * D)]); c = np.array([-x[0], 0, -x[1]]); t = d @ c + np.sqrt((d @ c) ** 2 - c @ c + 1); return tuple(t * d + (0, y, 0))
    def build(x):
        return [('cyl', (-x[0], 0, -x[1]), (0, 1, 0), 1.), ('plane', (0, 1, 0), x[2]), ('plane', (0, -1, 0), x[3])], [('plane', (0, 1, 0), 0.)] + [spoke(a) for a in (30, 90, 150)], x[4]
    pts = [(0, .5, 0), rim(x0, 90, .5), rim(x0, 270, .5), rim(x0, 30, .5), rim(x0, 150, .5), rim(x0, 210, .5), rim(x0, 330, .5), rim(x0, 90, -.5), rim(x0, 30, -.5)]
    p = photo('calvins-mirror-2-layer-cheese-puzzle-00.jpg', (200, 60, 700, 540), np.array([(355, 550), (327, 125), (375, 875), (685, 380), (55, 340), (115, 665), (675, 785), (530, 35), (865, 250)]) / 1.9, pts, dark=(45, 100))
    f = Fit(build, x0, [p]); f.run(PLAN); finish('cheese', f, 'ox oz front back border'.split())
def mirror_sq1():
    m = np.array([(700, 385), (72, 212), (1212, 235), (597, 82), (640, 1180), (63, 915), (1150, 950)]) / 3.027
    x0 = [1.1, 1.1, .8, .2, .0, .05]; b = lambda x: (x[0], 2 - x[0], x[2], 2 - x[2], x[1], 2 - x[1])
    p = photo('calvins-mirror-square-1-00.jpg', (450, 110, 880, 530), m, corners(b(x0)), blank=[(0, 0, 22, 430), (30, 88, 60, 145)])
    f = Fit(lambda x: (box(*b(x)), layers(x[3] + x[4], -x[3] + x[4], SQ1, 15), x[5]), x0, [p]); f.run(PLAN); finish('mirror-sq1', f, 'xr zf yu h up border'.split())
def mirror_sq2():
    m = M((525, 245), (33, 125), (915, 110), (430, 20), (492, 873), (45, 690), (875, 690))
    x0 = [1.05, 1.15, .8, .2, .0, .05]; b = lambda x: (x[0], 2 - x[0], x[2], 2 - x[2], x[1], 2 - x[1])
    p = photo('lee-mirror-square-2-00.jpg', (460, 110, 890, 530), m, corners(b(x0)), blank=[(0, 0, 14, 430)])
    f = Fit(lambda x: (box(*b(x)), layers(x[3] + x[4], -x[3] + x[4], SQ2, 105), x[5]), x0, [p]); f.run(PLAN); finish('mirror-sq2', f, 'xr zf yu h up border'.split())
def shift():
    b = (1, 1, 1, 1, 1, 1)
    p = photo('lee-square-2-shift-cube-00.jpg', (460, 130, 890, 540), M((528, 194), (50, 116), (917, 118), (432, 59), (500, 844), (38, 716), (885, 706)), corners(b), blank=[(0, 0, 12, 430), (135, 205, 166, 240)])
    q = photo('lee-square-2-shift-cube-01.jpg', (460, 110, 900, 560), M((526, 244), (51, 123), (925, 138), (438, 51), (513, 878), (38, 716), (883, 736)), corners(b), blank=[(0, 0, 12, 450), (140, 215, 172, 260)])
    x0 = [.25, .05]
    f = Fit(lambda x: (box(*b), shifted(x[0]), x[1]), x0, [p]); f.run(PLAN); finish('shift-colour', f, 'h border'.split())
    f = Fit(lambda x: (box(*b), layers(x[0], -x[0], SQ2_MID + (90,), 90), x[1]), x0, [q]); f.run(PLAN); finish('shift-silver', f, 'h border'.split())
def barrel():
    # Started long, the fit ends in a cylinder that leaves the outline: it has to start short.
    h, z = .2, .75
    pts = [(1, h, z), (1, -h, z), (1, h, -z), (1, -h, -z), (0, 0, z), (0, 1, z), (0, -1, z), (-1, 0, z)]
    p = photo('lee-square-2-barrel-00.jpg', (470, 140, 890, 530), M((638, 415), (638, 565), (873, 325), (870, 445), (298, 460), (293, 115), (315, 805), (10, 432)), pts, f0=2200, blank=[(0, 0, 22, 320 * k), (150, 195, 192, 240)])
    f = Fit(lambda x: ([('cyl', (0, 0, 0), (0, 0, 1), 1.), ('plane', (0, 0, 1), x[1]), ('plane', (0, 0, -1), x[1])], shifted(x[0]), x[2]), [h, z, .035], [p]); f.run(PLAN); finish('barrel', f, 'h half border'.split())
if __name__ == '__main__':
    if len(sys.argv) == 2: globals()[sys.argv[1]]()
    else:
        import subprocess
        run = [subprocess.Popen([sys.executable, __file__, n]) for n in sys.argv[1:]]; [r.wait() for r in run]
