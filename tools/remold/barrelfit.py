"""Measures the Barrel Redi's cuts on three photos of the solved puzzle.  python tools/remold/barrelfit.py
Every pixel marked on a groove is sent back along its ray onto the barrel; there it has to lie on a cut. A layer's half
section is a plane at the height of the face middles of a cube of half edge 1 (that sets the scale), bent up at (l1, 1/sqrt 3)
into a curve l = L(h). Unknown: a camera for each photo, the barrel's radius and half height, the bend and the curve. Fits each
photo alone, two of them with the third held out, and all three; the last is what FIT.barrelRedi in src/remold/config.ts has."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
S3 = 3 ** .5
ax = lambda s: np.array([(1 if 'R' in s else -1), (1 if 'U' in s else -1), (1 if 'F' in s else -1)]) / S3
# (layer whose cut it is, 'side' | 'top', pixels)
def marks(size, star, middle, flat, wall, bend, sil): return dict(size=size, star=star, middle=middle, flat=flat, wall=wall, bend=bend, sil=sil)
# Every groove: (layer whose cut it is, face, pixels).
PHOTOS = {
 # TheCubicle, (505, 190, 795, 560) of 900 x 601, times 4.
 'cubicle': marks((1160, 1480), (450, 930), (572, 264), [
  ('DFR', 'side', [(480,920),(600,840),(700,780),(800,745),(900,735),(970,745)]), ('UFR', 'side', [(520,970),(600,1040),(700,1077),(800,1083),(900,1050),(980,970)]),
  ('DFL', 'side', [(100,628),(170,665),(260,750),(350,840),(415,905)]), ('UFL', 'side', [(110,960),(180,1005),(250,1012),(340,985),(410,940)]),
  ('UFR', 'side', [(265,630),(330,735),(390,825),(445,895)]), ('UFL', 'side', [(688,680),(620,760),(550,830),(470,897)]),
  ('DFR', 'side', [(245,1135),(320,1065),(430,965)]), ('DFL', 'side', [(655,1190),(580,1100),(470,970)])], [
  ('UFR', 'side', [(268,625),(290,560),(303,500)]), ('UFL', 'side', [(685,672),(670,600),(661,530)]),
  ('DFR', 'side', [(247,1140),(258,1220),(268,1290),(272,1340)]), ('DFL', 'side', [(653,1197),(637,1240),(625,1290),(614,1380)]),
  ('UFR', 'top', [(335,375),(345,320)]), ('UFL', 'top', [(698,385),(715,358)])],
  [('UFR', 'side', (265,630)), ('UFL', 'side', (688,680)), ('DFR', 'side', (245,1135)), ('DFL', 'side', (655,1190)), ('UFR', 'top', (347,314)), ('UFL', 'top', (716,352)), ('UBR', 'top', (425,170)), ('UBL', 'top', (785,212))],
  [(68,300),(62,700),(57,1000),(1071,300),(1050,700),(1031,1000)]),
 # Oskar van Deventer's page, (40, 0, 250, 225) of 300 x 225, times 6.
 'oskar': marks((1260, 1350), (825, 1022), (685, 290), [
  ('UFR', 'side', [(620,838),(700,915),(800,995)]), ('UFL', 'side', [(1068,742),(1000,850),(900,965)]),
  ('DFL', 'side', [(215,782),(350,835),(500,895),(650,957),(790,1013)]), ('UFL', 'side', [(800,1050),(720,1100),(620,1132),(520,1130),(420,1090),(320,1010),(250,900)]),
  ('DFR', 'side', [(890,995),(960,925),(1050,825),(1130,720)]), ('UFR', 'side', [(900,1030),(960,1040),(1020,1020),(1070,970)]),
  ('DFR', 'side', [(610,1210),(700,1140),(800,1060)]), ('DFL', 'side', [(990,1107),(850,1040)])], [
  ('UFR', 'side', [(625,830),(650,750),(662,690)]), ('UFL', 'side', [(1068,735),(1066,680)]), ('DFR', 'side', [(612,1215),(628,1280),(632,1325)]), ('DFL', 'side', [(985,1115),(960,1180),(942,1240)]),
  ('UFR', 'top', [(645,540),(600,470),(565,435)]), ('UFL', 'top', [(1040,490),(1000,425),(955,368)])],
  [('UFR', 'side', (617,836)), ('UFL', 'side', (1070,740)), ('DFR', 'side', (607,1208)), ('DFL', 'side', (992,1107)), ('UFR', 'top', (558,430)), ('UFL', 'top', (950,360)), ('UBR', 'top', (432,207)), ('UBL', 'top', (800,150))],
  [(165,500),(200,760),(225,950),(1180,600),(1110,900)]),
 # SpeedCubeShop's FanXin one, (270, 0, 770, 625) of 1024 x 625, times 2.5.
 'fanxin': marks((1250, 1562), (597, 945), (598, 197), [
  ('DFR', 'side', [(660,880),(750,805),(850,735),(950,680),(1050,652)]), ('UFR', 'side', [(660,990),(720,1035),(800,1075),(900,1097),(1000,1092),(1080,1050)]),
  ('DFL', 'side', [(510,875),(420,810),(310,740),(220,695),(130,668)]), ('UFL', 'side', [(500,985),(420,1030),(330,1070),(230,1095),(150,1080)]),
  ('UFR', 'side', [(327,598),(400,710),(480,815),(545,893)]), ('UFL', 'side', [(848,598),(790,690),(710,800),(640,885)]),
  ('DFR', 'side', [(345,1245),(420,1155),(510,1050),(560,990)]), ('DFL', 'side', [(849,1248),(780,1160),(700,1065),(635,990)])], [
  ('UFR', 'side', [(332,590),(352,500),(368,430)]), ('UFL', 'side', [(843,590),(815,510),(798,430)]), ('DFR', 'side', [(347,1255),(372,1340),(388,1410),(398,1485)]), ('DFL', 'side', [(848,1255),(825,1335),(808,1410),(800,1490)]),
  ('UFR', 'top', [(372,325),(372,285)]), ('UFL', 'top', [(800,325),(815,275)])],
  [('UFR', 'side', (327,598)), ('UFL', 'side', (848,598)), ('DFR', 'side', (343,1245)), ('DFL', 'side', (850,1248)), ('UFR', 'top', (370,260)), ('UFL', 'top', (825,258)), ('UBR', 'top', (400,137)), ('UBL', 'top', (825,135))],
  [(25,300),(30,700),(60,1200),(1184,300),(1183,700),(1172,1200)]),
}
def rays(c, px, size):
    W, H = size; px = np.atleast_2d(np.asarray(px, float)); f = np.exp(c[6]); d = np.stack([(px[:, 0] - W / 2) / (H / 2) / f, (H / 2 - px[:, 1]) / (H / 2) / f, -np.ones(len(px))], 1)
    R = Rn.from_rotvec(c[:3]).as_matrix(); eye = -np.array([c[3], c[4], -c[5]]) @ R; return eye, d @ R
def hit(c, px, r, half, where, size):
    o, d = rays(c, px, size)
    if where == 'top': t = (half - o[1]) / d[:, 1]; return o + t[:, None] * d
    A = d[:, 0] ** 2 + d[:, 2] ** 2; B = o[0] * d[:, 0] + o[2] * d[:, 2]; C = o[0] ** 2 + o[2] ** 2 - r * r; q = np.maximum(B * B - A * C, 0); return o + ((-B - np.sqrt(q)) / A)[:, None] * d
def lh(p, a): h = p @ a; return np.sqrt(np.maximum((p ** 2).sum(1) - h * h, 0)), h
def curve(h, l1, k1, k2): u = h - 1 / S3; return l1 + k1 * u + k2 * u * u
def res(c, shape, m):
    r, half, l1, k1, k2 = shape; out = []; at = lambda px, w: hit(c, px, r, half, w, m['size'])
    for n, w, px in m['flat']: out += list(lh(at(px, w), ax(n))[1] - 1 / S3)
    for n, w, px in m['wall']: l, h = lh(at(px, w), ax(n)); out += list(l - curve(h, l1, k1, k2))
    for n, w, px in m['bend']: l, h = lh(at(px, w), ax(n)); out += list(h - 1 / S3) + list(l - l1)
    o, d = rays(c, m['sil'], m['size']); out += list(np.abs(o[0] * d[:, 2] - o[2] * d[:, 0]) / np.hypot(d[:, 0], d[:, 2]) - r)
    return np.array(out + list(at([m['star']], 'side')[0, :2]) + list(at([m['middle']], 'top')[0, [0, 2]]))
def start(m, shape):
    best = None
    for yaw in (-.6, -.3, 0, .3, .6):
        for pitch in (20, 45):
            R = Rn.from_euler('x', pitch, degrees=True) * Rn.from_euler('y', yaw); s = least_squares(lambda c: res(c, shape, m), [*R.as_rotvec(), 0, 0, 14, 2.4], loss='soft_l1', f_scale=.01, max_nfev=300)
            if best is None or s.cost < best.cost: best = s
    return best.x
if __name__ == '__main__':
    rms = lambda r: '%.4f' % np.sqrt((r ** 2).mean()); FIRST = [.96, .98, .938, -.04, 1.1]; cams = {k: start(m, FIRST) for k, m in PHOTOS.items()}
    def joint(names, fit=lambda v: v):
        s = least_squares(lambda v: np.concatenate([res(v[5 + 7 * i:12 + 7 * i], v[:5], PHOTOS[k]) for i, k in enumerate(names)]), np.concatenate([FIRST, *[cams[k] for k in names]]), loss='soft_l1', f_scale=.01, max_nfev=600); J = s.jac; sd = np.sqrt(np.diag(np.linalg.pinv(J.T @ J)) * (s.fun ** 2).mean())[:5]
        print('+'.join(names), 'r %.4f half %.4f l1 %.4f k1 %.3f k2 %.3f' % tuple(s.x[:5]), '| sd', np.round(sd, 4), '| rms', *[rms(res(s.x[5 + 7 * i:12 + 7 * i], s.x[:5], PHOTOS[k])) for i, k in enumerate(names)]); return s.x
    for k in PHOTOS: joint([k])
    two = joint(['cubicle', 'oskar']); c = start(PHOTOS['fanxin'], two[:5]); print('held out: fanxin rms', rms(res(c, two[:5], PHOTOS['fanxin'])))
    joint(list(PHOTOS))
