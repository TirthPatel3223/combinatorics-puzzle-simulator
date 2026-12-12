"""Crop and tile a layover sheet for viewing: python -I tools/discrete-pyraminx/sheet.py NAME"""
import sys, cv2, numpy as np
name = sys.argv[1]
out = 'fit-out/discrete-pyraminx'
s = cv2.imread(f'{out}/layover_{name}.png')
p = [s[:, i * 600:(i + 1) * 600] for i in range(5)]
crop = lambda q: q[20:560, 60:540]
top = np.hstack([crop(p[0]), crop(p[1]), crop(p[4])])
bot = np.hstack([crop(p[2]), crop(p[3])])
cv2.imwrite(f'{out}/sheet_{name}_a.png', cv2.resize(top, None, fx=0.9, fy=0.9))
cv2.imwrite(f'{out}/sheet_{name}_b.png', cv2.resize(bot, None, fx=1.2, fy=1.2))
