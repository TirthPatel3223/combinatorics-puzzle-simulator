"""How far a tile stands out, from two photos with raised tiles. Run after fit.py: python -X utf8 tools/oscube/pop.py"""
from fit import *
# corners of the top of a raised tile on the up face, and of flat tiles, picked by hand on an enlargement
JOBS = {
  # name: scale, offset, corner picks of the cube, picks of the tile near the front corner (+,+) at height 1+h
  'cbs-bs': (2.2, (40, 20), [(28, 232), (48, 880), (648, 330), (640, 972), (905, 160), (893, 815), (345, 128)],
             dict(front=(622, 258), left=(370, 229), right=(726, 194))),
  'm10': (2.8, (0, 0), [(24, 130), (55, 685), (470, 358), (440, 978), (965, 195), (890, 760), (508, 0)],
          dict(front=(474, 287), left=(281, 184), right=(686, 205))),
}
TILE = {'cbs-bs': (.142, .074), 'm10': (.158, .078)}
# corners of flat tiles (their straight sides prolonged) on the front and right faces: (axis, u sign, v sign, corner u, corner v)
FLAT = {
  'cbs-bs': [((52, 286), (-1, 1, 'oo')), ((303, 313), (-1, 1, 'io')), ((60, 550), (-1, 1, 'oi')), ((341, 321), (1, 1, 'io')), ((602, 352), (1, 1, 'oo')), ((601, 622), (1, 1, 'oi')),
             ((64, 594), (-1, -1, 'oi')), ((72, 850), (-1, -1, 'oo')), ((312, 884), (-1, -1, 'io'))],
  'm10': [((235, 298), (1, 1, 'io')), ((424, 397), (1, 1, 'oo')), ((417, 655), (1, 1, 'oi')), ((56, 458), (-1, -1, 'oi')), ((66, 668), (-1, -1, 'oo')), ((206, 770), (-1, -1, 'io'))],
}
for n, (sc, off, vs, top) in JOBS.items():
    img = cv2.imread(os.path.join(PH, n + '.jpg')); H, W = img.shape[:2]; o, i = TILE[n]
    px = lambda p: np.array(p) / sc + off
    P, Q = [], []
    for p, (a, b, k) in FLAT[n]:
        P.append((a * (1 - o if k[0] == 'o' else i), b * (1 - o if k[1] == 'o' else i), 1)); Q.append(px(p))
    P = np.array(P); Q = np.array(Q); V = np.array(V7, float); VV = np.array([px(p) for p in vs])
    best = None
    for ry in (-.4, -.7, -1):
        x0 = np.r_[cv2.Rodrigues(cv2.Rodrigues(np.array([.45, 0, 0]))[0] @ cv2.Rodrigues(np.array([0., ry, 0.]))[0])[0].ravel(), 0, 0, 9, W * 2.2, W / 2, H / 2, .1]
        def f(x):
            c = x[:9]; T = np.array([[1 - o, 1 + x[9], 1 - o], [i, 1 + x[9], 1 - o], [1 - o, 1 + x[9], i]])
            return np.r_[(project(c, P) - Q).ravel() * 1., (project(c, V) - VV).ravel() * .3, (project(c, T) - [px(top['front']), px(top['left']), px(top['right'])]).ravel(), (c[7:9] - [W / 2, H / 2]) * .02]
        s = least_squares(f, x0, x_scale=np.r_[.1, .1, .1, .1, .1, 1, 100, 10, 10, .05], loss='soft_l1')
        if best is None or s.cost < best.cost: best = s
    print(n, 'tile stands out %.3f half edges = %.1f mm' % (best.x[9], best.x[9] * 33), 'cost %.1f' % best.cost, 'dist %.1f' % best.x[5])
    res = json.load(open(os.path.join(OUT, 'fit.json'))); res[n] = dict(camera=list(best.x[:9]), pop=best.x[9]); json.dump(res, open(os.path.join(OUT, 'fit.json'), 'w'), indent=1)
