"""python ghoststep.py NAME N: as ghost.py, with every layer turned by the same step more than the one below it."""
import sys, time
sys.argv = sys.argv[:3]
from fitlib import *; from corners import C
import ghost2 as G
name, n = sys.argv[1], int(sys.argv[2])
class Step(Grid):
    def dist(s, x, P, N):
        k = torch.arange(n, device=dev) - (n - 1) / 2
        return super().dist(torch.cat([x[:, :6 + G.nd], x[:, 6 + G.nd, None] + x[:, 7 + G.nd, None] * k], 1), P, N)
grid = Step(G.depths, G.nd, n); box = Box(load(name), n=130, gray=even(load(name))); im = box
cam, _ = camera(C[name], (box.W, box.H)); cam0 = torch.tensor(cam, dtype=torch.float32, device=dev)
torch.manual_seed(1)
def rand(b):
    q = torch.randn(b, 4, device=dev); q = q / q.norm(dim=1, keepdim=True); q = q * torch.sign(q[:, :1])
    a = 2 * torch.acos(q[:, 0].clamp(-1, 1)); r = q[:, 1:] / q[:, 1:].norm(dim=1, keepdim=True) * a[:, None]
    u = (torch.rand(b, 1, device=dev) * .5 + .8) * (1.2 / n)
    pos = torch.stack([(i + .5 if n % 2 else i + 1) * u[:, 0] for i in range(G.nd)], 1)
    return torch.cat([r, torch.randn(b, 3, device=dev) * .1, torch.log(pos), torch.zeros(b, 1, device=dev), (torch.rand(b, 1, device=dev) - .5) * 1.], 1)
top = None; t0 = time.time()
with torch.no_grad():
    for k in range(1200):
        x = rand(256); rows = torch.randint(0, box.P.shape[0], (3000,), device=dev)
        L = losses(box, grid, x, cam0, .04, 4, .03, True, .04, rows); j = L.argsort()[:24]
        top = (x[j], L[j]) if top is None else (torch.cat([top[0], x[j]]), torch.cat([top[1], L[j]])); j = top[1].argsort()[:900]; top = (top[0][j], top[1][j])
best = None
for k in range(0, 900, 60):
    x, c, w, L = descend(box, grid, top[0][k:k+60], cam0, .035, 220, (4, 2), (.04, .015), .01, camlr=0, sample=2500, edge=.03)
    best = (x, L) if best is None else (torch.cat([best[0], x]), torch.cat([best[1], L]))
j = best[1].argsort()[:40]; print('middle', best[1][j][:8].cpu().numpy().round(3))
x, c, w, L = descend(box, grid, best[0][j], cam0.expand(40, 7), .03, 600, (1.5, .7), (.015, .007), .005, camlr=.0004, sample=8000, edge=.03)
j = L.argsort(); print('fine', L[j][:8].cpu().numpy().round(3), f'{time.time()-t0:.0f}s'); i = int(j[0])
v = x[i]; k = torch.arange(n, device=dev) - (n - 1) / 2; full = torch.cat([v[:6 + G.nd], v[6 + G.nd] + v[7 + G.nd] * k])
print('step', math.degrees(float(v[7 + G.nd])), 'depths', torch.exp(v[6:6 + G.nd]).cpu().numpy().round(4), 'centre', v[3:6].cpu().numpy().round(3))
json.dump({'x': full.tolist(), 'cam': c[i].tolist(), 'w': float(w[i]), 'loss': float(L[i]), 'depths': 1}, open(f'{OUT}/{name}.json', 'w'))
