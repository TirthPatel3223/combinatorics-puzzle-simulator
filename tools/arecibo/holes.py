"""The holes in Algol's triangles, the app's final meshes against both photos: large areas of colour hardly notice which piece lies
where, the holes do. On the photo a hole is what is paler than its own triangle (Otsu's threshold of the saturation inside the outline).
Compared with models whose circles stand 0.05 further apart or are turned by 6 degrees.

    python tools/arecibo/holes.py <dev-assets/hkcircles>        (after layover.gen.ts and lay.py)"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'assorted'))
from pose import project  # noqa: E402

G, SCALE = 1.2958723, 3
OUT = ROOT / 'fit-out/verypuzzle-algol'
mesh = json.loads((ROOT / 'fit-out/assorted/mesh/verypuzzle-algol.json').read_text())['right']
kinds = {
    'right': lambda p, side: p,
    'apart': lambda p, side: p + [side * 0.05, 0, 0],
    'turned': lambda p, side: turn(p, side, np.radians(6)),
}


def turn(p, side, a):
    q = p - [side * G / 2, 0, 0]
    return np.c_[np.cos(a) * q[:, 0] + np.sin(a) * q[:, 2], q[:, 1], np.cos(a) * q[:, 2] - np.sin(a) * q[:, 0]] + [side * G / 2, 0, 0]


for s in json.loads((OUT / 'scores.json').read_text()):
    if s['kind'] != 'right':
        continue
    img = cv2.resize(cv2.imread(str(Path(sys.argv[1]) / s['photo'])), None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC)
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(cv2.medianBlur(img, 5), cv2.COLOR_BGR2HSV)
    label = cv2.dilate(((hsv[..., 0] > 45) & (hsv[..., 0] < 75) & (hsv[..., 1] > 120)).astype(np.uint8), np.ones((9, 9)))
    label = cv2.morphologyEx(label, cv2.MORPH_CLOSE, np.ones((121, 121)))
    both, sums, used, pic = dict.fromkeys(kinds, 0), dict.fromkeys(kinds, 0), 0, img.copy()
    for b in mesh:
        p = np.array(b['p']).reshape(-1, 3)
        side = -1 if b['c'][0] == 0 else 1

        def drawn(at):
            m = np.zeros((h, w), np.uint8)
            z = np.round(project(s['cam'], at, w, h) * 16).astype(np.int32)
            for f in np.array(b['i']).reshape(-1, 3):
                cv2.fillConvexPoly(m, z[f], 1, shift=4)
            full = np.zeros_like(m)
            cv2.drawContours(full, cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, 1, -1)
            return m, full

        m, full = drawn(p)
        if (full & (1 - m)).sum() < 400 or (full & label).any():
            continue
        body = cv2.erode(full, np.ones((13, 13)))
        level = cv2.threshold(hsv[..., 1][body > 0].reshape(-1, 1), 0, 255, cv2.THRESH_OTSU)[0]
        pale = cv2.morphologyEx(((hsv[..., 1] < level) & (body > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9)))
        n, tags, stats, _ = cv2.connectedComponentsWithStats(pale)
        seen = tags == 1 + np.argmax(stats[1:, 4])
        used += 1
        for kind, move in kinds.items():
            m, full = drawn(move(p, side))
            mine = (full & (1 - m)) > 0
            both[kind] += (mine & seen).sum()
            sums[kind] += mine.sum() + seen.sum()
            if kind == 'right':
                pic[mine & seen] = (0, 200, 0)
                pic[mine & ~seen] = (0, 0, 255)
                pic[seen & ~mine] = (255, 0, 0)
    cv2.imwrite(str(OUT / f"holes-{Path(s['photo']).stem}.png"), pic)
    print(s['photo'], used, 'holes', {k: round(float(2 * both[k] / sums[k]), 3) for k in kinds})
