"""
Turns the photos into masks for the layover (layover.py) and the fit (fit.gen.ts).

For each photo it writes fit-out/timur-gear-skewb/<name>.rgb.png (the crop), <name>.sil.pgm (255 inside the
cube's outline) and <name>.stk.pgm (255 on stickers: bright or coloured pixels inside the outline, for
bodies that are black; saturated pixels for the white-bodied photo). Sizes are the crop's.

  python tools/timur-gear-skewb/prep.py
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = 'dev-assets/timur-gear-skewb/photos/'
OUT = 'fit-out/timur-gear-skewb/'
os.makedirs(OUT, exist_ok=True)

# name, file, crop box (x0, y0, x1, y1) or None, body ('black' or 'white')
PHOTOS = [
    ('tp01', 'tp01.jpg', None, 'black'),   # museum, solved, a plain corner at the front
    ('tp02', 'tp02.jpg', None, 'black'),   # museum, solved, a geared corner at the front
    ('shop1', 'shop1.jpg', (430, 38, 790, 425), 'black'),  # Calvin's, solved, a plain corner at the front
    ('tp07', 'tp07.jpg', None, 'white'),   # museum, white body, solved
]


def write_pgm(path, a):
    h, w = a.shape
    with open(path, 'wb') as f:
        f.write(f'P5\n{w} {h}\n255\n'.encode())
        f.write(a.astype(np.uint8).tobytes())


for name, file, box, body in PHOTOS:
    im = Image.open(ROOT + file).convert('RGB')
    if box:
        im = im.crop(box)
    rgb = np.asarray(im).astype(float)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(2), rgb.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    # background: near-white and unsaturated, connected to the border
    bg0 = (mn > 205) & (sat < 0.12)
    lab, n = ndi.label(bg0)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    sil = ~bg
    if name == 'shop1':
        # grey backdrop: the cube is what is dark or saturated
        sil = (mx < 110) | (sat > 0.35)
        sil = ndi.binary_closing(sil, iterations=3)
        lab, n = ndi.label(sil)
        sizes = ndi.sum(sil, lab, range(1, n + 1))
        sil = lab == (1 + int(np.argmax(sizes)))
        # the cube's outline is convex: this also takes in the white sticker that meets the backdrop
        import cv2
        pts = np.argwhere(sil)[:, ::-1].astype(np.int32)
        hull = cv2.convexHull(pts)
        canvas = np.zeros(sil.shape, np.uint8)
        cv2.fillConvexPoly(canvas, hull, 1)
        sil = canvas > 0
    sil = ndi.binary_opening(sil, iterations=1)
    sil = ndi.binary_fill_holes(sil)
    if body == 'black':
        stk = sil & (mx > 105)
    else:
        stk = sil & (sat > 0.35) & (mx > 90)
    stk = ndi.binary_opening(stk, iterations=1)
    write_pgm(OUT + f'{name}.sil.pgm', sil * 255)
    write_pgm(OUT + f'{name}.stk.pgm', stk * 255)
    im.save(OUT + f'{name}.rgb.png')
    print(name, im.size, 'silhouette', int(sil.sum()), 'stickers', int(stk.sum()))
