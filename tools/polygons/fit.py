"""Camera and proportions of the prisms from points read off the photos: python tools/polygons/fit.py [name...]
Lengths in inradii of the polygon. A prism's side 0 faces +z, side k is k steps further round to the right (seen with the shown end up).
For every photo: camera, half height H, height h of the layer lines, then every point of a cut carried back onto its face."""
import sys, json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot

def vert(n, k, y):  # corner between side k and side k+1
    a = (k + .5) * 2 * np.pi / n; r = 1 / np.cos(np.pi / n); return np.array([r * np.sin(a), y, r * np.cos(a)])

# corners: (k, level, x, y) with level in top, up, low, bottom; a cut point: (side, level or None, x, y)
P = {
 'triangle-1-2': dict(n=3, size=(823, 823), corners=[(-1,'H',96,350),(0,'H',720,350),(1,'H',413,81),(-1,'-H',124,676),(0,'-H',688,676),(-1,'h',106,468),(0,'h',709,468),(-1,'-h',115,575),(0,'-h',700,575)],
   cuts=[(0,341,351),(0,322,440),(0,481,351),(0,500,440),(0,307.5,490),(0,307.5,555),(0,323,590),(0,345,674),(0,495,590),(0,470,674)], top=[(393,270),(349,349),(429,270),(473,349),(300,176),(378,223),(236,229),(370,246)]),
 'heptagon-1-2': dict(n=7, size=(823, 823), corners=[(-1,'H',283,397),(0,'H',566,395),(-1,'-H',292,766),(0,'-H',531,758),(-1,'h',285,537),(0,'h',556,531),(-1,'-h',290,657),(0,'-h',546,650),(-2,'H',117,265),(1,'H',707,258),(1,'h',686,399),(1,'-h',665,518),(-2,'h',130,408),(-2,'-h',142,520),(-3,'H',183,117),(3,'H',400,60),(2,'H',613,112)],
   cuts=[(0,379,400),(0,370,510),(0,470,397),(0,475,510),(0,360,550),(0,360,635),(0,365,670),(0,374,755),(0,467,665),(0,452,750)], top=[(397,280),(383,390),(431,270),(469,390)]),
 'pentagon-1-1': dict(n=5, size=(800, 600), corners=[(-1,'H',325,312),(0,'H',596,271),(-1,'-H',327,546),(0,'-H',555,509),(-1,'h',329,399),(0,'h',584,358),(-1,'-h',330,476),(0,'-h',568.5,439),(-2,'H',202,156),(-2,'-H',226,392),(-2,'h',210,253),(-2,'-h',218.5,326),(-3,'H',374,49),(1,'H',593,107)],
   cuts=[(0,422,295),(0,411,368),(0,502,283.5),(0,505,355),(0,400,400),(0,400,445),(0,402,470),(0,410.6,530),(0,494,454),(0,480.3,518)], top=[(416,201),(422,293),(442,200),(501,281)]),
 'octagon-1-3': dict(n=8, size=(823, 823), corners=[(0,'H',443,385),(-1,'H',236,346),(1,'H',631,327),(0,'-H',433,744),(-1,'-H',247,699),(1,'-H',600,686),(0,'h',441,516),(-1,'h',239,474),(1,'h',620,460),(0,'-h',437,636),(-1,'-h',243,591),(1,'-h',607.5,579),(-2,'H',152,233),(2,'H',681,210),(-3,'H',234,125),(4,'H',403,82),(3,'H',577.5,114.5)],
   cuts=[(0,305,357.5),(0,308,445),(0,370,373),(0,370,445),(0,309.5,537),(1,507.5,367),(1,567.5,349)], top=[]),
 'hexagon-1-2': dict(n=6, size=(1206, 1206), corners=[(-1,'H',401.6,352),(0,'H',787,351),(-1,'-H',422.6,914),(0,'-H',767,927),(-1,'h',411,555),(0,'h',779.5,555),(-1,'-h',417,747),(0,'-h',772.6,749.5),(-2,'H',286,291.6),(-2,'h',301.6,468),(-2,'-h',317,633.7),(-2,'-H',327,772),(1,'H',928,284),(1,'h',928,470),(1,'-h',915,641.6),(1,'-H',909.5,786),(-3,'H',488,239),(2,'H',762,237)],
   cuts=[(0,536,351),(0,650,351),(0,542,526),(0,651,526),(0,541,657),(0,542.6,841.6),(0,643.7,841.6)], top=[]),
 'hexagon-1-3': dict(n=6, size=(1206, 1206), corners=[(-1,'H',358,344.7),(0,'H',793.5,350.6),(-1,'-H',386,959),(0,'-H',765,989),(-1,'h',368,567),(0,'h',784,579),(-1,'-h',376,773),(0,'-h',768,792),(-2,'H',244.7,265),(-2,'h',266.5,462),(-2,'-h',281.8,633),(-2,'-H',294.7,786),(1,'H',976,265),(1,'h',964,468),(1,'-h',950.6,656.5),(1,'-H',943,830)],
   cuts=[(0,511,347.6),(0,637.6,349),(0,634.7,680)], top=[]),
 'hexagon-0-5': dict(n=6, size=(823, 823), corners=[(-1,'H',344,411),(0,'H',604,374),(-1,'-H',345,702),(0,'-H',571,667),(-1,'h',345,521),(0,'h',593,481),(-1,'-h',345,617),(0,'-h',580,580),(-2,'H',169,284),(-2,'h',179,390),(-2,'-h',187,484),(-2,'-H',196,571),(1,'H',662,219),(-3,'H',257,136),(-4,'H',485,105)],
   cuts=[(0,473,393),(0,472,470),(0,460,625),(0,457,680),(-1,254,350),(-1,258,560)], top=[(432,275),(472,388)]),
 'hexagon-0-2': dict(n=6, size=(823, 823), flip=1, corners=[(-1,'H',218,316),(0,'H',488,353),(-1,'-H',235,675),(0,'-H',482,720),(-1,'h',223,449),(0,'h',487,485),(-1,'-h',229,570),(0,'-h',485,605),(1,'H',671,255),(1,'h',663,380),(1,'-h',655,498),(1,'-H',642,609),(-2,'H',161,186),(2,'H',579,126),(3,'H',347,96)],
   cuts=[(0,350,334),(0,349,420),(0,356,520),(0,358,650),(1,581,310)], top=[]),
 'hexagon-0-tower-2': dict(n=6, size=(823, 823), corners=[(-1,'H',335.5,208),(0,'H',583,190),(-1,'-H',339,779),(0,'-H',552,758),(-1,'k',336,335),(0,'k',576,315),(-1,'h',337,458),(0,'h',569,437),(-1,'-h',338,573),(0,'-h',561,551),(-1,'-k',339,681),(0,'-k',555,657),(-2,'H',182,132),(-2,'-H',212,672),(1,'H',643,103),(-3,'H',277,53),(2,'H',486,40)],
   cuts=[(0,459,200),(0,455,385),(0,445,725),(-1,256,172)], top=[(428,130),(457,196)]),
 'mf8-super-square-1-1': dict(n=4, size=(859, 519), corners=[(0,'H',646,265),(-1,'H',465,155),(1,'H',834,168),(2,'H',655,59),(0,'-H',643,489),(-1,'-H',470,370),(1,'-H',820,377),(0,'k',645,325),(0,'0',644,381),(0,'-k',643,437),(-1,'k',467,212),(-1,'0',468,267),(-1,'-k',469,322),(1,'k',831,224),(1,'0',827,277),(1,'-k',823,329)],
   cuts=[(0,529,194),(0,573.7,225.6),(1,719.7,230),(1,768.4,201.6)], top=[]),
}

def project(q, X):
    R = Rot.from_rotvec(q[:3]).as_matrix(); c = X @ R.T + q[3:6]; f = np.exp(q[6]); return f * c[:, :2] / c[:, 2:3]

def solve(name):
    d = P[name]; n = d['n']; W, Hh = d['size']; mid = np.array([W / 2, Hh / 2]); s = max(W, Hh)
    lev = sorted({l.strip('-') for _, l, _, _ in d['corners']} - {'0'}); two = np.array([[x, y] for *_, x, y in d['corners']])
    obs = (two - mid) / s
    def world(z):
        v = dict(zip(lev, z)); v['0'] = 0; return np.array([vert(n, k, -v[l[1:]] if l[0] == '-' else v[l]) for k, l, _, _ in d['corners']])
    free = name.startswith('mf8') or name.startswith('pentagon')  # cropped pictures: the optical axis may lie elsewhere
    best = None
    for el in (20, 35, 50):
        for az in ((-45, -22, 0, 22, 45) if n != 3 else (0,)):
            # camera looks along +z, image y down
            R = Rot.from_euler('yx', [az, el], degrees=True).as_matrix(); R = np.diag([1, -1, -1]) @ R
            q0 = np.r_[Rot.from_matrix(R).as_rotvec(), 0, 0, 8, np.log(2.5), [1.0 if l == 'H' else .3 if l == 'h' else .6 for l in lev], 0, 0]
            fun = lambda q: np.r_[(project(q, world(q[7:7 + len(lev)])) + q[-2:] - obs).ravel() * s, q[-2:] * (30 if free else 1e4), (q[6] - 1.0) * .3]
            try: r = least_squares(fun, q0, loss='soft_l1', f_scale=2, max_nfev=300)
            except Exception: continue
            if best is None or r.cost < best.cost: best = r
    q = best.x; res = project(q, world(q[7:7 + len(lev)])) + q[-2:] - obs; v = dict(zip(lev, q[7:7 + len(lev)]))
    R = Rot.from_rotvec(q[:3]).as_matrix(); eye = -R.T @ q[3:6]
    def ray(x, y): c = np.array([*(np.array([x, y]) - mid) / s - q[-2:], np.exp(q[6])]); return R.T @ c
    print(f"{name:22s} rms {np.sqrt((res**2).sum(1).mean())*s:.2f}px  f {np.exp(q[6]):.2f} c {np.round(q[-2:],3)} dist {np.linalg.norm(eye):.1f} ", {k: round(float(x), 3) for k, x in v.items()}, 'half side', round(np.tan(np.pi / n), 3))
    out = []
    for side, x, y in d['cuts']:
        a = side * 2 * np.pi / n; N = np.array([np.sin(a), 0, np.cos(a)]); r = ray(x, y); p = eye + r * (1 - N @ eye) / (N @ r); t = np.array([np.cos(a), 0, -np.sin(a)])
        out.append((round(float(p @ t), 3), round(float(p[1]), 3)))
    print('   on the sides (across, up):', out)
    if d['top']:
        o = [];
        for x, y in d['top']: r = ray(x, y); p = eye + r * (v['H'] - eye[1]) / r[1]; o.append((round(float(p[0]), 3), round(float(p[2]), 3)))
        print('   on the top (x, z):', o)
    return {'q': q.tolist(), 'levels': v}
if __name__ == '__main__':
    out = {k: solve(k) for k in (sys.argv[1:] or P)}
    json.dump(out, open('fit-out/polygons/cameras.json', 'w'))
