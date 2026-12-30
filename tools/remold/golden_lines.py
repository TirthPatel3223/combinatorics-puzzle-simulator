"""The Golden Cube's core from points marked on the grooves of Meffert's version (two museum photos), and how far it is from the FangCun Ghost Skewb.
  python tools/remold/golden_lines.py"""
import sys, json, itertools, numpy as np, torch; torch.set_num_threads(1); sys.path.insert(0, 'tools/remold')
from scipy.spatial.transform import Rotation as Rn
from shapes import DIAG, CUBE
dev = 'cuda' if torch.cuda.is_available() else 'cpu'; T = lambda v: torch.tensor(np.asarray(v, np.float32), device=dev); Q0 = T(DIAG)
def homography(src, dst):
    A = [];
    for (x, y), (u, v) in zip(src, dst): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y, -u], [0, 0, 0, x, y, 1, -v * x, -v * y, -v]]
    H = np.linalg.svd(np.array(A, float))[2][-1].reshape(3, 3); return lambda p: (lambda q: q[:, :2] / q[:, 2:])(np.c_[np.array(p, float), np.ones(len(p))] @ H.T)
SQ = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
front = lambda f: np.c_[f, np.ones(len(f))]; low = lambda f: np.c_[f[:, 0], -np.ones(len(f)), f[:, 1]]
along = lambda *p: [tuple(np.array(a) + (np.array(b) - a) * t) for a, b in zip(p, p[1:]) for t in (.12, .37, .62, .88)]
A5 = homography([(3, 44), (237, 2), (346, 200), (53, 275)], SQ); B5 = homography([(53, 275), (346, 200), (268, 290), (75, 349)], SQ); A6 = homography([(3, 2), (346, 8), (347, 347), (2, 347)], SQ)
FACE = [front(A5(along((105, 28), (80, 130), (55, 258)) + along((138, 20), (178, 52), (230, 100), (315, 173)) + along((25, 145), (80, 131), (230, 100)) + along((178, 52), (208, 4)))),
        front(A6(along((152, 7), (75, 178), (5, 322)) + along((198, 8), (235, 85), (268, 180), (325, 305)) + along((3, 176), (75, 178), (268, 182)) + along((235, 83), (307, 10)))),
        low(B5(along((58, 279), (110, 297), (177, 314)) + along((177, 314), (262, 254), (335, 203)) + along((63, 310), (112, 296), (262, 254)) + along((220, 282), (285, 270))))]
P = T(np.concatenate(FACE)); N = T(np.concatenate([np.repeat([[0, 0, 1.]], len(FACE[0]) + len(FACE[1]), 0), np.repeat([[0, -1., 0]], len(FACE[2]), 0)]))
def rots(v): a = (v * v).sum(-1).add(1e-12).sqrt()[..., None, None]; x, y, z = v.unbind(-1); o = torch.zeros_like(x); K = torch.stack([o, -z, y, z, o, -x, -y, x, o], -1).reshape(*v.shape[:-1], 3, 3) / a; return torch.eye(3, device=dev) + torch.sin(a) * K + (1 - torch.cos(a)) * K @ K
def room(r, c, a, P, N, one=False):
    """Distance along the surface to the nearest groove, and its number (0 the turned half's rim)."""
    q = Q0 @ rots(r).transpose(1, 2); d = (q @ c[:, :, None])[..., 0]; g0 = (P[None] @ q.transpose(1, 2) - d[:, None]); s0 = (1 - (N[None] @ q.transpose(1, 2)) ** 2).clamp(min=1e-3).sqrt(); inn = g0[..., 0] > 0; M = rots(-q[:, 0] * a[:, None]).transpose(1, 2)
    P2 = torch.where(inn[..., None], P[None] @ M, P[None].expand(len(r), -1, -1)); N2 = torch.where(inn[..., None], N[None] @ M, N[None].expand(len(r), -1, -1)); g = P2 @ q.transpose(1, 2) - d[:, None]; s = (1 - (N2 @ q.transpose(1, 2)) ** 2).clamp(min=1e-3).sqrt()
    return torch.cat([(g0[..., :1].abs() / s0[..., :1]), g[..., 1:].abs() / s[..., 1:]], -1).min(2).values
def solve(off, n=6000, seed=0):
    rng = np.random.default_rng(seed); r = T(Rn.random(n, random_state=seed).as_rotvec()).requires_grad_(); a = T(rng.uniform(.05, 1.05, n)).requires_grad_(); c = T(rng.uniform(-.1, .1, (n, 3)) * off).requires_grad_(bool(off)); o = torch.optim.Adam([r, a] + [c] * off, lr=.03)
    for i in range(500):
        for g in o.param_groups: g['lr'] = .03 * (.02 + .98 * (1 - i / 500))
        x = room(r, c, a, P, N); l = (x / (x + .06)).mean(1); o.zero_grad(); (l.sum() + .02 * (c ** 2).sum()).backward(); o.step()
    k = torch.argsort(l)[:6]; x = room(r, c, a, P, N).detach(); return [(round(l[i].item(), 4), round(x[i].median().item(), 4), round((x[i] < .04).float().mean().item(), 3), r[i].detach().cpu().numpy(), c[i].detach().cpu().numpy(), a[i].item()) for i in k]
def grooves(r, c, a, n=61):
    t = np.linspace(-.97, .97, n); u, v = map(np.ravel, np.meshgrid(t, t)); p = []; m = []
    for f in CUBE: f = np.array(f, float); e = np.roll(f, 1); w = np.cross(f, e); p.append(f + u[:, None] * e + v[:, None] * w); m.append(np.repeat(f[None], len(u), 0))
    p, m = np.concatenate(p), np.concatenate(m); d = room(T(r)[None], T(c)[None], T([a]), T(p), T(m))[0].cpu().numpy(); return p[d < .02], m[d < .02]
def compare(x, y):
    """How far the grooves of x are from those of y at the best of the cube's 48 turns and mirror images: median, and the share within 0.05, both ways."""
    out = []
    for pr in itertools.permutations(range(3)):
        for s in itertools.product((1, -1), repeat=3):
            K = np.zeros((3, 3)); K[range(3), pr] = s; res = []
            for a, b in ((x, y), (y, x)):
                p, m = grooves(*a); k = K if a is x else K.T; d = room(T(b[0])[None], T(b[1])[None], T([b[2]]), T(p @ k.T), T(m @ k.T))[0].cpu().numpy(); res += [np.median(d), (d < .05).mean()]
            out.append((min(res[1], res[3]), round(max(res[0], res[2]), 3), 'turn' if np.linalg.det(K) > 0 else 'mirror'))
    return max(out)
if __name__ == '__main__':
    got = {}
    for off in (0, 1):
        g = solve(off); got['meffert ' + ('shifted' if off else 'centred')] = g[0][3:]
        for q in g[:3]: print('shifted' if off else 'centred', 'loss', q[0], 'median gap', q[1], 'share within .04', q[2], 'turn', np.round(q[3], 3).tolist(), 'centre', np.round(q[4], 3).tolist(), 'pre', round(np.degrees(q[5]), 1), flush=True)
    got['fangcun'] = (np.array([-0.402, -0.873, 0.6905]), np.zeros(3), np.radians(27.7))
    for k, off, e, b in json.load(open('fit-out/remold/gold-search.json')):
        if k in ('gc1', 'gc5', 'gk4'): got[k + (' shifted' if off else ' centred')] = (np.array(b['r']), np.array(b.get('c', [0, 0, 0])), b['a'])
    names = list(got)
    for i, a in enumerate(names):
        for b in names[i + 1:]: q = compare(got[a], got[b]); print(f'{a:17} {b:17} share {q[0]:.2f} median {q[1]} {q[2]}', flush=True)
