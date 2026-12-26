"""Which of a wheel's short arcs are missing on photos: darkness of the arc between small triangle k and the petal on either side."""
import json, sys, os; sys.path.insert(0, 'tools/assorted')
import numpy as np, cv2
from unfold import faces
Q, R = .85 * 2 ** .5, (.85 ** 2 - .15 ** 2) ** .5; pad = 1.06; n = 700
def meet(a, b):
    """Where the arcs round the directions a and b (degrees) cross, nearer the middle."""
    m = np.radians((a + b) / 2); half = np.radians(abs(b - a) / 2); d = Q * np.cos(half); x = d - np.sqrt(max(0, d * d - Q * Q + R * R)); return x * np.array([np.sin(m), np.cos(m)])
for a, cam in json.load(open('fit-out/multi-star-wheel-cube/cameras.json')).items():
    if not any(x in a for x in sys.argv[1:]): continue
    for f, t in faces(a, cam, n):
        v = t.max(2).astype(float); d = cv2.GaussianBlur(np.clip((115 - v) / 60, 0, 1), (0, 0), 2)
        def arcs(slip, share=(.15, .8)):
            out = []
            for k in range(8):
                for by in (-1, 1):
                    c = Q * np.array([np.sin(np.radians((k + by) * 45)), np.cos(np.radians((k + by) * 45))]); p, q = meet((k - 1) * 45, (k + 1) * 45), meet(k * 45, (k + by) * 45)
                    u = np.linspace(*share, 25)[:, None]; m = p + (q - p) * u - c; m = c + m / np.linalg.norm(m, axis=1)[:, None] * R; s = np.radians(slip); x, y = m[:, 0] * np.cos(s) + m[:, 1] * np.sin(s), -m[:, 0] * np.sin(s) + m[:, 1] * np.cos(s)
                    out.append(cv2.remap(d, ((x / pad + 1) * n / 2 - .5).astype(np.float32), ((1 - y / pad) * n / 2 - .5).astype(np.float32), cv2.INTER_LINEAR).mean())
            return np.array(out)
        # The sixteen long stretches are always there: they tell how far the wheel has slipped.
        def rim(slip):
            s = 0
            for k in range(8):
                p, q = meet(k * 45, (k - 1) * 45), meet(k * 45, (k + 1) * 45); c = Q * np.array([np.sin(np.radians(k * 45)), np.cos(np.radians(k * 45))]); u = np.linspace(.1, .9, 12)[:, None]; m = p + (q - p) * u - c; m = c + m / np.linalg.norm(m, axis=1)[:, None] * R; g = np.radians(slip); x, y = m[:, 0] * np.cos(g) + m[:, 1] * np.sin(g), -m[:, 0] * np.sin(g) + m[:, 1] * np.cos(g); s += cv2.remap(d, ((x / pad + 1) * n / 2 - .5).astype(np.float32), ((1 - y / pad) * n / 2 - .5).astype(np.float32), cv2.INTER_LINEAR).mean()
            return s
        slip = max(np.arange(-12, 12.1, .5), key=rim); g = arcs(slip); col = t[n // 2 - 90:n // 2 + 90, n // 2 - 90:n // 2 + 90].reshape(-1, 3); print(a.split('/')[-1][:44], f, 'slip', slip, 'missing', [(k // 2, -1 if k % 2 == 0 else 1, round(float(g[k]), 2)) for k in range(16) if g[k] < .45], 'least present', round(float(min([x for x in g if x >= .45], default=0)), 2))
