"""Outlines of the model over the photos: python show.py <state.json> <out.png> photo [photo ...]"""
import json, os, sys
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import *  # noqa
import fit
fit.WORK = int(os.environ.get('WORK', 800))
S = json.load(open(os.path.join(OUT, sys.argv[1]))) if sys.argv[1] != '-' else dict(cams=json.load(open(os.path.join(OUT, 'cams0.json'))), K=OUTLINES, SH=SHAPES, RI=RIM, spin={}); tiles = []
for n in sys.argv[3:]:
    cam = S['cams'][n]; crop = crop_of(n, cam, S['K'], S['SH']); im, s, lo, size = crop; im = im.clip(0, 255).astype(np.uint8)[:, :, ::-1].copy(); sh = Shell(PHOTOS[n][0], S['SH'][PHOTOS[n][0]])
    faces = visible(cam, sh); play = load_play(S['spin'].get(n, {})); at = lambda X: np.round(((project(cam, X, size) - lo) * s - .5) * 16).astype(np.int32)
    for *_, X in solid(n, play, S.get('KS', {}).get(PHOTOS[n][0]) or S['K'], S['SH'], S['RI'], faces): cv2.polylines(im, [at(X)], True, (255, 0, 255), 1, cv2.LINE_AA, 4)
    for i in faces: cv2.polylines(im, [at(lift(sh, i, dense(sh.edge(i))))], True, (0, 200, 255), 1, cv2.LINE_AA, 4)
    q = np.full((fit.WORK, fit.WORK, 3), 255, np.uint8); q[:im.shape[0], :im.shape[1]] = im[:fit.WORK, :fit.WORK]; tiles.append(q)
cv2.imwrite(os.path.join(OUT, sys.argv[2]), np.hstack(tiles))
