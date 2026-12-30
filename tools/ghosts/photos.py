"""The photos of the seven puzzles, and where the corners of their bodies are on them (in thousandths of the longer side)."""
import sys; sys.path.insert(0, 'tools/remold')
from minxes import *
torch.set_num_threads(2)
D22 = 'dev-assets/chunk22/'
mk = lambda s: [None if p == '-' else tuple(map(float, p.split(','))) for p in s.split()]
# cube: near corner N, its neighbours A B C anticlockwise, and the corners between them AB BC CA. dodecahedron: as dodeca_pts. quad: the four corners of one face.
MARKS = {
 'mega1': ('mega/IMG_20230205_185230.jpg', 'dod', '300,420 655,397 250,705 200,215 688,160 425,72 520,840 752,655 100,365 120,640'),
 'mega2': ('mega/IMG_20230205_185245.jpg', 'dod', '360,492 697,440 312,790 205,300 675,218 405,157 575,888 800,688 92,475 147,742'),
 'mega3': ('mega/IMG_20230205_185304.jpg', 'dod', '345,425 685,412 245,722 218,228 705,212 440,120 495,867 755,700 90,390 95,655'),
 'kilo1': ('kilo/1678604762045-scaled.jpg', 'cube', '545,478 835,245 78,270 500,855 460,93 135,650 722,632'),
 'kilo2': ('kilo/1678604762060.jpg', 'cube', '452,467 797,288 92,212 378,877 440,120 112,607 700,640'),
 'kilo3': ('kilo/1678604762078.jpg', 'cube', '360,610 826,429 112,292 372,928 532,148 197,640 735,700'),
 'kilo4': ('kilo/1678604762093.jpg', 'cube', '505,530 895,262 105,292 515,915 505,90 235,645 812,612'),
 'hexa016': ('hexa/v016.jpg', 'quad', '772,-3 340,68 385,478 825,443'),
 'hexa102': ('hexa/v102.jpg', 'cube', '768,165 765,82 345,90 682,520 455,28 330,440 -'),
 'hexa053': ('hexa/v053.jpg', 'cube', '807,198 702,0 329,250 783,507 343,49 397,520 -'),
 'hexa020': ('hexa/v020.jpg', 'quad', '697,75 297,67 150,408 672,458'),
 'hexa010': ('hexa/v010.jpg', 'cube', '373,487 817,440 344,-11 325,427 782,0 306,107 -'),
 'hexa098': ('hexa/v098.jpg', 'cube', '729,162 - 325,165 726,495 415,26 380,469 -'),
 'hexa014': ('hexa/v014.jpg', 'cube', '553,153 812,160 285,65 - - 248,405 723,493'),
 'hexa140': ('hexa/v140.jpg', 'cube', '728,392 812,126 275,245 - 463,38 313,500 -'),
 'cgh1': ('cghost/IMG_20230507_144918.jpg', 'cube', '782,690 922,615 572,58 220,820 790,118 78,272 -'),
 'cgh2': ('cghost/IMG_20230508_074528.jpg', 'cube', '440,548 900,365 173,218 405,862 580,93 175,550 745,692'),
 'cgh3': ('cghost/IMG_20230508_074553.jpg', 'cube', '683,548 828,213 127,370 585,875 358,75 157,692 -'),
 'cmi1': ('cmirror/IMG_20230310_075103.jpg', 'cube', '462,590 800,305 100,358 495,893 445,137 198,660 768,620'),
 'cmi2': ('cmirror/IMG_20230310_075128.jpg', 'quad', '835,222 243,192 190,782 805,830'),
 'cmi3': ('cmirror/IMG_20230310_075202.jpg', 'cube', '692,490 775,108 122,448 748,802 297,90 268,765 808,440'),
 'fto1': ('fto/masterskewbghost.jpg', 'dod', '672,600 250,545 725,870 815,272 200,190 530,55 415,955 130,795 900,395 865,650'),
 'fto2': ('fto/masterskewbghost1.jpg', 'dod', '535,597 125,445 530,932 852,370 258,85 635,47 245,895 30,620 960,520 810,828'),
 'fto3': ('fto/masterskewbghost2.jpg', 'dod', '675,478 243,400 738,835 842,228 245,110 580,35 382,945 97,705 932,430 872,735'),
 'fto4': ('fto/20240701193312.jpg', 'dod', '603,343 175,300 668,765 785,160 212,105 545,38 340,920 55,655 942,410 895,740'),
 'fto5': ('fto/20240701193318.jpg', 'dod', '574,503 190,368 601,880 825,270 265,95 615,45 290,925 50,650 955,485 860,805'),
 'fto6': ('fto/20240701193331.jpg', 'dod', '626,505 222,410 715,855 828,262 250,130 590,60 358,960 88,712 965,465 890,790'),
 'rho1': ('rhomdo/IMG_20251019_090941.jpg', 'rhomb', '345,352 195,710 575,745 750,378 | 595,165 825,540 690,842 365,810 165,430 305,232'),
 'rho2': ('rhomdo/IMG_20251019_091031.jpg', 'trap', '230,748 735,748 615,395 350,393 | 265,208 690,218 780,517 570,802 370,802 150,508'),
 'rho3': ('rhomdo/IMG_20251019_091221.jpg', 'trap', '370,635 600,872 790,598 705,462 | 608,155 320,775 195,665 145,385 300,297'),
}
CUBE_PTS = [(1, 1, 1), (-1, 1, 1), (1, -1, 1), (1, 1, -1), (-1, -1, 1), (1, -1, -1), (-1, 1, -1)]
QUAD_PTS = [(1, 1, 1), (-1, 1, 1), (-1, -1, 1), (1, -1, 1)]
# The trapezo-rhombic dodecahedron: six sides round its axis z, three slanting faces above and the same three below. All 1 from the middle.
TRD = [nrm((np.cos(np.radians(60 * k)), np.sin(np.radians(60 * k)), 0)) for k in range(6)] + [(np.cos(np.radians(a)) / 3 ** .5, np.sin(np.radians(a)) / 3 ** .5, s * (2 / 3) ** .5) for s in (1, -1) for a in (30, 150, 270)]
def trd_faces():
    """Its corners, one side anticlockwise from its long edge, and one slanting face from the pole on."""
    V = verts(TRD); out = {}
    for key, f in (('trap', 0), ('rhomb', 6)):
        n = np.array(TRD[f]); P = [p for p, g in V if f in g]; c = np.mean(P, 0); u = nrm(P[0] - c); w = np.cross(n, u); P.sort(key=lambda p: np.arctan2((p - c) @ w, (p - c) @ u)); L = [np.linalg.norm(P[(i + 1) % 4] - P[i]) for i in range(4)]
        k = int(np.argmax(L)) if key == 'trap' else int(np.argmax([p[2] for p in P])); out[key] = [P[(i + k) % 4] for i in range(4)]
    return [p for p, _ in V], out
def shot(key, **k):
    """A photo with its camera set from the marks."""
    path, kind, s = MARKS[key]; a = s.split('|'); m = mk(a[0]); p = Photo(D22 + path, **k); W = max(p.raw.shape[:2]) / 1000; px = lambda q: (q[0] * W, q[1] * W); best = None
    if kind == 'dod': ways = [dodeca_pts(o) for o in (1, -1)]
    elif kind == 'cube': ways = [CUBE_PTS]
    elif kind == 'quad': ways = [QUAD_PTS]
    else:
        V, F = trd_faces(); q = F[kind]; ways = [q] if kind == 'trap' else [q, q[2:] + q[:2], q[1:] + q[:1], q[3:] + q[:3]]
    for w in ways:
        e = p.pose([q for q, t in zip(w, m) if t], [px(t) for t in m if t], tries=24)
        if len(a) > 1:   # which other corners lie nearest to the marks of the outline
            for _ in range(2): xy = p.project(np.array(V, np.float32)); near = [int(np.argmin(np.linalg.norm(xy - px(t), axis=1))) for t in mk(a[1])]; e = p.pose(list(w) + [V[i] for i in near], [px(t) for t in m + mk(a[1])], tries=24)
        if best is None or e < best[0]: best = (e, p.cam.clone())
    p.cam = best[1]; print(key, 'marks off by', round(best[0] / W, 1), 'thousandths; zoom', np.round(p.cam[5:].tolist(), 2), flush=True); return p
DODB = [('plane', n, 1.) for n in DODECA]; CUBB = [('plane', n, 1.) for n in CUBE]; TRDB = [('plane', n, 1.) for n in TRD]
G24 = group(CUBE)
if __name__ == '__main__':
    tiles = []
    for k in sys.argv[1:] or MARKS:
        p = shot(k); b = {'dod': DODB, 'cube': CUBB, 'quad': CUBB}.get(MARKS[k][1], TRDB); V = verts([s[1] for s in b]); im = p.raw.copy(); t = max(2, p.S // 500)
        xy = p.project(np.array([q for q, _ in V], np.float32))
        for i, (_, f) in enumerate(V):
            for j, (_, g) in enumerate(V):
                if i < j and len(set(f) & set(g)) == 2: cv2.line(im, tuple(int(v) for v in np.clip(xy[i], -9999, 9999)), tuple(int(v) for v in np.clip(xy[j], -9999, 9999)), (255, 0, 255), t)
        c = 480 / p.S; im = cv2.resize(im, None, fx=c, fy=c); q = np.full((480, 480, 3), 255, np.uint8); q[:im.shape[0], :im.shape[1]] = im[:480, :480]; tiles.append(q)
    tiles += [np.full_like(tiles[0], 255)] * (-len(tiles) % 6); cv2.imwrite('fit-out/ghosts/cams.jpg', np.vstack([np.hstack(tiles[i:i + 6]) for i in range(0, len(tiles), 6)]))
