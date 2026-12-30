"""python tools/twisted/points2.py penrose|mirror   the same as points.py for the Penrose Mirror and the Mirror Crazy, whose axes stand straight in the body.
Marks are places on the body: '1' and '-' its sides, 1 2 3 its cuts from the lower side up, in x, y and z; 'arcs' lie on the round ends."""
from edgefit import *; from scipy.optimize import least_squares
from points import ray
CUT = {c: i for i, c in enumerate('abc')}   # a < b < c: the cuts of an axis
def grid(text): return [(k, tuple(map(float, v.split(',')))) for k, v in (w.split(':') for w in text.split())]
PENROSE = {
 '212804': ((140, 90), grid('+++:645,572 a++:83,268 b++:187,338 c++:308,398 ++c:835,478 ++b:950,405 ++a:1070,335 c+c:495,303 b+c:378,243 a+c:262,188 c+b:620,243 b+b:503,188 a+b:388,135 c+a:742,194 b+a:617,143 a+a:505,95 '
   'cc+:317,648 bc+:207,580 ac+:104,505 cb+:328,773 bb+:220,705 ab+:123,628 ca+:340,898 ba+:238,822 aa+:144,752 +c+:640,835 +b+:633,975 +a+:627,1105 '
   '+cc:816,735 +cb:930,655 +ca:1028,590 +bc:804,855 +bb:912,782 +ba:1009,714 +ac:790,995 +ab:894,912 +aa:985,838 -+c:155,130 -+b:273,87 -+a:388,45 a-+:178,968 b-+:255,1032 c-+:360,1112 +c-:1220,450 +b-:1192,565 +a-:1165,688'),
   {'z': [(400,1148),(470,1190),(530,1202),(590,1180),(625,1130)], 'x': [(1160,322),(1200,360),(1220,400)], 'y': [(110,150),(60,175),(35,215)]}),
 '212949': ((220, 210), grid('---:168,705 -aa:485,402 -ab:645,375 -ac:812,343 -ba:434,306 -bb:590,277 -bc:755,245 -ca:380,218 -cb:538,187 -cc:698,155 '
   'a-a:597,802 a-b:766,770 a-c:932,735 b-a:595,922 b-b:757,888 b-c:914,861 c-a:595,1045 c-b:750,1010 c-c:900,970 a--:195,885 b--:215,1005 c--:235,1120 a-+:1145,685 b-+:1125,795 c-+:1105,905 --a:590,628 --b:765,590 --c:935,555 '
   '-a-:95,470 -b-:55,385 -c-:22,285 -+a:322,92 -+b:470,58 -+c:615,38'), {'-y': [(1110,570),(1140,610),(1148,650)], '-x': [(180,130),(100,180),(50,235)]})}
MIRROR = {'m332/cubein-2.jpg': ((0, 0), grid('+++:445,540 -++:40,295 -+-:382,52 ++-:767,235 +-+:450,757 --+:112,512 +--:728,462 a++:203,390 b++:312,462 ++b:588,405 ++a:665,320 -+b:190,190 -+a:283,125 a+-:530,125 b+-:632,172 '
   '+a+:447,668 -a+:77,430 +a-:745,372 a-+:240,603 b-+:330,672 +-b:573,625 +-a:655,545'), {})}
def solve(P, marks, t0, size, arcs, sides, turns):
    """size(t) -> cuts of the three axes, lower and upper sides; everything else is camera."""
    n = len(t0); C = [camera([m[1] for m in M if set(m[0]) <= set('+-')] + [m[1] for m in M if not set(m[0]) <= set('+-')], p.size, P=np.array([place(size(t0), m[0]) for m in [m for m in M if set(m[0]) <= set('+-')] + [m for m in M if not set(m[0]) <= set('+-')]]) @ T.T)[0] for p, M, T in zip(P, marks, turns)]
    def res(x, full=False):
        S = size(x[:n]); out = []
        for i, (p, M, T) in enumerate(zip(P, marks, turns)):
            c = x[n + 9 * i:n + 9 * i + 9]; off = 100 * c[7:]; out.append((project(c[:7], np.array([place(S, m[0]) for m in M]) @ T.T, p.size) + off - [m[1] for m in M]).ravel()); out.append(c[7:] * 15)
            for side, L in arcs[i].items():
                k = 'xyz'.index(side[-1]); sg = -1 if side[0] == '-' else 1; lo, hi = S[1], S[2]; a, b = [ab for ab in ((0, 1), (1, 2), (2, 0)) if k not in ab][0]   # joins +a and -b
                for m in L:
                    e, d = ray(c[:7], np.array(m) - off, p.size); e, d = e @ T, d @ T; q = e + d * ((hi[k] if sg > 0 else lo[k]) - e[k]) / d[k]; r = x[n - 3 + k]
                    out.append(np.array([150 * (math.hypot(q[a] - hi[a] + r, q[b] - lo[b] - r) - r)]))
        return out if full else np.concatenate(out)
    b = least_squares(res, np.r_[t0, np.concatenate([np.r_[c, 0, 0] for c in C])], loss='soft_l1', f_scale=3, x_scale='jac', max_nfev=300)
    for i, p in enumerate(P):
        c = b.x[n + 9 * i:n + 9 * i + 9]; e = np.hypot(*(project(c[:7], np.array([place(size(b.x[:n]), m[0]) for m in marks[i]]) @ turns[i].T, p.size) + 100 * c[7:] - [m[1] for m in marks[i]]).T); p.cam = c[:7]; p.turn = turns[i]; print(p.name, 'marks off by', np.median(e).round(1), 'at most', e.max().round(1), 'at', marks[i][int(e.argmax())][0], 'lens off by', (100 * c[7:]).round(0))
        m = 100 * c[7:]
        if np.abs(m).sum() > 8:
            w, h = p.size; a, d = (int(round(2 * abs(v))) for v in m); im = Image.new('RGB', (w + a, h + d), p.im.getpixel((2, 2))); im.paste(p.im, (a if m[0] < 0 else 0, d if m[1] < 0 else 0)); p.name = p.name[:-4] + '-lens.jpg'; im.save(PH + p.name, quality=95); p.cam[6] += math.log(max(p.size) / max(im.size)); p.im, p.size = im, im.size
    return b.x[:n]
def place(S, at):
    cuts, lo, hi = S; return np.array([hi[k] if c == '+' else lo[k] if c == '-' else cuts[k][CUT[c]] for k, c in enumerate(at)])
if __name__ == '__main__':
    if sys.argv[1] == 'penrose':
        names = list(PENROSE); marks = [[(k, (x + PENROSE[n][0][0], y + PENROSE[n][0][1])) for k, (x, y) in PENROSE[n][1]] for n in names]; arcs = [{s: [(x + PENROSE[n][0][0], y + PENROSE[n][0][1]) for x, y in L] for s, L in PENROSE[n][2].items()} for n in names]
        P = [Photo(f'penrose/20221009_{n}.jpg', marks=[(q, (0, 0, 0)) for _, q in M][:0] or None, corners=[(np.nan,) * 2] * 6 + [(1, 1)]) for n, M in zip(names, marks)]
        # middle and inner layer of each axis (one thickness), the radius; the body is a cube
        size = lambda t: ([t[k] + t[3] * np.array([-1, 0, 1]) for k in range(3)], -np.ones(3), np.ones(3))
        t = solve(P, marks, np.array([-.2, .07, .14, .35, .6, .5, .6]), size, arcs, None, [np.eye(3), np.array([[0, -1, 0], [-1, 0, 0], [0, 0, -1]], float)])
        print('middle', t[:3].round(4), 'inner layer', t[3].round(4), 'radii', t[4:].round(4)); T = np.r_[size(t)[0][0], size(t)[0][1], size(t)[0][2], t[6], .04, .045, 1, 1, 1, t[4], t[5]]
        json.dump({'t': T.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'penrose.json', 'w'))
        from fit_penrose import model; draw(P, model(T), 'penrose.jpg', 900)
    else:
        n, (o, M, A) = next(iter(MIRROR.items())); P = [Photo(n, corners=[(np.nan,) * 2] * 6 + [(1, 1)])]
        size = lambda t: ([[t[0] - t[3], t[0] + t[3]], [t[1]], [t[2] - t[3], t[2] + t[3]]], np.array([-1, -t[4], -t[5]]), np.array([1, t[4], t[5]]))
        t = solve(P, [M], np.array([.13, -.1, -.04, .25, .7, 1.]), size, [{}], None, [np.eye(3)]); print('middle', t[:3].round(4), 'cut', t[3].round(4), 'half', t[4:].round(4))
        T = np.r_[0, 0, 0, t[:4], .584, 0, .037, .034, .05, t[4:]]; json.dump({'t': T.tolist(), 'cams': {p.name: [p.cam.tolist(), p.turn.tolist()] for p in P}}, open(OUT + 'crazy-mirror.json', 'w'))
        from fit_crazy import model; draw(P, model(T), 'crazy-mirror.jpg', 900)
