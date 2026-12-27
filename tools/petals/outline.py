"""Finds the camera of a flat puzzle's photo from its outline alone: a union of equal circles (radius 1 in the plane).
Unknown are the camera (a homography) and the circles' middles. What lies inside is not used, so it stays a check.
usage: python -I outline.py <photos dir> <out dir> [name]"""
import cv2, json, sys, glob, os
import numpy as np
from scipy.optimize import least_squares

# Rough middles of the circles and a rough radius, in pixels of the photo; `fix` names two of them that set the frame.
JOBS = {
 'mini-geranium-0': dict(c=[(310,300),(635,300)], r=170),
 'pocket-geranium-0': dict(c=[(270,310),(520,315),(860,315)], r=190),
 'geranium-puzzle-0': dict(c=[(330,390),(510,310),(730,330),(730,520),(530,560)], r=200),
 'geranium-plus-0': dict(c=[(417,265),(495,230),(560,300),(495,370),(410,355)], r=105),
 'geranium-v-0': dict(c=[(355,250),(488,207),(568,303),(490,410),(358,378)], r=95),
 'geranium-w-0': dict(c=[(395,140),(530,140),(635,205),(690,310),(660,430),(570,510),(445,520),(325,455),(280,320),(300,200),(468,310)], r=95),
 'olympic-geranium-0': dict(c=[(190,190),(453,195),(710,200),(318,280),(590,290)], r=115),
 'butterfly-geranium-0': dict(c=[(225,180),(330,270),(430,380) if 0 else (357,380),(508,383),(550,265),(658,200)], r=98),
 'super-geranium-0': dict(c=[(340,170),(575,220),(620,425),(335,460),(195,315),(395,240),(495,300),(465,400),(340,385),(300,300)] if 0 else [(343,155),(570,220),(585,430),(335,465),(190,315),(390,245),(480,265),(500,350),(335,355),(340,300)], r=105),
 'super-geranium-plus-0': dict(c=[(330,180),(565,225),(565,435),(315,475),(170,315),(400,240),(480,300),(460,390),(330,380),(320,300)], r=108),
}

# Photos with a white background: how strong a colour, how dark a pixel belongs to the puzzle.
MASK = {n: (48, 110) for n in ('super-geranium-0', 'super-geranium-plus-0', 'geranium-w-0', 'olympic-geranium-0', 'butterfly-geranium-0')}

def mask_of(img, sat=95, dark=95):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int)
    return ((hsv[...,2] < dark) | ((hsv[...,1] > sat) & (hsv[...,2] > 60))).astype(np.uint8)

def boundary(m, seed_c, r, close=5):
    """The edge of what is not puzzle, seen from outside; small gaps are closed first."""
    near = np.zeros_like(m)
    for x, y in seed_c: cv2.circle(near, (int(x), int(y)), int(r*1.3), 1, -1)
    m = cv2.copyMakeBorder(m & near, 40, 40, 40, 40, cv2.BORDER_CONSTANT)
    k = lambda s: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (s, s))
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, k(close)), cv2.MORPH_OPEN, k(5))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return max(cs, key=cv2.contourArea)[:,0,:].astype(float) - 40

def apply(H, p):
    q = np.c_[p, np.ones(len(p))] @ H.T
    return q[:, :2] / q[:, 2:]

def fit(pts, c0, r0):
    """x = (homography photo -> plane, 8), middles."""
    c0 = np.array(c0, float); mid = c0.mean(0)
    H0 = np.array([[1/r0,0,-mid[0]/r0],[0,1/r0,-mid[1]/r0],[0,0,1]])
    n = len(c0)
    unit = np.diag([1/r0,1/r0,1.]) @ np.array([[1,0,-mid[0]],[0,1,-mid[1]],[0,0,1.]])
    q = apply(unit, pts); m0 = apply(unit, c0)
    # gauge: H = I + (a, b; c, e; g, h), so that middles carry shift and turn
    def un(x):
        H = np.array([[1+x[0], x[1], 0],[x[1], 1+x[2], 0],[x[3], x[4], 1]])
        return H, x[5:].reshape(-1,2)
    def dist(x):
        H, m = un(x); p = apply(H, q)
        d = np.linalg.norm(p[:,None]-m[None], axis=2) - 1
        return d.min(1)
    x = np.r_[np.zeros(5), m0.ravel()]
    for s in (0.1, 0.03, 0.01, 0.005):
        x = least_squares(dist, x, loss='cauchy', f_scale=s).x
    H, m = un(x)
    return H @ unit, m, dist(x)

if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for name, j in JOBS.items():
        if len(sys.argv) > 3 and sys.argv[3] not in name: continue
        img = cv2.imread(glob.glob(f'{src}/{name}.*')[0])
        pts = boundary(mask_of(img, *MASK.get(name, (95, 95))), j['c'], j['r'], 15 if name in MASK else 5)
        H, m, d = fit(pts, j['c'], j['r'])
        good = np.abs(d) < 0.02
        D = np.linalg.norm(m[:,None]-m[None], axis=2)
        print('##', name, 'points', len(pts), 'on the circles', round(good.mean(),3), 'rms', round(float(np.sqrt((d[good]**2).mean())),4))
        print(np.array2string(D, precision=3, suppress_small=True, max_line_width=200))
        json.dump(dict(H=H.tolist(), m=m.tolist()), open(f'{out}/{name}.json','w'))
        v = img.copy(); Hi = np.linalg.inv(H); t = np.linspace(0, 2*np.pi, 200)
        for c in m: cv2.polylines(v, [apply(Hi, c + np.c_[np.cos(t), np.sin(t)]).round().astype(int)], True, (255,0,255), 1, cv2.LINE_AA)
        cv2.imwrite(f'{out}/{name}-fit.png', v)
