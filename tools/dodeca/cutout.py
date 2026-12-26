"""Puts a photo's puzzle on plain white, for finding the camera only (the layover uses the photo itself).
  python tools/dodeca/cutout.py <photo> ...   -> photos/cut/<name>.png beside photos/cubein"""
import sys, os, numpy as np, cv2
for p in sys.argv[1:]:
    im = cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR); H, W = im.shape[:2]; k = 400 / max(H, W); s = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); h, w = s.shape[:2]
    m = np.full((h, w), cv2.GC_PR_BGD, np.uint8); yy, xx = np.mgrid[:h, :w]; r = np.hypot(xx / w - .5, yy / h - .5); m[r < .42] = cv2.GC_PR_FGD; m[r < .3] = cv2.GC_FGD; m[:3] = m[-3:] = 0; m[:, :3] = m[:, -3:] = 0; m[int(.885 * h):, int(.74 * w):] = 0   # the shop's name
    cv2.grabCut(s, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); f = np.isin(m, (1, 3)).astype(np.uint8); f = cv2.morphologyEx(f, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, l, st, _ = cv2.connectedComponentsWithStats(f); f = (l == 1 + st[1:, 4].argmax()).astype(np.uint8)
    c = max(cv2.findContours(f, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); f = cv2.fillConvexPoly(np.zeros_like(f), cv2.convexHull(c), 1); a = cv2.resize(f.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; a = np.clip((a - .5) * 6 + .5, 0, 1)
    o = os.path.join(os.path.dirname(os.path.dirname(p)), 'cut', os.path.splitext(os.path.basename(p))[0] + '.png'); os.makedirs(os.path.dirname(o), exist_ok=True); cv2.imencode('.png', (im * a + 255 * (1 - a)).astype(np.uint8))[1].tofile(o)
