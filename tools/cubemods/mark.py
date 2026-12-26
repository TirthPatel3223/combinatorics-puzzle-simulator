"""Cameras of puzzles that are no cubes, from points marked by hand: python tools/cubemods/mark.py [id...]
Adds them to fit-out/cubemods/marked.json for place.py. A mark is a point of the model and its pixel in the whole photo."""
import sys, json, os, itertools; sys.path.insert(0, 'tools/cubemods')
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
from pose import load, project
A = np.radians
h = 2 ** -.5
rim = lambda a, y=0.: [np.sin(A(a)), y, np.cos(A(a))]
low = lambda a, y=h: [.5 * np.sin(A(a)), y, .5 * np.cos(A(a))]
C = 'dev-assets/cubes26/shops/cb/'; T = 'dev-assets/cubes26/photos/'
cake = [low(0), low(120), low(240), rim(60, h), rim(300, h), rim(180, h), rim(-30), rim(30), rim(90), rim(0, -h)]
O = 3 ** .5
V = dict(L=[-O, 0, 0], T=[0, O, 0], R=[O, 0, 0], D=[0, -O, 0], F=[0, 0, O], B=[0, 0, -O])
mid = lambda a, b: ((np.array(V[a]) + V[b]) / 2).tolist()
MARKS = {
    ('limcube-cakez', C + 'lc-cakez-0.img'): ('.57,.27,.96,.68', cake, [[131, 101], [217, 69], [113, 47], [245, 128], [25, 75], [192, 20], [40, 194], [168, 228], [275, 182], [100, 292]]),
    ('limcube-cakez', T + 'limcube-cakez-2x2x2-skewb-mech-0.img'): ('.51,.18,.86,.68', cake, [[133, 82], [214, 57], [110, 42], [252, 100], [25, 64], [186, 24], [50, 173], [175, 198], [270, 170], [103, 271]]),
    # the corner F looks at the camera; L is the left one of the white face, T the far one of the orange face
    ('mf8-skewby-2x2-octahedron', T + 'mf8-skewby-2x2-octahedron-0.img'): ('.47,.25,.99,.98', [V['T'], V['L'], V['F'], V['R'], V['D'], mid('T', 'L'), mid('L', 'F'), mid('T', 'F'), mid('F', 'D'), mid('L', 'D'), mid('F', 'R'), mid('D', 'R')], [[322, 19], [13, 53], [385, 103], [438, 350], [113, 418], [176, 35], [188, 73], [346, 53], [243, 267], [63, 225], [410, 243], [280, 388]]),
}
H6 = (2 / 3) ** .5
hexa = lambda s: [[2 / 3 ** .5 * np.sin(A(s + a)), y, 2 / 3 ** .5 * np.cos(A(s + a))] for y, r in ((H6, range(0, 360, 60)), (-H6, (0, 60, 120, 300))) for a in r]
Q = C + 'limcube-mixup-skewb-prism-twisty-puzzle-%d.img'
# corners of the top from the front left one on, anticlockwise from above; below: front left, front right, right, left. In 600ths of the picture.
for n, s, Y in (
    (0, -60, [[187, 262], [454, 238], [527, 157], [402, 60], [187, 62], [69, 165], [203, 538], [432, 530], [516, 416], [89, 432]]),
    (1, -60, [[235, 290], [458, 265], [503, 157], [365, 80], [153, 98], [88, 208], [233, 540], [444, 520], [492, 418], [100, 455]]),
    (4, 0, [[233, 288], [450, 260], [512, 140], [360, 60], [150, 85], [78, 193], [238, 540], [452, 505], [497, 375], [97, 448]]),
    (6, -60, [[190, 273], [445, 275], [523, 165], [410, 73], [197, 73], [80, 183], [197, 530], [420, 525], [512, 410], [97, 417]]),
    (7, 0, [[165, 265], [413, 270], [535, 150], [438, 70], [165, 92], [68, 145], [170, 545], [405, 548], [525, 455], [80, 440]]),
    (8, 0, [[187, 260], [432, 265], [533, 160], [405, 65], [200, 68], [75, 152], [193, 535], [432, 535], [520, 437], [85, 425]])):
    MARKS['limcube-mixup-skewb-prism', Q % n] = ('0,0,1,1', hexa(s), (np.array(Y) * 4 / 3).tolist())
def camera(P, Y, w, h):
    best = None; P, Y = np.array(P, float), np.array(Y, float)
    for q in itertools.product(np.radians(range(0, 360, 30)), np.radians((10, 25, 45)), (0,)):
        r0 = (R.from_euler('x', q[1]) * R.from_euler('y', q[0])).as_rotvec(); s = np.ptp(Y, 0).max() / np.ptp(P, 0).max(); c0 = np.r_[r0, 0, 0, np.log(9.), np.log(9 * s / w)]; c = Y.mean(0); c0[3:5] = [(c[0] - w / 2) / s / 9, -(c[1] - h / 2) / s / 9]
        r = least_squares(lambda c: np.r_[(project(c, P, w, h) - Y).ravel(), 1.5 * (c[5] - np.log(9.))], c0, loss='soft_l1', f_scale=4, max_nfev=60)
        if best is None or r.cost < best.cost: best = r
    e = project(best.x, P, w, h) - Y; return best.x, e
def main(ids):
    f = 'fit-out/cubemods/marked.json'; J = json.load(open(f)) if os.path.exists(f) else {}; C = json.load(open('fit-out/cubemods/cams.json'))
    for (name, path), (crop, P, Y) in MARKS.items():
        if ids and name not in ids: continue
        im = load(path, [float(x) for x in crop.split(',')]); H, W = im.shape[:2]; cam, e = camera(P, Y, W, H); print(name, path.split('/')[-1], im.shape[:2], 'off by', np.linalg.norm(e, axis=1).round(1).tolist(), np.round(cam, 3).tolist())
        J.setdefault(name, {})[path] = dict(cam=cam.tolist(), M=np.eye(3).tolist()); C[path] = dict(arg=path + '@' + crop, cam=cam.tolist(), rms=99)
    json.dump(J, open(f, 'w')); json.dump(C, open('fit-out/cubemods/cams.json', 'w'))
if __name__ == '__main__': main(sys.argv[1:])
