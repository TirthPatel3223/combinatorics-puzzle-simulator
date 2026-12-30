"""Cameras of the photos for tools/assorted/lay.py: python tools/bermudaminx/cams.py  (after fit.py ball)
The cut is the app's; only cameras are fitted, on the dark grooves. PuzzleMad's pictures start from corners of the dodecahedron
marked by hand (three sides that meet: x,y). Writes the eight puzzles' rows of tools/assorted/photos.json and fit-out/bermudaminx/second.png."""
from fit import *
from golden import depth
BEND = .475
SET = 'dev-assets/bermudaminx/photos/pm-Bermudaminx_set_of_8.jpg'
# On the group photo, cropped to y 30-660 and enlarged 1.5 times.
MARKS = dict(
    jupiter='U-F-L 655,432 U-F-R 500,520 U-R-BR 540,655 U-BR-BL 760,650 U-BL-L 818,510 BR-DBR-B 690,915 R-BR-DBR 515,825 BR-BL-B 825,795',
    uranus='U-F-L 684,47 U-F-R 577,150 U-R-BR 682,218 U-BR-BL 855,182 U-BL-L 838,62 BR-DBR-B 826,452 R-BR-DBR 685,398 BR-BL-B 930,300',
    neptune='U-F-L 207,265 U-F-R 72,383 U-R-BR 140,480 U-BR-BL 343,425 U-BL-L 355,290 BR-DBR-B 345,690 R-BR-DBR 142,652 BR-BL-B 440,560',
    earth='U-F-L 2190,285 U-F-R 2060,318 U-R-BR 2085,470 U-BR-BL 2295,490 U-BL-L 2335,375 BR-DBR-B 2090,725 R-BR-DBR 1985,590 BR-BL-B 2283,665',
    mars='U-F-R 1745,428 U-R-BR 1592,480 U-BR-BL 1625,635 U-BL-L 1833,660 U-F-L 1893,545 BR-BL-B 1545,785 BL-B-DBL 1685,895 BL-L-DBL 1845,835',
    saturn='U-R-BR 1680,50 U-BR-BL 1585,140 U-BL-L 1655,222 U-F-L 1830,215 U-F-R 1830,90 BL-L-DBL 1612,385 L-F-DL 1868,350 L-DBL-DL 1735,428')
VENUS = 'U-F-R 755,205 U-R-BR 1018,215 U-F-L 718,75 U-BR-BL 1070,75 U-BL-L 885,10 F-R-DR 690,400 R-BR-DBR 1060,425 R-DR-DBR 875,560'  # on a sheet: x less 600, times 1562 / 600
def corner(name): return np.linalg.solve(np.array([N[f] for f in name.split('-')]), np.ones(3))
def marks(at): return np.array([corner(n) for n in at.split()[::2]]), np.array([list(map(float, q.split(','))) for q in at.split()[1::2]])
def lens():
    """On the wide group photo a puzzle near its rim is seen askew. One focal length for all six, then for each the turn that
    brings it to the middle of the picture: a camera only turned on the spot shows the same thing without the slant."""
    im = cv2.imread(SET); H, W = im.shape[:2]; mid = np.array([W / 2, H / 2]); C = {p: (lambda P, q: (P, q / 1.5 + [0, 30]))(*marks(at)) for p, at in MARKS.items()}
    def view(c, f, P): Q = Rot.from_rotvec(c[:3]).apply(P); z = np.exp(c[5]) - Q[:, 2]; return mid + f * np.c_[(Q[:, 0] + c[3]) / z, -(Q[:, 1] + c[4]) / z]
    best = {}
    for p, (P, q) in C.items():
        for turn in Rot.random(60, random_state=1):
            t = (q.mean(0) - mid) / 1600 * 12; g = least_squares(lambda c: (view(c, 1600, P) - q).ravel(), np.r_[turn.as_rotvec(), t[0], -t[1], np.log(12)], loss='soft_l1', f_scale=5, x_scale=[.1, .1, .1, .3, .3, .1])
            if p not in best or g.cost < best[p].cost: best[p] = g
    g = least_squares(lambda x: np.concatenate([(view(x[1 + 6 * i:7 + 6 * i], np.exp(x[0]), P) - q).ravel() for i, (P, q) in enumerate(C.values())]), np.r_[np.log(1600), np.concatenate([best[p].x for p in C])], loss='soft_l1', f_scale=3, x_scale=[.1] + [.1, .1, .1, .3, .3, .1] * 6)
    f = np.exp(g.x[0]); out = {}; print('group photo: focal length %.0f px of %d, marks off %.1f px' % (f, W, np.abs(g.fun).mean()))
    for i, p in enumerate(C):
        c = g.x[1 + 6 * i:7 + 6 * i]; to = U(np.array([c[3], c[4], -np.exp(c[5])])); x = U(np.cross([0, 1, 0], -to)); R = np.array([x, np.cross(-to, x), -to]); S = 700; F = .36 * S * np.exp(c[5]) / 1.25
        flip = np.diag([1, -1, -1.]); K = np.array([[f, 0, mid[0]], [0, f, mid[1]], [0, 0, 1]]); K2 = np.array([[F, 0, S / 2], [0, F, S / 2], [0, 0, 1]]); M = K2 @ flip @ R @ flip @ np.linalg.inv(K); name = f'dev-assets/bermudaminx/photos/pm-set-{p}.png'
        cv2.imwrite(name, cv2.warpPerspective(im, M, (S, S), flags=cv2.INTER_CUBIC)); q = np.c_[C[p][1], np.ones(len(C[p][1]))] @ M.T; out[p] = (p, name, cv2.imread(name), C[p][0], q[:, :2] / q[:, 2:])
    return out
# Frame at 0:52 of the review of all versions by R de rubik (youtube.com/watch?v=xKqUTpuQezk), 1920 x 1080.
MERCURY = {'52s': 'U-F-R 210,294 U-F-L 639,216 U-BL-L 798,555 U-BR-BL 591,846 U-R-BR 174,705 L-F-DL 735,66 BL-L-DBL 990,540 R-BR-DBR 99,720 F-R-DR 126,264'}
def face(im, f, c, P, q, name):
    """The picture as the same camera would see it, turned towards the puzzle that stands at c."""
    H, W = im.shape[:2]; mid = np.array([W / 2, H / 2]); to = U(np.array([c[3], c[4], -np.exp(c[5])])); x = U(np.cross([0, 1, 0], -to)); R = np.array([x, np.cross(-to, x), -to]); S = 700; F = .36 * S * np.exp(c[5]) / 1.25
    flip = np.diag([1, -1, -1.]); K = np.array([[f, 0, mid[0]], [0, f, mid[1]], [0, 0, 1]]); M = np.array([[F, 0, S / 2], [0, F, S / 2], [0, 0, 1]]) @ flip @ R @ flip @ np.linalg.inv(K)
    cv2.imwrite(name, cv2.warpPerspective(im, M, (S, S), flags=cv2.INTER_CUBIC)); q = np.c_[q, np.ones(len(q))] @ M.T; return cv2.imread(name), q[:, :2] / q[:, 2:]
def mercury(at):
    """The puzzle stands at the frame's rim too, and alone: the focal length whose grooves come out darkest and stickers brightest is taken."""
    im = cv2.imread(f'dev-assets/bermudaminx/photos/yt-mercury-{at}.png'); P, q = marks(MERCURY[at]); H, W = im.shape[:2]; mid = np.array([W / 2, H / 2]); tried = []
    for f in (1000, 1300, 1600, 2000, 2600):
        view = lambda c: (lambda Q, z: mid + f * np.c_[(Q[:, 0] + c[3]) / z, -(Q[:, 1] + c[4]) / z])(Rot.from_rotvec(c[:3]).apply(P), np.exp(c[5]) - Rot.from_rotvec(c[:3]).apply(P)[:, 2]); d0 = f * 2.5 / 850; t = (q.mean(0) - mid) / f * d0
        g = min((least_squares(lambda c: (view(c) - q).ravel(), np.r_[turn.as_rotvec(), t[0], -t[1], np.log(d0)], loss='soft_l1', f_scale=5, x_scale=[.1, .1, .1, .3, .3, .1]) for turn in Rot.random(40, random_state=1)), key=lambda g: g.cost)
        name = f'dev-assets/bermudaminx/photos/yt-mercury-{at}-{f}.png'; m, xy = face(im, f, g.x, P, q, name); job = ('mercury', name, m, P, xy); r = fit(job); tried.append((r[6], job)); print('   mercury', at, 'focal length', f, 'marks off %.1f' % np.abs(g.fun).mean(), r[4], 'score %.4f' % r[6])
    best = min(tried, key=lambda t: t[0])[1]
    for _, j in tried:
        if j[1] != best[1]: os.remove(j[1])
    return best
def venus():
    f = SET.replace('pm-Bermudaminx_set_of_8', 'pm-Bermuda_Megaminx_Venus'); im = cv2.imread(f); H, W = im.shape[:2]; P, q = marks(VENUS); return 'venus', f, im, P, (q - [600, 0]) * H / 600
def proj(cam, P, w, h): q = project(cam, P, w); return q + [0, (h - w) / 2]
def fit(a):
    p, f, im, P, xy = a; h, w = im.shape[:2]; beyond = ball(depth(BEND), BEND); k = 750 / w; best = None
    if P is not None:
        for turn in Rot.random(60, random_state=1):
            g = least_squares(lambda c: np.r_[(proj(c, P, w, h) - xy).ravel() * k, 6 * (c[5] - np.log(9))], np.r_[turn.as_rotvec(), 0, 0, np.log(9), np.log(3)], loss='soft_l1', f_scale=8, x_scale=[.1, .1, .1, .02, .02, .1, .1])
            if best is None or g.cost < best.cost: best = g
        cam = best.x; off = np.linalg.norm(proj(cam, P, w, h) - xy, axis=1).mean() * k
    else: cam = xy; off = 0
    faces = [n for n in NAMES if (eye(cam) - N[n]) @ N[n] > .22 * np.linalg.norm(eye(cam) - N[n])]; pts, wt = Lines(p, faces).at(beyond); pts, wt = pts[wt > .5], wt[wt > .5]
    ep = np.concatenate([np.linspace(a, b, 16) for i, a in enumerate(CORNERS) for b in CORNERS[:i] if sum(N[n] @ a > .999 and N[n] @ b > .999 for n in faces) == 2])
    # Between the lines there must be bright stickers, or the lines slide onto a dark table.
    mid = []
    for n in faces:
        q = np.random.default_rng(2).uniform(-.75, .75, (900, 3)); q = q - (q @ N[n] - 1)[:, None] * N[n]; q = q[(q @ np.array([N[m] for m in NAMES if m != n]).T).max(1) < .93]; mid.append(q[np.linalg.norm(q[:, None] - pts[None], axis=2).min(1) > .075])
    mid = np.concatenate(mid)
    for s in (14, 9, 5, 2.5):
        d = dark(im, s / k); c0 = cam; r = lambda c: np.r_[look(d, proj(c, pts, w, h)) * (1200 / len(pts)) ** .5, .7 * look(d, proj(c, ep, w, h)), (1200 / len(mid)) ** .5 * (1 - look(d, proj(c, mid, w, h))), 4 * (c[5] - np.log(12 if P is None else 7))]
        cam = least_squares(r, cam, x_scale=[.02, .02, .02, .004, .004, .05, .05], diff_step=1e-4, max_nfev=25).x
    o = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    for q in proj(cam, pts, w, h) * k: cv2.circle(o, tuple(int(v) for v in q.round()), 1, (0, 255, 0), -1)
    for q in proj(cam, ep, w, h) * k: cv2.circle(o, tuple(int(v) for v in q.round()), 1, (255, 255, 0), -1)
    hull = cv2.convexHull(proj(cam, np.array(CORNERS), w, h).astype(np.float32))[:, 0] / [w, h]
    return p, f, cam, hull, 'marks off %.1f px, grey %.3f, stickers %.3f, log distance %.2f' % (off, look(d, proj(cam, pts, w, h)).mean(), look(d, proj(cam, mid, w, h)).mean(), cam[5]), cv2.copyMakeBorder(o, 0, max(0, 760 - o.shape[0]), 0, 0, cv2.BORDER_CONSTANT)[:760], look(d, proj(cam, pts, w, h)).mean() - look(d, proj(cam, mid, w, h)).mean()
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    cams = json.load(open('fit-out/bermudaminx/cams-ball.json'))['cams']
    jobs = [(p, 'dev-assets/bermudaminx/photos/zii-mfo-%02d.jpg' % PHOTO[p], load(p), None, np.array(cams[p])) for p in PHOTO] + [venus(), *map(mercury, MERCURY), *lens().values()]
    J = json.load(open('tools/assorted/photos.json', encoding='utf8')); rows = {p: [] for p in PHOTO}; tiles = []
    with ProcessPoolExecutor(6) as pool:
        for p, f, cam, hull, text, o, _ in pool.map(fit, jobs):
            print(p, text); tiles.append(o); rows[p].append(f + '!cam=' + ','.join('%.5f' % v for v in cam) + ('!hull=' + ';'.join('%.3f,%.3f' % tuple(q) for q in hull) if 'zii' not in f else ''))
    for p in rows: J['dayan-bermuda-megaminx-' + p] = rows[p]
    open('tools/assorted/photos.json', 'w', encoding='utf8', newline='\n').write(json.dumps(J, indent=1, ensure_ascii=False) + '\n')
    t = tiles[8:16]; cv2.imwrite('fit-out/bermudaminx/second.png', cv2.resize(np.vstack([np.hstack(t[:4]), np.hstack(t[4:8])]), None, fx=.62, fy=.62, interpolation=cv2.INTER_AREA))
