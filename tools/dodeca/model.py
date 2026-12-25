"""Shapes and cuts of the dodecahedral puzzles for the photo fits, in the frame of src/megaminx/geometry.ts:
y up, inradius 1, U on top, F in front. A cut is a surface of revolution round an axis:
  plane  n.x = d            cone  half angle a, tip at t on the axis            ball  centre c on the axis, radius r
Its value is positive inside the cap (the side that turns). Everything is torch, so it can be fitted by gradient."""
import math, itertools, torch
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'
T = lambda x: torch.tensor(x, dtype=torch.float32, device=DEV)
E = math.atan(.5)
def _ring(az, s): a = math.radians(az); return (math.cos(E) * math.sin(a), s * math.sin(E), math.cos(E) * math.cos(a))
F_ = [(0, 1, 0)] + [_ring(a, 1) for a in (0, 72, 144, 216, 288)] + [(0, -1, 0)] + [_ring(a, -1) for a in (36, 108, 180, 252, 324)]
_dot = lambda a, b: sum(x * y for x, y in zip(a, b))
def _norm(v): l = math.sqrt(_dot(v, v)); return tuple(x / l for x in v)
_adj = lambda a, b: a != b and _dot(F_[a], F_[b]) > .4
E_ = [_norm([x + y for x, y in zip(F_[a], F_[b])]) for a in range(12) for b in range(a + 1, 12) if _adj(a, b)]
V_ = [_norm([x + y + z for x, y, z in zip(F_[a], F_[b], F_[c])]) for a, b, c in itertools.combinations(range(12), 3) if _adj(a, b) and _adj(b, c) and _adj(a, c)]
F, EDGE, V = T(F_), T(E_), T(V_)
def rot(axis, ang):
    x, y, z = axis; c, s = math.cos(ang), math.sin(ang); C = 1 - c
    return T([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def group():
    g = [torch.eye(3, device=DEV)]; gens = [rot(F_[0], 2 * math.pi / 5), rot(F_[1], 2 * math.pi / 5)]
    for m in g:
        for s in gens:
            n = s @ m
            if not any((n - o).abs().max() < 1e-3 for o in g): g.append(n)
    return torch.stack(g)
G60 = group()
def orbit(v):
    """All images of a direction under the 60 rotations; v may carry gradients."""
    return torch.einsum('gij,...j->...gi', G60, v)
def plane(P, A, d):
    """P (...,3), axes A (M,3) or batched (B,M,3); returns value (...,M) and gradient (...,M,3)."""
    n = A if A.dim() == 3 else A[None]
    v = torch.einsum('bpi,bmi->bpm', P, n.expand(P.shape[0], -1, -1)) - d; return v, n[:, None].expand(*v.shape, 3)
def ball(P, A, c, r):
    n = (A if A.dim() == 3 else A[None]).expand(P.shape[0], -1, -1); q = P[:, :, None] - (n * c)[:, None]; l = q.norm(dim=-1) + 1e-9; return r - l, -q / l[..., None]
def cone(P, A, t, a):
    n = (A if A.dim() == 3 else A[None]).expand(P.shape[0], -1, -1); q = P[:, :, None] - (n * t)[:, None]; h = (q * n[:, None]).sum(-1); o = q - h[..., None] * n[:, None]; l = o.norm(dim=-1) + 1e-9
    return h * torch.sin(a) - l * torch.cos(a), n[:, None] * torch.sin(a)[..., None] - o / l[..., None] * torch.cos(a)[..., None]

def knob(P, A, h, r, rho, z0):
    """A flat layer above height h, joined with the ring that a ball of radius r (centre at distance rho from the axis, height z0) sweeps when it turns."""
    n = (A if A.dim() == 3 else A[None]).expand(P.shape[0], -1, -1); z = torch.einsum('bpi,bmi->bpm', P, n); o = P[:, :, None] - z[..., None] * n[:, None]; l = o.norm(dim=-1) + 1e-9; a, b = l - rho, z - z0; q = torch.sqrt(a * a + b * b + 1e-9); ring = r - q; flat = z - h
    g = -(a / q)[..., None] * o / l[..., None] - (b / q)[..., None] * n[:, None]; up = (flat > ring)[..., None]; return torch.maximum(flat, ring), torch.where(up, n[:, None].expand_as(g), g)
