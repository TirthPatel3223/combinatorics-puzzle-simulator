"""The Bermuda Megaminx in numbers: faces, the ten directions on each, the patterns read off the nets, and the lines they leave."""
import numpy as np, json
D = np.pi / 180; U = lambda v: np.asarray(v, float) / np.linalg.norm(v)
az = lambda a, y: np.array([np.sin(a * D) * (1 - y * y) ** .5, y, np.cos(a * D) * (1 - y * y) ** .5])
S5 = 5 ** -.5
N = {'U': az(0, 1), 'F': az(0, S5), 'R': az(72, S5), 'BR': az(144, S5), 'BL': az(216, S5), 'L': az(288, S5)}
for a, b in (('D', 'U'), ('B', 'F'), ('DBL', 'R'), ('DL', 'BR'), ('DR', 'BL'), ('DBR', 'L')): N[a] = -N[b]
HUE = dict(zip('W G R B Y P Gy LY Pk LG O LB'.split(), 'U F R BR BL L D DR DBR B DBL DL'.split()))
NAMES = list(HUE.values())
# A neighbour of every face and which of the net's directions (nets.py) points to it.
ANCHOR = dict(W=('G', 0), G=('W', 0), R=('W', 8), B=('W', 6), Y=('W', 4), P=('W', 2), LB=('P', 6), Gy=('LB', 2), LY=('Gy', 4), Pk=('Gy', 6), LG=('Gy', 8), O=('Gy', 0))
def spin(n, t):
    c, s = np.cos(t), np.sin(t); K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) * c + s * K + (1 - c) * np.outer(n, n)
def axes(face):
    """The ten axes round a face, clockwise from outside: even ones are its neighbours', the others those turned by 36 degrees."""
    h = [k for k, v in HUE.items() if v == face][0]; m, k0 = ANCHOR[h]; n = N[face]; return [spin(n, -36 * D * (k - k0)) @ N[HUE[m]] for k in range(10)]
def patterns(planet):
    """Per face the directions with a line."""
    p = json.load(open('dev-assets/bermudaminx/nets.json'))[planet]; return {HUE[h]: list(k) for h, k in p.items()}
def ball(d, bend):
    """Signed height beyond a cut (positive in the layer) that crosses its axis at d and bends with 1 / radius; bend 0 is a plane."""
    if abs(bend) < 1e-6: return lambda P, n: P @ n - d
    return lambda P, n: (1 / abs(bend) - np.linalg.norm(P - n * (d + 1 / bend), axis=-1)) * np.sign(bend)
def cone(t, half):
    """The same for a cone round the axis with its tip at t."""
    return lambda P, n: (P @ n - t) * np.sin(half) - np.linalg.norm(P - (P @ n)[..., None] * n, axis=-1) * np.cos(half)
class Lines:
    """The lines of some faces as points that slide along their faces: solved together, always the same number of them."""
    def __init__(self, planet, faces, m=26):
        pat = patterns(planet); R = .618034 / np.cos(36 * D); s = np.linspace(-R, R, m); O, A, J, F, own, stop, only = [], [], [], [], [], [], []
        for f in faces:
            n = N[f]; ax = axes(f); ks = pat[f]
            for j, k in [(k, None) for k in ks] + [(j % 10, k) for k in ks for j in (k - 2, k + 2) if j % 10 not in ks]:
                a = U(ax[j] - (ax[j] @ n) * n); b = np.cross(n, a)
                O.append(n + s[:, None] * b); A.append(a); J.append(ax[j]); F.append(n)
                # A line of the middle ends where one that is no neighbour's begins; the short ones lie beyond the line they belong to.
                stop.append([ax[q] for q in ks if q != j and (q - j) % 10 not in (2, 8)] if k is None else []); only.append(ax[k] if k is not None else None)
        self.O, self.A, self.J, self.F, self.stop, self.only, self.m = np.array(O), np.array(A)[:, None], np.array(J), np.array(F), stop, only, m
        self.normals = np.repeat(self.F, m, 0)
    def at(self, beyond, soft=.012):
        """The points and how much each counts (0 where its line does not reach)."""
        h = lambda P, J: np.stack([beyond(p, j) for p, j in zip(P, J)])
        lo = np.full(self.O.shape[:2], -.3); hi = np.full(self.O.shape[:2], .9)
        for _ in range(17): mid = (lo + hi) / 2; v = h(self.O + mid[..., None] * self.A, self.J) > 0; hi = np.where(v, mid, hi); lo = np.where(v, lo, mid)
        P = self.O + ((lo + hi) / 2)[..., None] * self.A; step = lambda x: np.clip(x / soft + .5, 0, 1); w = step(1 - (P @ np.array(list(N.values())).T - 10 * (np.abs(self.F @ np.array(list(N.values())).T - 1) < 1e-6)[:, None]).max(-1))
        for i in range(len(P)):
            for a in self.stop[i]: w[i] *= step(-beyond(P[i], a))
            if self.only[i] is not None: w[i] *= step(beyond(P[i], self.only[i]))
        return P.reshape(-1, 3), w.ravel()
CORNERS = [U(N[a] + N[b] + N[c]) for i, a in enumerate(NAMES) for j, b in enumerate(NAMES[:i]) for c in NAMES[:j] if N[a] @ N[b] > .4 and N[a] @ N[c] > .4 and N[b] @ N[c] > .4]
CORNERS = [c / max(c @ n for n in N.values()) for c in CORNERS]
