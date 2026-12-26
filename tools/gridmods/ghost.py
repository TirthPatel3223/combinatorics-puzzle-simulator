"""python ghost.py NAME N [starts]: global search for a ghost cube: tilt, shift, depths and one turn per layer."""
import sys, time
from fitlib import *; from corners import C
name, n = sys.argv[1], int(sys.argv[2].replace('332', '3')); two = sys.argv[2] == '332'; starts = int(sys.argv[3]) if len(sys.argv) > 3 else 30000
torch.manual_seed(int(sys.argv[4]) if len(sys.argv) > 4 else 0)
img = load(name); cam, e = camera(C[name], (img.shape[1], img.shape[0])); print('corner error', e.round(1))
half = n // 2
def depths(d):
    """Inner layers of one thickness d0, the outermost ones reach the box; d1 widens the outer pair of layers."""
    if n % 2: c = [(i + .5) * d[:, 0] for i in range(half)]
    else: c = [i * d[:, 0] for i in range(half)]
    pos = [v for v in c if n % 2 or v is not c[0]]
    a = torch.stack([-v for v in reversed(pos)] + ([] if n % 2 else [0 * d[:, 0]]) + pos, -1)
    return (a, 0 * d[:, :1], a) if two else (a, a, a)
grid = Grid(depths, 1, 2 if two else n)
if two: STEP = .45
box = Box(img, n=110, gray=even(img))
cam0 = torch.tensor(cam, dtype=torch.float32, device=dev)
def rand(b):
    q = torch.randn(b, 4, device=dev); q = q / q.norm(dim=1, keepdim=True); q = q * torch.sign(q[:, :1])
    a = 2 * torch.acos(q[:, 0].clamp(-1, 1)); r = q[:, 1:] / q[:, 1:].norm(dim=1, keepdim=True) * a[:, None]
    c = torch.randn(b, 3, device=dev) * .1
    d = (torch.rand(b, 1, device=dev) * .5 + .75) * ((1.7 if two else 1.25) / n)
    t = torch.randn(b, grid.nt, device=dev) * (.8 if two else .3)
    return torch.cat([r, c, d, t], 1)
t0 = time.time()
top = None; B = 256
with torch.no_grad():
    for k in range(starts // B):
        x = rand(B); rows = torch.randint(0, box.P.shape[0], (3000,), device=dev)
        L = losses(box, grid, x, cam0, .05, 5, .04, True, .05, rows)
        x, L = x[L.argsort()[:24]], L.sort().values[:24]
        top = (x, L) if top is None else (torch.cat([top[0], x]), torch.cat([top[1], L]))
        j = top[1].argsort()[:600]; top = (top[0][j], top[1][j])
print('coarse', top[1][:5].cpu().numpy().round(3), f'{time.time()-t0:.0f}s')
best = None
for k in range(0, len(top[0]), 60):
    x, c, w, L = descend(box, grid, top[0][k:k+60], cam0, .045, 220, (5, 2.5), (.05, .02), .012, camlr=0, sample=2500)
    best = (x, L) if best is None else (torch.cat([best[0], x]), torch.cat([best[1], L]))
j = best[1].argsort()[:40]; print('middle', best[1][j][:12].cpu().numpy().round(3), f'{time.time()-t0:.0f}s')
x, c, w, L = descend(box, grid, best[0][j], cam0.expand(40, 7), .04, 500, (2, .8), (.025, .01), .006, camlr=.0004, sample=6000)
j = L.argsort(); print('fine', L[j][:12].cpu().numpy().round(3), f'{time.time()-t0:.0f}s')
for i in j[:3]:
    print(f'{float(L[i]):.3f} w {float(w[i]):.3f}', x[i].cpu().numpy().round(3))
i = j[:1]; panels(box, grid, x[i], c[i], float(w[i]), path=f'{OUT}/{name}-panels.png')
json.dump({'x': x[i][0].tolist(), 'cam': c[i][0].tolist(), 'w': float(w[i]), 'loss': float(L[i])}, open(f'{OUT}/{name}.json', 'w'))
