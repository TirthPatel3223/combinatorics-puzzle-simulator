"""
Rectifies every visible face of the solved photos onto the canonical face (u, v in [-1.25, 1.25], plain
corners at (1, 1)) through the fitted cameras (fit.gen.ts), at one or more heights above the cube face, and
averages their sticker masks. Writes fit-out/timur-gear-skewb/face_h<height>.png (the consensus, symmetrised
over the face's four symmetries) for viewing, and face_h<height>.npy.

  python tools/timur-gear-skewb/rectify.py 1.0 1.15
"""
import json, math, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

O = 'fit-out/timur-gear-skewb/'
N = 500
EXT = 1.25
cams = json.load(open(O + 'cameras.json'))
args = sys.argv[1:]
USE = [a[4:].split(',') for a in args if a.startswith('use=')]
USE = USE[0] if USE else None
heights = [float(a) for a in args if not a.startswith('use=')] or [1.0]


def camera(p, up):
    az, el, roll, D, f, cx, cy = p
    d = np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)])
    z = -d
    x = np.cross(z, [0, up, 0]); x /= np.linalg.norm(x)
    y = np.cross(z, x)
    c, s = math.cos(roll), math.sin(roll)
    x, y = c * x + s * y, -s * x + c * y
    R = np.array([x, y, z])
    return R, np.array([0, 0, D]), f, cx, cy, d * D


units = [np.array(v, float) for v in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]]


def frame(n):
    for e1 in units:
        for e2 in units:
            if abs(e1 @ n) > 0 or abs(e2 @ n) > 0 or abs(e1 @ e2) > 0:
                continue
            if np.cross(e1, e2) @ n < 0.5:
                continue
            c = n + e1 + e2
            if c[0] * c[1] * c[2] > 0:
                return e1, e2
    raise SystemExit('no frame')


us = np.linspace(-EXT, EXT, N)
U, V = np.meshgrid(us, us)  # V down the rows: row index = v
photos = {}
for name in cams:
    photos[name] = {
        'stk': np.asarray(Image.open(O + f'{name}.stk.pgm')) > 127,
        'sil': np.asarray(Image.open(O + f'{name}.sil.pgm')) > 127,
    }

for h in heights:
    acc = np.zeros((N, N)); wsum = np.zeros((N, N))
    for name, c in cams.items():
        if USE and name not in USE:
            continue
        R, t, f, cx, cy, camPos = camera(c['params'], c['up'])
        stk = photos[name]['stk'].astype(float)
        sil = photos[name]['sil']
        H, W = stk.shape
        for n in units:
            e1, e2 = frame(n)
            toCam = camPos - n * h
            view = toCam / np.linalg.norm(toCam)
            facing = float(view @ n)
            if facing < 0.4:
                continue
            P = n[None, None, :] * h + U[..., None] * e1 + V[..., None] * e2
            Pc = P @ R.T + t
            px = f * Pc[..., 0] / Pc[..., 2] + cx
            py = f * Pc[..., 1] / Pc[..., 2] + cy
            ok = (px >= 0) & (px < W - 1) & (py >= 0) & (py < H - 1)
            val = ndi.map_coordinates(stk, [py, px], order=1, mode='nearest')
            s = ndi.map_coordinates(sil.astype(float), [py, px], order=1, mode='nearest') > 0.5
            ok &= s
            w = ok * facing
            acc += w * val
            wsum += w
    m = np.where(wsum > 0, acc / np.maximum(wsum, 1e-9), 0)
    # the four symmetries: 180 degree turn, and the two diagonal mirrors (u<->v and u<->-v)
    sym = (m + m[::-1, ::-1] + m.T + m.T[::-1, ::-1]) / 4
    np.save(O + f'face_h{h}.npy', sym)
    img = (np.clip(sym, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(img).save(O + f'face_h{h}.png')
    print('h', h, 'coverage', float((wsum > 0).mean()))
