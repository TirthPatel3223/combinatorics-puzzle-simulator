"""Numeric prototype of Carl Hoff's Bubbloid 112 (Calvin's "Carl's Bubbloid 5x5x4").

Units: d = 1, the width of one middle edge piece. The box is L x S x L (x, y, z) with L = S + 1.

Each of the 8 corners owns a virtual S x S x S cube sitting flush in that corner of the box. It turns by
120 degrees about that virtual cube's body diagonal (so there are four different origins, one per
vertical edge of the box: the "multi-origin core"). The turning part is whatever is inside a ball
centred on the axis, `t` units in from the corner along x, y and z. The ball crosses each of the three
edges `s = S/2 + 1` from the corner.

A "piece" is a set of points that no sequence of turns can separate. We get it exactly by following
every point through every legal turn (the partial group action) and hashing what happens.
"""
from __future__ import annotations

import itertools

import numpy as np

SQ2 = np.sqrt(2.0)
S_CARL = 2 * (1 + SQ2)  # 4.828..., from the original puzzle's 60 mm / 72.4 mm edges

CYCLE = np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]])


class Model:
    def __init__(self, S: float = S_CARL, t: float = 0.0, s: float | None = None):
        self.S = S
        self.L = S + 1
        self.t = t
        self.s = S / 2 + 1 if s is None else s
        self.half = np.array([self.L / 2, S / 2, self.L / 2])
        self.R = np.sqrt((self.s - t) ** 2 + 2 * t * t)
        self.corners = np.array(list(itertools.product((1, -1), repeat=3)))
        self.vertex = self.corners * self.half
        self.origin = self.vertex - self.corners * (S / 2)  # turn centre of each corner
        self.ball = self.vertex - self.corners * t  # sphere centre of each corner
        self.rot = []
        for sig in self.corners:
            D = np.diag(sig)
            P = D @ CYCLE @ D
            self.rot.append((P, P.T))

    def inside(self, X: np.ndarray) -> np.ndarray:
        """(n, 3) points -> (n, 8) which corner balls they are in."""
        d2 = ((X[:, None, :] - self.ball[None, :, :]) ** 2).sum(-1)
        return d2 < self.R * self.R

    def signatures(self, X: np.ndarray, seed: int = 1, limit: int = 20000):
        """Hash of each point's whole move graph, and how many placements it can reach."""
        rng = np.random.default_rng(seed)
        n = len(X)
        keys: dict[tuple, int] = {}
        Ms, Ts, reached, done, weights = [], [], [], [], []

        def element(M, T):
            k = tuple(M.ravel()) + tuple(np.round(T, 6))
            i = keys.get(k)
            if i is None:
                i = len(Ms)
                if i >= limit:
                    raise RuntimeError("orbit does not close: wrong geometry")
                keys[k] = i
                Ms.append(M)
                Ts.append(T)
                reached.append(np.zeros(n, bool))
                done.append(np.zeros(n, bool))
                weights.append(rng.integers(1, 2**63, size=8, dtype=np.uint64))
            return i

        element(np.eye(3, dtype=int), np.zeros(3))
        reached[0][:] = True
        queue = [0]
        queued = {0}
        sig = np.zeros(n, np.uint64)
        while queue:
            g = queue.pop()
            queued.discard(g)
            idx = np.nonzero(reached[g] & ~done[g])[0]
            if not len(idx):
                continue
            done[g][idx] = True
            Y = X[idx] @ Ms[g].T + Ts[g]
            inside = self.inside(Y)
            for c in range(8):
                hit = idx[inside[:, c]]
                if not len(hit):
                    continue
                sig[hit] ^= weights[g][c]
                o = self.origin[c]
                for P in self.rot[c]:
                    M2 = P @ Ms[g]
                    T2 = P @ (Ts[g] - o) + o
                    h = element(M2, T2)
                    new = hit[~reached[h][hit]]
                    if len(new):
                        reached[h][new] = True
                        if h not in queued:
                            queued.add(h)
                            queue.append(h)
        self.elements = list(zip(Ms, Ts))
        count = np.zeros(n, int)
        for r in reached:
            count += r
        return sig, count, len(Ms)

    def face_points(self, axis: int, sign: int, ppu: float, depth: float = 1e-4):
        """Sample grid on a face, `depth` below the surface. Returns points and (h, w)."""
        u, v = [a for a in range(3) if a != axis]
        w, h = int(round(2 * self.half[u] * ppu)), int(round(2 * self.half[v] * ppu))
        U = (np.arange(w) + 0.5) / ppu - self.half[u]
        V = self.half[v] - (np.arange(h) + 0.5) / ppu
        UU, VV = np.meshgrid(U, V)
        X = np.zeros((h * w, 3))
        X[:, u] = UU.ravel()
        X[:, v] = VV.ravel()
        X[:, axis] = sign * (self.half[axis] - depth)
        return X, (h, w)


def spheres(m: Model):
    """Every cut sphere (rotated copies included) as centre = a + h * b with h = S/2 - t."""
    out = {}
    h = m.S / 2 - m.t
    for M, T in m.elements:
        for c, sig in enumerate(m.corners):
            b = M @ sig
            a = M @ m.origin[c] + T
            out[tuple(np.round(a, 6)) + tuple(b)] = (a, b, a + h * b)
    return list(out.values())


def boundaries(sig: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    a = sig.reshape(shape)
    e = np.zeros(shape, bool)
    e[:, 1:] |= a[:, 1:] != a[:, :-1]
    e[1:, :] |= a[1:, :] != a[:-1, :]
    return e
