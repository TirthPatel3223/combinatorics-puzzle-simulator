"""Cameras for tools/gridmods/layover.py from the corners of the body, read off tiles of 480 x 480.
A corner 'FRD' is where the hexagons F and R meet the triangle opposite D. Writes photos.json and layover.json.  python tools/drums/cams.py"""
import json, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
a = np.sqrt(8) / 3; N = dict(F=(0, 1 / 3, a), R=(a * np.sin(np.radians(120)), 1 / 3, a * np.cos(np.radians(120))), L=(-a * np.sin(np.radians(120)), 1 / 3, a * np.cos(np.radians(120))), D=(0, -1, 0)); N = {k: np.array(v, float) for k, v in N.items()}
SIZE = {2: (.305, 1.235), 4: (.21, 1.236), 5: (.297, 1.153)}
C = 'drums/drum/'; S = C + 'Sengso-War-Drum-2x2-3x3-5x5-4x4-Cube'; A = 'drums/atout/2x2-'
VIEWS = {
 'drum2-1': (2, S + '-1.jpg', 'FRD 201 150 FRL 198 334 FLD 135 57 RLD 320 63 FDL 121 416 RDL 309 425'),
 'drum2-2': (2, C + '20250317164717.jpg', 'FRD 265 215 FLD 163 48 RLD 380 62 FRL 255 412 FDL 155 415 RDL 345 415'),
 'drum2-3': (2, A + '76559.jpg', 'FRD 237 105 FLD 152 75 RLD 327 75 FRL 237 268 FDL 147 397 RDL 327 397'),
 'drum4-1': (4, S + '-44.jpg', 'FRD 341 149 FLD 130 130 RLD 279 51 FRL 407 272 FDL 298 438 FLR 63 246 FDR 162 428'),
 'drum4-2': (4, C + '20250504135943.jpg', 'FRD 343 183 FLD 105 78 RLD 347 12 FRL 380 375 FDL 233 463 RDL 430 362'),
 'drum4-3': (4, C + '20250504135936.jpg', 'FDR 172 332 FDL 368 308 FRL 430 122 FRD 328 45 FLD 125 60 FLR 28 168 DLR 80 403 RDL 443 338'),
 'drum4-4': (4, A + '76570.jpg', 'FRD 239 135 FLD 160 106 RLD 318 106 FRL 239 240 FDL 157 357 RDL 320 357'),
 'drum5-1': (5, S + '-55.jpg', 'FRD 305 148 FLD 112 90 RLD 318 33 FRL 357 296 FDL 245 448 RDL 435 367'),
 'drum5-2': (5, S + '-551.jpg', 'FRD 283 152 FLD 122 87 RLD 315 41 FRL 303 298 FDL 198 425 RDL 398 375'),
 'drum5-3': (5, C + '20250504135925.jpg', 'FRD 180 185 FLD 125 22 RLD 377 58 FRL 160 382 FDL 90 415 RDL 317 462'),
 'drum5-4': (5, C + '20250504135929.jpg', 'FRD 315 208 FLD 92 75 RLD 348 12 FRL 325 400 FDL 197 462 RDL 415 393'),
 'drum5-5': (5, A + '76580.jpg', 'FRD 239 137 FLD 160 108 RLD 318 108 FRL 239 240 FDL 157 357 RDL 321 357'),
}
def corner(name, size):
    b, t = size; n = np.array([N[name[0]], N[name[1]], -N[name[2]]]); p = n.sum(0) * .6
    for _ in range(12):
        u = p - n; f = (n * u).sum(1) + b / 2 * (u * u).sum(1); g = n + b * u; f[2] = n[2] @ p - t; g[2] = n[2]; p = p - np.linalg.solve(g, f)
    return p
def shoot(c, P): q = P @ Rn.from_rotvec(c[:3]).as_matrix().T + [c[3], c[4], -c[5]]; f = np.exp(c[6]) / -q[:, 2]; return np.stack([q[:, 0] * f, -q[:, 1] * f], 1)
if __name__ == '__main__':
    H = 'tools/gridmods/'; photos, use = json.load(open(H + 'photos.json')), json.load(open(H + 'layover.json'))
    for k, (n, file, text) in VIEWS.items():
        w = text.split(); P = np.array([corner(w[i], SIZE[n]) for i in range(0, len(w), 3)]); Q = np.array([[float(w[i + 1]), float(w[i + 2])] for i in range(0, len(w), 3)]) / 240 - 1; best = None
        for az in range(0, 360, 60):
            for el in (-30, 30):
                r = least_squares(lambda c: np.r_[(shoot(c, P) - Q).ravel(), .02 * (c[6] - 1.7)], [*(Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec(), 0, 0, 7, 1.6], loss='soft_l1', f_scale=.03, max_nfev=200)
                if best is None or r.cost < best.cost: best = r
        print(k, 'px of 480:', np.round(np.hypot(*(shoot(best.x, P) - Q).T) * 240, 1).tolist())
        photos[k] = [file, None]; use[k] = {'puzzle': f'sengso-war-drum-{n}', 'cam': [round(float(x), 5) for x in best.x], 'free': True}
    open(H + 'photos.json', 'w', newline='\n').write(json.dumps(photos, indent=0, ensure_ascii=True))
    dump = lambda f, d: open(H + f, 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in d.items()) + '\n}\n')
    dump('layover.json', use)
