"""The small stickers, measured on the registered masks and folded into one canonical copy of each.
Usage: python small.py <out dir>"""
import json, sys
import cv2
import numpy as np
sys.argv = [sys.argv[0], sys.argv[1]]
from fit_face import D, PHOTOS, SRC, COV, warp, N
fit = json.load(open(f'{D}/fit_face.json'))
# expected centres (canonical): edge tooth on the top edge; block and cap on the diagonal at top left
def canon(p):
    """All copies of a small sticker -> the copy on the top edge / the top left diagonal."""
    out = []
    for r in (1, -1):
        for m in (0, 1):
            q = p * r
            out.append(q[:, ::-1] if m else q)
    return out
want = {'tooth': (np.array([-0.19, -0.91]), 0.12), 'block': (np.array([-0.65, -0.65]), 0.12), 'cap': (np.array([-0.83, -0.83]), 0.1)}
acc = {(w, s): np.zeros((800, 800)) for w in want for s in ('mw', 'rk')}
cnt = {k: 0 for k in acc}
for k in PHOTOS:
    q = np.array(fit['q'][k][:8])
    big = warp(SRC[k], q); c = warp(COV[k], q)
    big = (big > 127).astype(np.uint8)
    cs, _ = cv2.findContours(big, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for ct in cs:
        a = cv2.contourArea(ct)
        if a < 25 or a > 0.03 * N * N: continue
        p = (ct[:, 0].astype(float) + 0.5) * 2 / N - 1
        if c[np.clip(ct[:, 0, 1], 0, N-1), np.clip(ct[:, 0, 0], 0, N-1)].min() < 250: continue
        for i, qq in enumerate(canon(p)):
            g = qq.mean(0)
            for w, (g0, r) in want.items():
                if np.hypot(*(g - g0)) < r and (w == 'tooth' or i in (0, 2)):
                    lo, hi = qq.min(0), qq.max(0)
                    print(k, w, 'copy', i, 'centre', g.round(3), 'x', lo[0].round(3), hi[0].round(3), 'y', lo[1].round(3), hi[1].round(3), 'area', round(a * 4 / N / N, 4), flush=True)
                    im = np.zeros((800, 800), np.uint8)
                    cv2.fillPoly(im, [np.round((qq - g + 0.4) * 1000 * 16).astype(np.int32)], 1, 8, 4)
                    acc[(w, k[:2])] += im; cnt[(w, k[:2])] += 1
rows = []
for s in ('mw', 'rk'):
    rows.append(np.hstack([acc[(w, s)] / max(cnt[(w, s)], 1) * 255 for w in want]))
cv2.imwrite(f'{D}/small.png', np.vstack(rows))
for k, v in acc.items():
    m = (v / max(cnt[k], 1) >= 0.5).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if cs:
        ct = max(cs, key=cv2.contourArea)
        _, tri = cv2.minEnclosingTriangle(ct.astype(np.float32))
        box = cv2.boxPoints(cv2.minAreaRect(ct))
        print(k, 'n', cnt[k], 'area', cv2.contourArea(ct) / 1e6, 'tri', (tri[:, 0] / 1000 - 0.4).round(3).tolist(), 'box', (box / 1000 - 0.4).round(3).tolist())
