"""The final meshes (render.gen.ts) laid over the photos. Dice of the sticker area, face by face, with the colour of the
sticker told from the black plastic; one camera per photo, no gear moved on its own. Sheets: fit-out/timur/lay/*.png"""
import json, sys, glob, os, numpy as np, cv2
from pose import OUT, PH
from joint import Photo, SC
SC.setdefault('SampleMove', .6)
def load(n, what='kind', ch=1):
    m = json.load(open(f'{OUT}/lay/{n}.json')); a = np.fromfile(f'{OUT}/lay/{n}.{what}', np.uint8); return a.reshape(m['H'], m['W'], ch) if ch > 1 else a.reshape(m['H'], m['W'])
FACES = ['xyz', 'xyZ', 'XyZ', 'Xyz', 'xYz', 'xYZ', 'XYZ', 'XYz']     # in the order of FACE_SLOTS
face = lambda f: FACES.index(''.join(sorted(f, key=str.lower))) + 1
def stick(kind, size, f=None): return cv2.resize((((kind > 0) & (kind < 9)) if f is None else kind == face(f)).astype(np.float32), size, interpolation=cv2.INTER_AREA) > .5
dice = lambda a, b: 2 * (a & b).sum() / (a.sum() + b.sum())
if __name__ == '__main__':
    P = json.load(open(f'{OUT}/lay_poses.json'))
    for n, v in {}.items() if 'turned' in sys.argv else P.items():
        if n == 'SampleMove': continue
        q = Photo(n, v['faces'], v['p'], v['c']); h, w = q.im.shape[:2]; row = {}
        for var in ('', '-thin', '-askew'):
            K = load(n + var); A = B = I = 0; o = []
            for f, (_, reg, m) in zip(v['faces'], q.T):
                s = stick(K, (w, h), f)
                a, b = s & reg, (m > .5) & reg; o.append(round(float(dice(a, b)), 3)); A += a.sum(); B += b.sum(); I += (a & b).sum()
            row[var or 'model'] = (round(float(2 * I / (A + B)), 3), o)
        print(n, row)
        r = cv2.resize(load(n, 'rgb', 3)[..., ::-1], (w, h), interpolation=cv2.INTER_AREA); e = q.im.copy()
        cv2.drawContours(e, cv2.findContours(stick(load(n), (w, h)).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, (255, 0, 255), 1)
        cv2.imwrite(f'{OUT}/lay/{n}.png', np.hstack([q.im, r, e]))
    # the turned photo: saturated or white pixels are sticker
    im = cv2.imread(f'{PH}/SampleMove.jpg'); lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(int); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int)
    sil = np.zeros(im.shape[:2], np.uint8)
    for f in sorted(glob.glob(f'{OUT}/lay/SampleMove*.kind')):
        n = os.path.basename(f)[:-5]; k = load(n); inside = cv2.erode((k < 9).astype(np.uint8), np.ones((9, 9))) > 0
        ph = ((hsv[..., 2] > 130) & ((hsv[..., 1] > 90) | (hsv[..., 2] > 200))) & inside; s = (k > 0) & inside
        rgb = load(n, 'rgb', 3)[..., ::-1].astype(np.uint8); hr = cv2.cvtColor(rgb, cv2.COLOR_BGR2HSV).astype(int); both = ph & s
        dh = np.abs(hsv[..., 0] - hr[..., 0]); dh = np.minimum(dh, 180 - dh); same = both & ((dh < 14) | ((hsv[..., 1] < 60) & (hr[..., 1] < 60)))
        print(n, 'dice', round(float(dice(s, ph)), 3), 'dice with the colours right', round(float(2 * same.sum() / (s.sum() + ph.sum())), 3))
        e = im.copy(); cv2.drawContours(e, cv2.findContours((k > 0).astype(np.uint8) * (k < 9), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, (255, 0, 255), 1); cv2.imwrite(f'{OUT}/lay/{n}.png', np.hstack([im, rgb, e]))
