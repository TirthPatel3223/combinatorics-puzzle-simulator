"""Stack fit sheets: python tools/icosa/sheet.py out.png key ... (each row: photo, outlines, model, stickers compared)."""
import sys, cv2, numpy as np
rows = []
for k in sys.argv[2:]:
    im = cv2.imread(f'fit-out/icosa/{k}.png'); h, w = im.shape[:2]; r = cv2.resize(im, (1800, int(1800 * h / w))); cv2.putText(r, k, (8, 22), 0, .7, (0, 0, 255), 2); rows.append(r)
cv2.imwrite(sys.argv[1], np.vstack(rows))
