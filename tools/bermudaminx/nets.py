"""Reads mf8's printed nets of the eight Bermuda Megaminxes (dev-assets/bermudaminx/photos/zii-00.jpg): which of the ten lines
round the middle of every face are cut. A line stands at one of ten directions, 36 degrees apart, golden-ratio deep."""
import cv2, numpy as np, json, sys
im = cv2.imread('dev-assets/bermudaminx/photos/zii-00.jpg'); g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(float)
CELLS = {'venus': (0, 0), 'jupiter': (0, 1), 'mercury': (1, 0), 'mars': (1, 1), 'saturn': (2, 0), 'uranus': (2, 1), 'earth': (3, 0), 'neptune': (3, 1)}
ROWS = [(190, 405), (480, 695), (795, 1010), (1102, 1317)]; COLS = [(8, 418), (495, 897)]
# Net places relative to the white face's middle, in inradii (y down): W points up, its neighbours down; Gy points down, its up.
a = lambda d: np.array([np.cos(np.radians(d)), -np.sin(np.radians(d))])
POS = {'W': (np.zeros(2), 90)}
for n, d in (('G', 54), ('R', 126), ('B', 198), ('Y', 270), ('P', 342)): POS[n] = (2 * a(d), 270)
POS['LB'] = (POS['P'][0] + 2 * a(18), 90); POS['Gy'] = (POS['LB'][0] + 2 * a(342), 270)
for n, d in (('LY', 90), ('Pk', 18), ('LG', 306), ('O', 234)): POS[n] = (POS['Gy'][0] + 2 * a(d), 90)
C = (np.sqrt(5) - 1) / 2  # depth of the lines, in inradii of a face
N = 96; HALF = 1.3
yy, xx = np.mgrid[0:N, 0:N]; Q = np.stack([(xx + .5) / N * 2 * HALF - HALF, HALF - (yy + .5) / N * 2 * HALF], -1)  # y up
def drawn(ks, first):
    """The lines of a pattern: each line k bounds the middle, and beyond it stand the lines k - 2 and k + 2 that end its edge piece."""
    u = lambda k: np.array([np.cos(np.radians(first - 36 * k)), np.sin(np.radians(first - 36 * k))])
    h = lambda k: Q @ u(k) - C
    inside = np.max([Q @ u(k) for k in range(FIRST_EDGE, 10, 2)], 0) < .93
    middle = np.max([h(k) for k in ks], 0) < .05
    ink = np.zeros((N, N))
    for k in ks:
        ink = np.maximum(ink, np.exp(-(h(k) / .035) ** 2) * (np.max([h(j) for j in ks if j != k], 0) < .5))
        for j in (k - 2, k + 2): ink = np.maximum(ink, np.exp(-(h(j) / .035) ** 2) * (h(k) > 0))
    return ink * inside, inside
FIRST_EDGE = 0
VALID = [ks for m in range(3, 6) for ks in __import__('itertools').combinations(range(10), m) if all((b - a) % 10 >= 2 for a, b in zip(ks, ks[1:] + ks[:1])) and max((b - a) % 10 for a, b in zip(ks, ks[1:] + ks[:1])) <= 4]
out = {}
for planet, (r, c) in CELLS.items():
    y0, y1 = ROWS[r]; x0, x1 = COLS[c]; sub = im[y0:y1, x0:x1].astype(int)
    # The discs of W's neighbours give the scale and the place: green (left half), yellow and blue.
    def disc(rgb, lo, hi):
        m = (np.abs(sub - np.array(rgb[::-1])).sum(2) < 90); m[:, :int(lo * m.shape[1])] = 0; m[:, int(hi * m.shape[1]):] = 0
        n, lab, st, ce = cv2.connectedComponentsWithStats(m.astype(np.uint8)); k = 1 + st[1:, 4].argmax(); return ce[k] + [x0, y0]
    pts = {'R': disc((250, 0, 0), 0, .4), 'B': disc((0, 0, 250), 0, .3), 'Gy': disc((70, 85, 92), .5, 1), 'LB': disc((110, 255, 220), .4, .8), 'Pk': disc((200, 120, 255), .7, 1)}
    A = []; b = []
    for n, q in pts.items():
        v = POS[n][0]; A += [[v[0], 1, 0], [v[1], 0, 1]]; b += list(q)
    s, ox, oy = np.linalg.lstsq(np.array(A), np.array(b), rcond=None)[0]
    err = np.abs(np.array(A) @ [s, ox, oy] - b).max()
    res = {}; low = 9; lead = 9
    for n, (v, point) in POS.items():
        first = point - 36
        px = ox + s * (v[0] + Q[..., 0]); py = oy + s * (v[1] - Q[..., 1])
        look = 255 - cv2.remap(g.astype(np.float32), px.astype(np.float32), py.astype(np.float32), cv2.INTER_CUBIC)
        keep = np.hypot(Q[..., 0], Q[..., 1]) > .47
        def score(ks):
            ink, ins = drawn(ks, first); m = ins & keep
            return np.corrcoef(ink[m], look[m])[0, 1]
        ranks = sorted(((score(ks), ks) for ks in VALID), reverse=True)
        res[n] = ranks[0][1]; low = min(low, ranks[0][0]); lead = min(lead, ranks[0][0] - ranks[1][0])
    out[planet] = res
    print(planet, 'misfit %.1f px, worst match %.2f, smallest lead %.2f' % (err, low, lead))
    for n, k in res.items():
        if k != (0, 2, 4, 6, 8): print('   ', n, k, 'steps', [(b - a) % 10 for a, b in zip(k, k[1:] + k[:1])])
json.dump(out, open('dev-assets/bermudaminx/nets.json', 'w'))
