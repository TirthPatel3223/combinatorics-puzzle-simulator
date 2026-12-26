"""How far each visible wheel of a wheel cube stands off on the photos (degrees clockwise), for "!after=": slip.py <id> [photo part]"""
import json, sys; sys.path.insert(0, 'tools/assorted')
import numpy as np, cv2
from unfold import faces
Q, R = .85 * 2 ** .5, (.85 ** 2 - .15 ** 2) ** .5; pad = 1.06; n = 700
c = np.array([Q, 0]); a = np.linspace(np.pi - .62, np.pi + .62, 60); arc = c + R * np.c_[np.cos(a), np.sin(a)]; arc = arc[np.hypot(*arc.T) < .93]
def dark(t):
    v = t.max(2).astype(float); b = cv2.GaussianBlur(v, (0, 0), 14); return cv2.GaussianBlur(np.clip((b - v) / 50, 0, 1), (0, 0), 2)
def score(d, s):
    o = 0
    for k in range(8):
        g = np.radians(90 - k * 45 - s); x, y = arc[:, 0] * np.cos(g) - arc[:, 1] * np.sin(g), arc[:, 0] * np.sin(g) + arc[:, 1] * np.cos(g)
        o += cv2.remap(d, ((x / pad + 1) * n / 2 - .5).astype(np.float32), ((1 - y / pad) * n / 2 - .5).astype(np.float32), cv2.INTER_LINEAR).mean() / 8
    return o
S = np.arange(-22, 22.6, .5)
for p, cam in json.load(open(f'fit-out/{sys.argv[1]}/cameras.json')).items():
    if len(sys.argv) > 2 and not any(x in p for x in sys.argv[2:]): continue
    out = []
    for f, t in faces(p, cam, n):
        d = dark(t); v = [score(d, s) for s in S]; i = int(np.argmax(v)); out.append(f'{f}:{S[i]:g} ({v[i]:.2f}; at 0 {v[44]:.2f})')
    print(p.split('/')[-1][:50], *out)
