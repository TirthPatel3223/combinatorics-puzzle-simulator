"""python plain.py NAME...: boxes with a grid of cuts whose kind is known; only its numbers are fitted (table JOBS)."""
import sys
from fitlib import *; from corners import C
D = math.pi / 180
def rv(axis, deg):
    a = np.array(axis, float); return (a / np.linalg.norm(a) * deg * D).tolist()
def even_cuts(n):
    """n equal inner layers of thickness exp(d0): the cuts of an n-layer axis."""
    k = [i - (n - 2) / 2 for i in range(n - 1)]
    return lambda d, i=0: torch.stack([torch.exp(d[:, i]) * v for v in k], -1)
def cube(n, nd=1):
    if nd == 1: f = even_cuts(n); return lambda d: (f(d), f(d), f(d))
def mirror(n):
    """Inner layers of thickness exp(d0)."""
    return cube(n)
none = lambda d: d[:, :0]
L = math.log
def fisher(ny, nx=4, nz=4):
    """Square footprint at 45 degrees to the cuts, one thickness for all layers."""
    return lambda d: (even_cuts(nx)(d), even_cuts(ny)(d), even_cuts(nz)(d))
def shifted(d):
    """4x4x5 on a 4x4x6 core with the bottom layer left out: level cuts at -1, 0, 1, 2."""
    u = torch.exp(d[:, :1]); k = lambda *v: u * torch.tensor([v], device=dev, dtype=torch.float32)
    return k(-1, 0, 1), k(-1, 0, 1, 2), k(-1, 0, 1)
def outer(n):
    """Inner layers exp(d0), centred."""
    return cube(n)
F = rv((0, 1, 0), 45)
JOBS = {
 'cubestyle-4x4-axis-cube-1': dict(depths=cube(4), nd=1, x=rv((1,1,-1), 60) + [0]*3 + [L(.5)], sharp=1, c0=1),
 'calvins-4x4-fisher-cube-1': dict(depths=cube(4), nd=1, x=F + [0]*3 + [L(.5)], c0=1),
 'lefun-4x4-windmill-cube-1': dict(depths=cube(4), nd=1, x=rv((0,1,0), 30) + [0]*3 + [L(.5)], sharp=1, c0=1),
 'chester-4x4-windmill-ultimate-cube-1': dict(depths=cube(4), nd=1, main=2, nt=4, x=[0]*6 + [L(.45)] + [30*D, -30*D, 30*D, -30*D], c0=1),
 'calvins-4x4-windmill-cube-extreme-1': dict(depths=cube(4), nd=1, main=2, nt=4, x=[0]*6 + [L(.45)] + [30*D, -30*D, -30*D, 30*D], c0=1),
 'chester-4x4-halfish-cube-1': dict(depths=cube(4), nd=1, main=1, nt=4, x=[0]*6 + [L(.5), 0, 45*D, 0, 45*D], c0=1),
 'chester-4x4-halfish-cube-ii-1': dict(depths=cube(4), nd=1, main=1, nt=4, x=[0]*6 + [L(.5), 45*D, 0, 45*D, 0], c0=1),
 'bump-meson-cube-6x6-xu-mod-1': dict(depths=lambda d: (torch.exp(d[:, :1]) * torch.tensor([[-1., 0, 2]], device=dev),) * 3, nd=1, x=[0]*3 + [0, .1, .05] + [L(.26)], norot=1),
 'lee-mirror-4x4x4-cube-1': dict(depths=cube(4), nd=1, x=[0]*3 + [-.2, .1, .1] + [L(.4)], norot=1),
 'lee-mirror-4x4x4-cube-3': dict(depths=cube(4), nd=1, x=[0]*3 + [-.2, .1, .1] + [L(.4)], norot=1),
 'lee-mirror-5x5x5-magnetic-cube-1': dict(depths=cube(5), nd=1, x=[0]*3 + [0, .1, .1] + [L(.35)], norot=1),
 'lee-mirror-7x7-cube-1': dict(depths=cube(7), nd=1, x=[0]*3 + [0, .1, .1] + [L(.25)], norot=1),
 'lee-5x5x5-fisher-cuboid-tiled-1': dict(depths=cube(5), nd=1, x=rv((0,0,1), 45) + [0]*3 + [L(.3)]),
 'calvins-4x4x5-fisher-cuboid-center-shifted-1': dict(depths=shifted, nd=1, x=F + [0, -.25, 0] + [L(.5)], h=(1, 1.25, 1), c0=3),
 'crazybad-4x4x6-fisher-cuboid-1': dict(depths=fisher(6), nd=1, x=F + [0]*3 + [L(.5)], h=(1, 1.5, 1), c0=1),
 'crazybad-4x4x6-fisher-cuboid-1w': dict(depths=fisher(6), nd=1, x=F + [0]*3 + [L(.5)], h=(1, 1.5, 1), c0=1, dark=False),
 'sidgman-2x4x6-fisher-cuboid-1': dict(depths=fisher(6, 4, 2), nd=1, x=F + [0]*3 + [L(.5)], h=(1, 1.5, 1), c0=1),
 'sidgman-2x4x6-fisher-brick-wall-cube-1': dict(depths=fisher(6, 4, 2), nd=1, nt=6, x=[0]*6 + [L(.5)] + [45*D, -45*D]*3, h=(1, 1.5, 1), c0=1),
 'qiyi-sail-5x5-1': dict(depths=cube(5), nd=1, x=[0]*6 + [L(.4)], norot=1, c0=1),
 'qiyi-sail-7x7-1': dict(depths=cube(7), nd=1, x=[0]*6 + [L(.28)], norot=1, c0=1),
 'qiyi-sail-4x4-2': dict(depths=cube(4), nd=1, x=[0]*6 + [L(.5)], norot=1, c0=1, dark=False),
}
class Split(Grid):
    """4x4x4 whose depth is glued in pairs and whose 2x2 face centres are glued: the middle cuts stop at the centres."""
    def dist(s, x, P, N):
        _, c, d, _ = s.split(x); u = torch.exp(d[:, :1])
        q = (P if P.dim() == 3 else P[None]) - c[:, None]; a, b = q[..., 0], q[..., 1]; far = 9.
        off = lambda v, k, n: torch.where(N[None, :, n].abs() > .5, torch.full_like(v, far), (v - k).abs())
        out = torch.minimum(torch.minimum(off(a, u, 0), off(a, -u, 0)), torch.minimum(off(b, u, 1), off(b, -u, 1)))
        out = torch.minimum(out, off(q[..., 2], 0, 2))
        out = torch.minimum(out, torch.where(b.abs() > u, off(a, 0, 0), torch.full_like(a, far)))
        return torch.minimum(out, torch.where(a.abs() > u, off(b, 0, 1), torch.full_like(a, far)))
three = lambda d: (torch.stack([-torch.exp(d[:, 0]), torch.exp(d[:, 0])], -1), 0 * d[:, :1], torch.stack([-torch.exp(d[:, 0]), torch.exp(d[:, 0])], -1))
JOBS['lee-3x3x2-split-mirror-cube-1'] = dict(grid=Split, depths=None, nd=1, x=[0]*3 + [-.05, .0, 0] + [L(.35)], norot=1, h=(1, 1.1, .8), free=(0, 1, 1))
_g = json.load(open(f'{OUT}/lee-ghost-cube-3x3x2-1.json'))['x']
JOBS['lee-ghost-cube-3x3x2-1'] = dict(depths=three, nd=1, nt=2, x=_g, open=1, norot=1, h=(1, 1, 1), free=(0, 1, 1))
for _n in ['qiyi-sail-5x5-1', 'qiyi-sail-7x7-1', 'calvins-4x4-fisher-cube-1', 'chester-4x4-halfish-cube-1']:
    JOBS['free:' + _n] = {**JOBS[_n], 'c0': 0}
JOBS['h:lee-5x5x5-fisher-cuboid-tiled-1'] = {**JOBS['lee-5x5x5-fisher-cuboid-tiled-1'], 'c0': 1, 'h': (1, 1, 1), 'free': (0, 1, 1)}
JOBS['hc:lee-5x5x5-fisher-cuboid-tiled-1'] = {**JOBS['lee-5x5x5-fisher-cuboid-tiled-1'], 'h': (1, 1, 1), 'free': (0, 1, 1)}
def run(key):
    name = key.split(':')[-1]
    j = JOBS[key]; img = load(name); g = even(img, 15 if j.get('sharp') else 13)
    if j.get('sharp'):  # stickerless: the grooves are thin dark lines
        m = img.min(-1); s = cv2.GaussianBlur(img.mean(-1), (0, 0), .7); bh = cv2.morphologyEx(s, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
        g = 1 - np.clip(bh * 6, 0, 1)
    box = Box(img, j.get('h', (1, 1, 1)), 150, gray=g); cam, e = camera(C[name], (box.W, box.H), j.get('h', (1, 1, 1)))
    c0 = j.get('c0', 0)
    hold = (lambda x: 100 * (x[:, 3:6] ** 2).sum(1)) if c0 == 1 else (lambda x: 100 * (x[:, 3] ** 2 + x[:, 5] ** 2)) if c0 == 3 else None
    H = torch.tensor([j['h']], device=dev, dtype=torch.float32) if 'h' in j else None
    if j.get('dark') is False: box.gray = cv2.GaussianBlur(img.min(-1), (0, 0), .6); box.pyr = {}
    grid = j.get('grid', Grid)(j['depths'], j['nd'], j.get('nt', 0), j.get('main', 1))
    x0 = torch.tensor(j['x'], dtype=torch.float32, device=dev)
    best = None; nd = j['nd']
    lock = [0, 1, 2] + ([3, 4, 5] if c0 == 1 else [3, 5] if c0 == 3 else []) + list(range(6 + nd, 6 + nd + j.get('nt', 0)))
    if j.get('open'): lock = None
    signs = [1, -1] if not j.get('norot') else [1]
    for sg in signs:
        for jit in (.04,):
            B = 16; X = x0.repeat(B, 1).clone()
            if j.get('nt'): X[:, -j['nt']:] *= sg
            else: X[:, :3] *= sg
            torch.manual_seed(3); dx = torch.randn_like(X[1:]) * jit; dx[:, lock or []] = 0; X[1:] += dx
            r = descend(box, grid, X, torch.tensor(cam, dtype=torch.float32, device=dev).repeat(B, 1), .02 if j.get('sharp') else .045, 500, (3, .8), (.03, .008), .006, camlr=.003, sample=7000, dark=j.get('dark', True), hold=hold, lock=lock, h=None if H is None else H.repeat(B, 1), free=j.get('free', (0, 1, 0)), edge=.0 if j.get('sharp') else .045)
            b = int(r[3].argmin())
            if best is None or float(r[3][b]) < best[3]: best = (r[0][b:b+1], r[1][b:b+1], float(r[2][b]), float(r[3][b]), r[4][b:b+1] if H is not None else None)
    x, cam, w, l, hb = best; v = x[0].cpu().numpy(); nd = j['nd']
    print(f"== {key}\nloss {l:.3f} w {w:.4f} rot {np.degrees(np.linalg.norm(v[:3])):.2f} about {(v[:3]/np.linalg.norm(v[:3])).round(3)} centre {v[3:6].round(3)} d {(np.exp(v[6:6+nd]) if nd<4 else v[6:6+nd]).round(4)} turns {np.degrees(v[6+nd:]).round(1)} box {None if hb is None else hb.cpu().numpy().round(3)}", flush=True)
    panels(box, grid, x, cam, max(w, .012), size=360, path=f'{OUT}/{key.replace(chr(58), chr(95))}-panels.png', h=hb)
    json.dump({'x': x[0].tolist(), 'cam': cam[0].tolist(), 'w': w, 'loss': l, 'h': None if hb is None else hb[0].tolist()}, open(f'{OUT}/{key.replace(chr(58), chr(95))}.json', 'w'))
if __name__ == '__main__':
    for a in sys.argv[1:] or [k for k, v in JOBS.items() if v]: run(a)
