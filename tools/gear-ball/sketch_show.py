"""Contact sheet of the sketch fit: outlines over the photos (top) and the colour regions used (bottom)."""
import cv2
import numpy as np
from sketch_fit import OUT, load

phs = load()
top, bot = [], []
for n, ph in phs.items():
    v = np.zeros(ph.im.shape, np.uint8)
    for (f, m), c in zip(ph.regions.items(), [(0, 200, 0), (0, 220, 220), (0, 0, 220)]):
        v[m] = c
    x0, y0, x1, y1 = ph.d.get('roi', (0, 0, v.shape[1], v.shape[0]))
    top.append(cv2.resize(cv2.imread(f'{OUT}/sk_{n}.png'), (900, 900)))
    bot.append(cv2.resize(v[y0:y1, x0:x1], (900, 900)))
cv2.imwrite(f'{OUT}/sk_sheet.png', np.vstack([np.hstack(top), np.hstack(bot)]))
a = cv2.imread(f'{OUT}/sk_blog_1.png')[150:760, 180:760]
b = cv2.imread(f'{OUT}/sk_pm_main.png')[60:900, 250:1050]
cv2.imwrite(f'{OUT}/sk_zoom.png', np.hstack([cv2.resize(a, (1300, 1367), interpolation=2), cv2.resize(b, (1300, 1367), interpolation=2)]))
