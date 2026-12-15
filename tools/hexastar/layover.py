"""Layover of the model's side-face stickers on the rectified photo faces; prints Dice."""
import json, sys
import numpy as np, cv2
A = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/hexastar-prism'
H = float(sys.argv[1]) if len(sys.argv) > 1 else float(np.sqrt(3))
W, HH = 628, 912
polys = json.load(open(A + '/work/model_s270.json'))
mask = np.zeros((HH, W), np.uint8)
for p in polys:
    pts = np.array([[(x + .5) * W, (H / 2 - z) / H * HH] for x, z in p["poly"]], np.float32)
    cv2.fillPoly(mask, [np.round(pts * 16).astype(np.int32)], 1, shift=4)
results = []
for name in ('green', 'red', 'purple'):
    img = cv2.imread(f'{A}/work/rect_{name}.png')
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    photo = (hsv[..., 2] >= 80).astype(np.uint8)
    # photo sticker mask: bright coloured pixels, with the outer frame removed
    photo[:16] = 0; photo[-16:] = 0; photo[:, :16] = 0; photo[:, -16:] = 0
    best = (0, 0, 0, 0)
    for s in np.linspace(.96, 1.04, 9):
        for dx in range(-12, 13, 4):
            for dy in range(-12, 13, 4):
                M = np.float32([[s, 0, dx + (1 - s) * W / 2], [0, s, dy + (1 - s) * HH / 2]])
                m = cv2.warpAffine(mask, M, (W, HH), flags=cv2.INTER_NEAREST)
                inter = (m & photo).sum()
                dice = 2 * inter / (m.sum() + photo.sum())
                if dice > best[0]: best = (dice, s, dx, dy)
    d0 = 2 * (mask & photo).sum() / (mask.sum() + photo.sum())
    results.append((name, round(float(d0), 3), round(float(best[0]), 3)))
    dice, s, dx, dy = best
    M = np.float32([[s, 0, dx + (1 - s) * W / 2], [0, s, dy + (1 - s) * HH / 2]])
    m = cv2.warpAffine(mask, M, (W, HH), flags=cv2.INTER_NEAREST)
    blend = img.copy()
    blend[m > 0] = (0.5 * blend[m > 0] + 0.5 * np.array([255, 0, 255])).astype(np.uint8)
    cnts, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    out = img.copy(); cv2.drawContours(out, cnts, -1, (0, 0, 255), 2)
    cv2.imwrite(f'{A}/work/layover_{name}.png', np.hstack([cv2.resize(x, None, fx=.5, fy=.5) for x in (img, blend, out)]))
print(results)
