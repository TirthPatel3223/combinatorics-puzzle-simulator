"""
Sheets for the layover: for each photo, `photo | model stickers | overlap | photo + model outlines`.
Overlap: white where photo and model both have a sticker, red photo only, green model only.

  npx vitest run -c tools/timur-gear-skewb/vitest.config.ts layover
  python tools/timur-gear-skewb/layover.py
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

O = 'fit-out/timur-gear-skewb/'
names = sys.argv[1:] or ['tp01', 'tp02', 'shop1']


def pgm(path):
    return np.asarray(Image.open(path)) > 127


sheets = []
for n in names:
    photo = Image.open(O + f'{n}.rgb.png').convert('RGB')
    P = pgm(O + f'{n}.stk.pgm')
    M = pgm(O + f'{n}.model.stk.pgm')
    ov = np.zeros(P.shape + (3,), np.uint8)
    ov[P & M] = (255, 255, 255)
    ov[P & ~M] = (230, 40, 40)
    ov[M & ~P] = (40, 200, 70)
    model = np.where(M[..., None], 255, 0).astype(np.uint8).repeat(3, 2)
    blend = np.asarray(photo).copy()
    edge = M ^ ndi.binary_erosion(M)
    blend[edge] = (0, 255, 255)
    edgeP = P ^ ndi.binary_erosion(P)
    blend[edgeP & ~edge] = (255, 0, 255)
    row = np.concatenate([np.asarray(photo), model, ov, blend], 1)
    sheets.append(row)
    d = 2 * (P & M).sum() / (P.sum() + M.sum())
    print(n, 'Dice', round(float(d), 3))
w = max(s.shape[1] for s in sheets)
sheet = np.concatenate([np.pad(s, ((0, 0), (0, w - s.shape[1]), (0, 0))) for s in sheets], 0)
Image.fromarray(sheet).save(O + 'layover_sheet.png')
