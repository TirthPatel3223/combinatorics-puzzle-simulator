"""Cameras, cuts and sticker bands of the four "super" 3x3 mods from points marked on their photos.  python tools/gridmods/super_marks.py
Uses the least-squares fit of three_marks.py: one camera for each photo, the sizes shared. Results go to fit-out/gridmods/super.json."""
import json, os, sys
import numpy as np
from scipy.spatial.transform import Rotation as Rn
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from three_marks import solve, COR
R2 = np.sqrt(2); V = [(35, 25, 0), (50, 20, 0), (20, 25, 0)]
photo = lambda box, marks, views=V: (box, 1, (box[0], box[1]), marks, views)
corners = lambda q: {f'c{i}': p for i, p in enumerate(q) if p}
def tilted():
    """Super Fisher. x: the cuts across the front edge's axis, and those of the two leaning axes."""
    def pts(x):
        a, b = x; v = 1 - R2 * a; y = R2 * (b - 1 + a / R2); a = {f'c{i}': p for i, p in enumerate(COR)}
        f = dict(m=(2 * b - 1, 0), p=(v, -y), q=(v, y), t=(v, 1), b=(v, -1), l=(-1, R2 * b), k=(-1, -R2 * b))
        return a | {'f' + k: (h, y, 1) for k, (h, y) in f.items()} | {'r' + k: (1, y, h) for k, (h, y) in f.items()}
    P = {'super1': photo([400, 135, 895, 580], corners([None, (417, 166), (694, 206), None, (409, 482), (678, 564), None]) | dict(fm=(500, 350), fp=(620, 269), fq=(609, 470), ft=(621, 193), fb=(608, 544), fl=(418, 252), fk=(414, 402), rm=(814, 352), rp=(741, 267), rq=(733, 470), rt=(746, 200), rb=(727, 544))),
         'super2': photo([395, 135, 885, 580], corners([None, (408, 160), (748, 192), (872, 147), (404, 496), (731, 568), (852, 471)]) | dict(fm=(515, 348), fp=(661, 262), fq=(647, 474), ft=(660, 183), fb=(643, 551), fl=(415, 250), fk=(411, 413), rm=(830, 331), rp=(779, 252), rq=(771, 470), rt=(786, 177))),
         'super3': photo([385, 130, 880, 590], corners([None, (399, 154), (754, 189), (871, 141), (393, 505), (733, 578), (849, 478)]) | dict(fm=(509, 352), fp=(660, 257), fq=(647, 478), ft=(660, 180), fb=(644, 561), fl=(402, 247), fk=(399, 415), rm=(831, 331), rp=(783, 251), rq=(775, 471), rt=(787, 171)))}
    return P, [.33, .33], pts, [.2, .2], [.5, .5]
def fisher():
    """Both Lite-Super Fishers, the second lying on its side. x: upright cuts (at 45 degrees), level cuts."""
    def pts(x):
        u, v = x; e = 1 - R2 * u; a = {f'c{i}': p for i, p in enumerate(COR)}
        for i, s in (('a', -1), ('b', 1)):
            for j, t in (('u', 1), ('d', -1)): a |= {f'f{i}{j}': (s * e, t * v, 1), f'r{i}{j}': (1, t * v, -s * e), f'R{i}{j}': (1, t * e, -s * v)}
        return a | {'xu': (0, R2 * u, 1), 'xd': (0, -R2 * u, 1), 'xl': (-R2 * u, 0, 1), 'xr': (R2 * u, 0, 1)}
    P = {'lite1': photo([385, 155, 835, 560], corners([None, (390, 186), (675, 210), (824, 179), (391, 501), (670, 555), (817, 480)]) | dict(fau=(459, 298), fbu=(600, 317), fad=(458, 406), fbd=(599, 430), rau=(714, 312), rbu=(788, 283), rad=(710, 426), rbd=(784, 393))),
         'lite2': photo([355, 150, 800, 540], corners([None, (367, 172), (604, 198), (784, 176), (365, 465), (595, 527), (775, 464)]) | dict(xu=(481, 264), xl=(423, 331), xr=(535, 348), xd=(478, 414), Rau=(665, 269), Rbu=(725, 254), Rad=(660, 428), Rbd=(721, 409)))}
    return P, [.33, .33], pts, [.2, .2], [.5, .5]
def star():
    """The square's half side is 1. x: cuts of the square, level cuts, half height, how far the points of the edges reach."""
    def pts(x):
        u, v, h, t = x; a = {}
        for n, q in dict(pp=(u, u), pm=(u, -u), mp=(-u, u), mm=(-u, -u), tu=(0, t), td=(0, -t), tr=(t, 0), tl=(-t, 0), PP=(1, 1), PM=(1, -1), MP=(-1, 1), MM=(-1, -1)).items(): a |= {n: (*q, h), n + '1': (*q, v), n + '2': (*q, -v), n + '3': (*q, -h)}
        return a
    P = {'star1': photo([375, 105, 810, 555], dict(mp=(510, 317), pp=(604, 277), pm=(649, 369), mm=(553, 411), tu=(489, 145), tr=(782, 262), td=(668, 544), tl=(387, 426), MP=(381, 262), PP=(658, 145), PM=(784, 430), MM=(508, 535), PP1=(669, 134), PP2=(681, 121), PP3=(691, 112), tr1=(787, 243), tr2=(794, 223), tr3=(802, 208)), [(a, e, 21) for a in (0, 15, 25) for e in (0, 20, 35)])}
    return P, [.34, .34, .95, R2], pts, [.2, .2, .6, 1.2], [.5, .5, 1.3, 1.6]
def unproject(cam, box, pixel, n, d):
    """The spot on the plane n.p = d that a pixel shows."""
    S = max(box[2] - box[0], box[3] - box[1]); q = np.array([(2 * (pixel[0] - box[0]) - (box[2] - box[0])) / S, ((box[3] - box[1]) - 2 * (pixel[1] - box[1])) / S]) / np.exp(cam[6])
    M = Rn.from_rotvec(cam[:3]); o = M.inv().apply([-cam[3], -cam[4], cam[5]]); r = M.inv().apply([q[0], q[1], -1]); return o + r * (d - np.dot(n, o)) / np.dot(n, r)
if __name__ == '__main__':
    os.makedirs('fit-out/gridmods', exist_ok=True); out = {}
    for f in (tilted, fisher, star):
        P, x0, pts, lo, hi = f(); print(f.__name__); x, c = solve(P, x0, pts, lo, hi); print('  sizes', np.round(x, 4)); out[f.__name__] = dict(x=[round(float(v), 5) for v in x], cams=c)
    json.dump(out, open('fit-out/gridmods/super.json', 'w'), indent=0)
    c = {k: v for f in out.values() for k, v in f['cams'].items()}
    def show(k, n, d, spots): print(k, *(f'{s}:' + ','.join(f'{v:.3f}' for v in unproject(c[k]['cam'], c[k]['box'], p, n, d)) for s, p in spots.items()))
    # Where the coloured bands of the stickers end, and the stickers' own outlines.
    show('lite1', (0, 0, 1), 1, dict(mid1=(482, 340), mid2=(566, 350), mid3=(566, 395), mid4=(482, 384), out1=(464, 317), out2=(586, 330), out3=(585, 418), out4=(464, 401), tl=(411, 221), tr=(644, 244), bl=(413, 480), br=(640, 523), cornerTL=(393, 199), cornerBR=(658, 546), edgeT=(520, 230), edgeB=(520, 494)))
    show('lite1', (1, 0, 0), 1, dict(mid1=(732, 344), mid2=(774, 329), mid3=(774, 371), mid4=(731, 387), tl=(692, 243), tr=(812, 211), bl=(688, 519), br=(806, 462)))
    show('lite2', (0, 0, 1), 1, dict(tl=(384, 203), tr=(575, 225), bl=(383, 444), br=(571, 488), outTL=(371, 182), outTR=(592, 207), outBR=(587, 511), outBL=(370, 457)))
    h = out['star']['x'][2]; show('star1', (0, 0, 1), h, dict(up=(507, 186), right=(740, 285), down=(648, 503), left=(420, 411), MP=(416, 284), PP=(639, 187), PM=(740, 420), MM=(520, 506), centre1=(526, 325), centre2=(601, 296), centre3=(632, 370), centre4=(560, 399)))
