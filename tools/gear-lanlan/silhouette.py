"""Convex outline of the puzzle on every photo: the dark plastic reaches the rim nearly everywhere. -> fit-out/gear-lanlan/sil.json + check sheet"""
import json, os, sys
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from photos import *  # noqa
from PIL import Image

GROW = dict(pris_c=.35, pris_1=.45, rhom_2=.6, tetd_0=.35, tetd_1=.5, tetd_2=.4, tetd_3=.6, tetd_c=.62, octa_c=.1, rhom_c=.12, hexa_0=.5, hexa_1=.5, hexa_2=.5, dipy_2=.5, dipy_3=.4, dipy_1=.5, dipy_0=.35)
LUM = dict(tetr_0=.33, tetr_2=.33, tetr_3=.33, octa_c=.45, rhom_c=.42, tetd_c=.45, dipy_0=.6, dipy_1=.6)
CUT = dict(tetr_0=712, tetr_2=712)   # the shop's mark starts below this row
# picked by hand (the white top runs into the white backdrop)
PRISM = [(1040, 150), (1180, 122), (1380, 113), (1550, 140), (1572, 250), (1568, 520), (1548, 750), (1480, 768), (1290, 818), (1070, 750), (1020, 735), (1027, 260)]
if __name__ == '__main__':
    out, tiles = {}, []
    for n, (_, f, lm) in PHOTOS.items():
        im = np.asarray(Image.open(os.path.join(DIR, f)).convert('RGB')); P = np.array(list(lm.values()), float); lo, hi = P.min(0), P.max(0); m = (hi - lo).max() * (.55 if len(lm) < 7 else .25)
        m = (hi - lo).max() * GROW.get(n, .3 if len(lm) < 7 else .15)
        x0, y0 = np.maximum(lo - m, 0).astype(int); x1, y1 = np.minimum(hi + m, [im.shape[1], im.shape[0]]).astype(int); c = cv2.GaussianBlur(im[y0:y1, x0:x1], (0, 0), 1).astype(np.float32)
        # the backdrop: a smooth surface through the pixels near the rim of the picture part, fitted robustly
        H, W = c.shape[:2]; Y, X = np.mgrid[0:H, 0:W]; X = X / W - .5; Y = Y / H - .5; B = np.stack([X * 0 + 1, X, Y, X * X, X * Y, Y * Y], -1)
        w = np.maximum(abs(X), abs(Y)) > .44; w &= c.max(2) > 95; bg = np.zeros_like(c)
        for ch in range(3):
            sel = w.copy()
            for _ in range(5):
                q = np.linalg.lstsq(B[sel], c[sel][:, ch], rcond=None)[0]; r = c[:, :, ch] - B @ q; sd = max(1.5 * np.median(abs(r[sel])), 4); sel = w & (abs(r) < 2.5 * sd)
            bg[:, :, ch] = B @ q
        ratio = c / np.maximum(bg, 30); lum = ratio.max(2); chroma = ratio.max(2) - ratio.min(2)
        mask = ((lum < LUM.get(n, .55)) | (chroma > .22)).astype(np.uint8)
        if n in CUT: mask[max(CUT[n] - y0, 0):] = 0
        k = max(int(max(hi - lo) * .02), 3) | 1; mask = cv2.morphologyEx(cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3))), cv2.MORPH_CLOSE, np.ones((k, k)))
        q, lab, st, _ = cv2.connectedComponentsWithStats(mask); b = 1 + np.argmax(st[1:, 4]); cs, _ = cv2.findContours((lab == b).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = c.astype(np.uint8)
        h = cv2.convexHull(max(cs, key=len))[:, 0]; h = h if n != 'pris_c' else (np.array(PRISM, float) - [936, 90]) / 1.8 + [500 - x0, 150 - y0]; out[n] = (h + [x0, y0]).tolist()
        t = c[:, :, ::-1].copy(); cv2.polylines(t, [h.astype(np.int32)], True, (255, 0, 255), 2); s = 380 / max(t.shape[:2]); t = cv2.resize(t, None, fx=s, fy=s); z = np.full((380, 380, 3), 255, np.uint8); z[:t.shape[0], :t.shape[1]] = t; cv2.putText(z, n, (5, 370), 0, .6, (0, 0, 255), 2); tiles.append(z)
    while len(tiles) % 6: tiles.append(tiles[0] * 0)
    cv2.imwrite(os.path.join(OUT, 'sil.png'), np.vstack([np.hstack(tiles[i:i + 6]) for i in range(0, len(tiles), 6)])); json.dump(out, open(os.path.join(OUT, 'sil.json'), 'w'))
