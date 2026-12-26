"""Sticker centroids and the outer contour of the fitted shell drawn on photos: python lmshow.py storer oskar"""
import json, sys, os, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from geom import *; from photos import OUT, load; from cameras import ITEMS, FAM
q = json.load(open(f'{OUT}/shell.json')); l = q['lm']; out = []
L = dict(gear=(0, l['gy']), plate=(0, 0), tri=(-l['t'], l['t']), brk=(l['bx'], l['by']), tip=(0, l['ty']))
u = np.random.default_rng(1).normal(size=(120000, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; B = u * surface(u, q['surf'])[:, None]
for n in sys.argv[1:]:
    c = q['cams'][n]; cam = Cam(np.array(c['R0']), c['p']); im = (load(n) * .5 + 120).astype(np.uint8)
    t = np.zeros(im.shape[:2], np.uint8); b = np.round(cam.project(B)).astype(int); H, W = t.shape
    ok = (b[:, 0] >= 0) & (b[:, 1] >= 0) & (b[:, 0] < W) & (b[:, 1] < H); t[b[ok, 1], b[ok, 0]] = 1
    t = cv2.morphologyEx(t, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); cv2.drawContours(im, cv2.findContours(t, 0, 2)[0], -1, (255, 0, 255), 2)
    for f, m, s in ITEMS:
        D = dirs(FAM[f][0], (s * L[f][0], L[f][1])) @ m.T; P = D * surface(D, q['surf'])[:, None]
        if cam.facing(P, (m @ N0)[None])[0] < .1: continue
        i = int(np.argmin(np.linalg.norm(TET - m @ N0, axis=1))); a = cam.project(P)[0].astype(int)
        cv2.circle(im, tuple(int(v) for v in a), 5, [(0, 0, 255), (255, 0, 0), (0, 130, 0), (0, 0, 0)][i], -1); cv2.putText(im, f, (int(a[0]) + 6, int(a[1])), 0, .5, (0, 0, 0), 1)
    out.append(cv2.resize(im, (900, int(900 * im.shape[0] / im.shape[1]))))
h = max(i.shape[0] for i in out); cv2.imwrite(f'{OUT}/lm.png', np.hstack([cv2.copyMakeBorder(i, 0, h - i.shape[0], 0, 0, cv2.BORDER_CONSTANT) for i in out]))
