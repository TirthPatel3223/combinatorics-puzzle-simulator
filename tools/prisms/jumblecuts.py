"""Jumble Prism: where the six corner cuts, carried by one turn to a stop, meet the flat faces of the solved prism."""
import numpy as np
from itertools import product
s3 = 3 ** .5
V = {k + e: np.array([np.cos(a) / s3, np.sin(a) / s3, z]) for (k, a) in zip('ABC', np.radians([0, 120, 240])) for e, z in (('t', .5), ('b', -.5))}
def nb(k): return [o + k[1] for o in 'ABC' if o != k[0]] + [k[0] + ('b' if k[1] == 't' else 't')]
N, D = {}, {}
for k in V:
    a, b, c = (V[x] for x in nb(k)); n = np.cross(b - a, c - a); n /= np.linalg.norm(n); n *= np.sign(n @ (V[k] - a)); N[k] = n; D[k] = n @ a
print({k: round(d, 4) for k, d in D.items()}); print(np.round([[N[a] @ N[b] for b in V] for a in V], 4))
def rot(n, t):
    K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
n = N['At']; az = {}
u = N['Ab'] - (N['Ab'] @ n) * n; u /= np.linalg.norm(u); w = np.cross(n, u)
for k in nb('At'): az[k] = np.degrees(np.arctan2(N[k] @ w, N[k] @ u)) % 360
print(az); stops = sorted({round((az[a] - az[b]) % 360, 3) for a in az for b in az}); print(stops)
if __name__ == '__main__':
    seen = {}
    for t in stops:
        R = rot(n, np.radians(t))
        for k in nb('At'):
            m = R.T @ N[k]                               # the cut at k's place, seen by the turned layer in its own home frame
            hit = [x for x in N if np.allclose(N[x], m, atol=1e-6)]
            if not hit: seen[tuple(np.round(m, 4))] = (t, k)
    for m, why in seen.items():
        m = np.array(m); print(why, m, 'd', D['At'])
        for nm, face in (('square AB', ['At', 'Bt', 'Bb', 'Ab']), ('square AC', ['At', 'Ct', 'Cb', 'Ab']), ('end', ['At', 'Bt', 'Ct'])):
            P = [V[f] for f in face]; g = [p @ m - D['At'] for p in P]
            for i in range(len(P)):
                j = (i + 1) % len(P)
                if g[i] * g[j] < 0: print('   ', nm, face[i], face[j], round(g[i] / (g[i] - g[j]), 4))
