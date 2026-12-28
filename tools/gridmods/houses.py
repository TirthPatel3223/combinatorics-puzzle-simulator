"""First cameras for the photos of src/gridmods/houses.ts.  python tools/gridmods/houses.py [key ...]
Every photo: file, puzzle, the direction it is seen from, what is up, degrees it is rolled to the left, the box of the puzzle
in it (None: found by itself on a plain ground). Writes photos.json and layover.json; layover.py then fits the cameras."""
import json, os, sys
import cv2, numpy as np
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
D = 'househex/photos/'; T = np.array([1, 1, 1.]) / 3 ** .5; Y = (0, 1, 0)
def look(az, el): a, e = np.radians([az, el]); return np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
def ring(front, turn, high, up=T):
    f = np.array(front, float); f /= np.linalg.norm(f); r = np.cross(up, f); c = np.radians([turn, high]); return (f * np.cos(c[0]) + r * np.sin(c[0])) * np.cos(c[1]) + np.array(up) * np.sin(c[1])
P = [(1, -1, 0), (1, 0, -1), (0, 1, -1), (-1, 1, 0), (-1, 0, 1), (0, -1, 1)]; H, F, M, S = 'fangcun-house-cube-', 'fanxin-hexagonal-prism', 'calvins-inverted-house-cube', 'diansheng-3x3-hexagonal-dipyramid'; Q = 'diansheng-3x3-4-corner-hexagonal-dipyramid'
# key: file, puzzle, seen from, up, roll, box, more for layover.json
L = {
 **{f'house-{n}-1': (f'{H}{n}-1.jpg', H + n, look(45, 25), Y, 0, b, {}) for n, b in (('i', (258, 92, 672, 550)), ('ii', (238, 90, 672, 556)), ('iii', (238, 70, 690, 556)))},
 **{f'house-{n}-2': (f'cz-{i}.jpg', H + n, look(60, 15), Y, 0, None, {}) for i, n in ((1, 'i'), (2, 'ii'), (3, 'iii'))},
 'inverted-1': (M + '-1.jpg', M, look(35, 22), Y, 0, (430, 165, 868, 582), {}),
 'inverted-2': ('m08217-01.jpg', M, look(-45, 25), Y, 0, None, {'light': True}), 'inverted-3': ('m08217-02.jpg', M, look(-135, 25), Y, 0, None, {'light': True}),
 'monster-1': ('calvins-monster-house-cube-1.jpg', 'calvins-monster-house-cube', look(38, 14), Y, 0, (455, 145, 835, 508), {"blank": [[[250, 325], [280, 255], [383, 255], [383, 367], [250, 367]]]}),
 'monster-2': ('calvins-monster-house-cube-1.jpg', 'calvins-monster-house-cube', look(-40, 20), Y, 0, (80, 130, 420, 440), {"blank": [[[126, 262], [130, 238], [150, 220], [182, 213], [205, 222], [215, 235], [220, 251], [340, 239], [340, 310], [0, 310], [0, 160], [20, 190], [50, 216]]]}),
 'fanxin-hex-1': (F + '-1.jpg', F, ring(P[1], -8, 3), T, 0, (490, 130, 862, 494), {}), 'fanxin-hex-2': ('fan-hras.jpg', F, ring(P[0], 10, 20), T, 0, (170, 0, 830, 740), {}),
 'six-1': (S + '-1.jpg', S, ring((-2, 1, 1), 5, 5), T, 45, (468, 188, 828, 552), {}), 'six-2': (S + '-2.jpg', S, ring((-2, 1, 1), 30, 8), T, 38, (45, 58, 393, 480), {}),
 'six-5': ('six-hras.jpg', S, T, (2, -1, -1), 0, None, {}), 'six-6': ('m01774-05.jpg', S, ring((2, -1, -1), 0, 5), T, 0, None, {}),
 'four-1': (Q + '-1.jpg', Q, (0, 1, 0), (-1, 0, 1), 0, (12, 30, 345, 390), {}), 'four-2': (Q + '-1.jpg', Q, (0, 0, -1), (1, 1, 0), 0, (372, 18, 700, 388), {'light': True}),
 'four-4': ('fc-hras.jpg', Q, T, (1, 0, 0), 0, None, {}),
}
if __name__ == '__main__':
    PH = json.load(open(HERE + '/photos.json')); F_ = HERE + '/layover.json'; U = json.load(open(F_))
    for k in sys.argv[1:] or L:
        f, puzzle, d, up, roll, box, more = L[k]; im = cv2.imread('dev-assets/' + D + f)
        if box is None:
            m = np.linalg.norm(im.astype(float) - np.median(im[:4].reshape(-1, 3), 0), axis=-1) > 24; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))); y, x = np.nonzero(m); box = (max(0, x.min() - 8), max(0, y.min() - 8), min(im.shape[1], x.max() + 9), min(im.shape[0], y.max() + 9))
        z = np.array(d, float); z /= np.linalg.norm(z); x = np.cross(up, z); x /= np.linalg.norm(x); R = Rn.from_euler('z', roll, degrees=True) * Rn.from_matrix(np.stack([x, np.cross(z, x), z])); r = json.load(open(f'fit-out/gridmods/mesh/{puzzle}.right.json'))['radius']
        PH[k] = [D + f, [int(v) for v in box]]; U[k] = {'puzzle': puzzle, 'cam': [round(float(v), 5) for v in (*R.as_rotvec(), 0, 0, 9, np.log(.95 * 9 / r))], 'starts': 16, **more}
    json.dump(PH, open(HERE + '/photos.json', 'w'), indent=0); open(F_, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
