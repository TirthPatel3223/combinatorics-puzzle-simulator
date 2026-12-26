"""python tools/dodeca/tile.py out.png name ...   puts the overlays (photo with the model's sticker lines) side by side"""
import sys, cv2, numpy as np
a = []
for n in sys.argv[2:]:
    im = cv2.imread(f'fit-out/dodeca/{n}.png'); im = im[:, 640:1280].copy(); cv2.putText(im, n, (5, 16), 0, .5, (0, 0, 255), 1); a.append(im)
while len(a) % 3: a.append(np.full_like(a[0], 255))
cv2.imwrite(f'fit-out/dodeca/{sys.argv[1]}', np.vstack([np.hstack(a[i:i + 3]) for i in range(0, len(a), 3)]))
