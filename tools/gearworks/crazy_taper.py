"""How the pieces of the Crazy cube widen with the height above the centre: outline * (1 + taper * (h - 1)); 1 is a cone, 0 a prism."""
import numpy as np, cv2, sys
import outlines as o, crazy_parts
from outlines import *
Q = np.load(OUT + '/crazy.npy'); M = Q.mean(0); lab, who = crazy_parts.label(M); o.C = C = {}
for name, p in PUZZLES['crazy']['pieces'].items():
    own = np.zeros((N, N), np.uint8)
    for l, w in who.items():
        if w[1] == name:
            cs, _ = cv2.findContours((lab == l).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(own, cs, -1, 1, -1)
    C[name] = grow(own.astype(bool), p['rim'])
R = 1.0; n = 300; a = (np.arange(n) + .5) / n * 2 * R - R; U, V = np.meshgrid(a, -a)
def layers(name, p, taper):
    """Each copy on the plane h = 1 of its axis, following the taper up to the cube's surface."""
    A = np.stack([v / np.linalg.norm(v) for k, v in crazy_parts.AX if k == name]); F = frame(p['axis'], p['x']); own = np.argmax(A @ unit(p['axis'])); seen = {}; out = []
    for g in GROUP: seen.setdefault(int(np.argmax(A @ (g @ unit(p['axis'])))), g)
    for j, g in seen.items():
        H = np.full(U.shape, 1.2)
        for _ in range(12):                        # the height at which the surface is met
            s = 1 + taper * (H - 1); d = np.stack([U * s, V * s, H], -1) @ F.T @ g.T @ RT.T; H = H / np.abs(d).max(-1) * .5 + H * .5
        s = 1 + taper * (H - 1); d = np.stack([U * s, V * s, H], -1) @ F.T; x, y, ok = to_face(d @ g.T @ RT.T, True)
        w = ok & (np.maximum(abs(x), abs(y)) < .95) & (np.argmax(d @ A.T, -1) == own); out.append((sample(C[name], x, y).astype(np.float32), w.astype(np.float32)))
    return out
def turned(m, p):
    k = n / (2 * R); r = []
    for i in range(p['fold']):
        t = 2 * np.pi * i / p['fold']
        for s in (1, -1):
            u = np.cos(t) * U - np.sin(t) * V * s; v = np.sin(t) * U + np.cos(t) * V * s
            r.append(cv2.remap(m, np.float32((u + R) * k - .5), np.float32((R - v) * k - .5), cv2.INTER_LINEAR))
    return r
if __name__ == '__main__':
    for name, p in PUZZLES['crazy']['pieces'].items():
        for taper in (0, .15, .3, .45, .6, .8, 1):
            L = layers(name, p, taper); num = sum(sum(turned(m * w, p)) for m, w in L); den = sum(sum(turned(w, p)) for m, w in L); H = num / np.maximum(den, 1e-6); near = (U ** 2 + V ** 2 < p['r'] ** 2)
            print(name, taper, 'spread', round(float((H * (1 - H) * den * near).sum() / (H * den * near).sum()), 4), 'size', round(float(np.sqrt((H * near).sum() * (2 * R / n) ** 2)), 3))
