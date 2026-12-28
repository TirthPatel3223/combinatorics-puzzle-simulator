"""Cameras of the Super Star's photos from corners marked by eye, and the colour of every star that shows on the shop's photo:
python tools/petals/starfit.py D   Adds the photos to tools/rounds/photos.json and prints the colours for superstar.colors.ts."""
import sys, json, os; sys.path[:0] = ['tools/rounds']; sys.stdout.reconfigure(encoding='utf-8')
import numpy as np, cv2, lay
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from layover import render
from pose import load, project
D = sys.argv[1]; F = (1 + 5 ** .5) / 2; u = lambda v: np.array(v, float) / np.linalg.norm(v)
T5 = [u(v) for s in (1, -1) for t in (1, -1) for v in ((0, s, t * F), (s, t * F, 0), (t * F, 0, s))]; T6 = [u((a, b, c)) for a in (1, -1) for b in (1, -1) for c in (1, -1)] + [u(v) for s in (1, -1) for t in (1, -1) for v in ((0, s * F, t / F), (s * F, t / F, 0), (t / F, 0, s * F))]
# The same order as in superstar.ts: from the top down, then round.
from functools import cmp_to_key
def order(a, b): return (1 if b[1] > a[1] else -1) if abs(a[1] - b[1]) > 1e-6 else np.sign(np.arctan2(a[0], a[2]) - np.arctan2(b[0], b[2]))
T5, T6 = (sorted(t, key=cmp_to_key(order)) for t in (T5, T6)); LOW = (5 ** .5 / 3) / np.sqrt((5 + 2 * 5 ** .5) / 15); TIPS = np.array([v * LOW for v in T5] + T6); KIND = np.array([5] * 12 + [6] * 20)
# photo, corner and size of the square the points were marked in (960 wide), number of points of the star (0: not counted), plastic
SHOTS = [('photos/super-star-0.jpg', (25, 12, 551), [(550, 385, 6), (200, 440, 6), (330, 190, 5), (650, 110, 6), (815, 385, 5), (750, 665, 6), (430, 665, 5), (380, 30, 0), (870, 235, 0), (925, 555, 0), (180, 785, 0), (510, 915, 0), (95, 215, 0), (40, 520, 0)], ('black', 95, 45)),
         ('more/ss-177.jpg', (152, 88, 608), [(520, 270, 6), (350, 560, 5), (670, 610, 6), (150, 320, 6), (800, 340, 5), (365, 105, 5), (680, 80, 0), (425, 840, 0), (115, 670, 0), (895, 260, 0), (905, 590, 0), (435, 10, 0), (130, 140, 0)], ('white', 60, 95))]
J = json.load(open('tools/rounds/photos.json')); J['verypuzzle-super-star'] = []; mesh = json.load(open('fit-out/assorted/mesh/verypuzzle-super-star.json'))['right']
for f, (x0, y0, size), pts, two in SHOTS:
    im = load(f'{D}/{f}'); h, w = im.shape[:2]; q = np.array(pts, float); real = cv2.imread(f'{D}/{f}').shape[1]; P = (q[:, :2] * size / 960 + [x0, y0]) * w / real; k = q[:, 2]; c = (P.max(0) + P.min(0)) / 2; r = np.ptp(P, 0).max() / 2
    foc = np.log(r / w * np.sqrt(35)); base = np.r_[(c[0] - w / 2) / w / np.exp(foc), -(c[1] - h / 2) / w / np.exp(foc), np.log(6.), foc]; best = (1e9,)
    def match(cam):
        xy = project(cam, TIPS, w, h); front = Rot.from_rotvec(cam[:3]).apply(TIPS)[:, 2] > -.05; d = np.linalg.norm(P[:, None] - xy[None], axis=2) + 1e4 * ~front + 1e4 * ((k[:, None] > 0) & (k[:, None] != KIND)); i = d.argmin(1); return i, d[np.arange(len(P)), i]
    for R in Rot.random(3000, random_state=1):
        cam = np.r_[R.as_rotvec(), base]; i, d = match(cam)
        if np.median(d) > .22 * r: continue
        for _ in range(4):
            i, d = match(cam); cam = least_squares(lambda v: np.r_[(project(v, TIPS[i], w, h) - P).ravel(), 3 * (v[5] - np.log(6.))], cam, loss='soft_l1', f_scale=.03 * r, max_nfev=15).x
        i, d = match(cam); best = min(best, (float(np.sqrt((d ** 2).mean())), len(set(i)), tuple(cam)))
    print(f, 'rms px', round(best[0], 2), 'of radius', round(r), 'different corners', best[1], 'of', len(P)); cam = np.array(best[2])
    J['verypuzzle-super-star'].append(dict(photo=f, cam=[round(float(x), 4) for x in cam], two=two, look=['#202020' if two[0] == 'black' else '#f4f4f4', '#d06020'], skip=[], turns=[[0, 0, 0]], **{'as': {}}))
    tag, who = render(mesh, cam, (w, h), 1, lambda q: q); got = {}
    for s in range(32):
        m = cv2.erode(((tag == s) & (who >= 0)).astype(np.uint8), np.ones((5, 5))) > 0
        if m.sum() > 25: got[s] = ('#%02x%02x%02x' % tuple(int(x) for x in np.median(im[m], axis=0)[::-1]), int(m.sum()))
    print(got)
json.dump(J, open('tools/rounds/photos.json', 'w'), indent=1)
