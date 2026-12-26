"""python ghost2.py NAME N: refines ghost.py's result: scans every layer's turn, frees the outer cut depth."""
import sys, time
from fitlib import *
name, n = sys.argv[1], int(sys.argv[2].replace('332', '3')); half = n // 2; two = sys.argv[2] == '332'; nt = 2 if two else n
nd = max(1, half - (0 if n % 2 else 1)) # one position per cut on a side of the middle
def depths(d):
    pos = [torch.exp(d[:, i]) for i in range(nd)]
    a = torch.stack([-v for v in reversed(pos)] + ([] if n % 2 else [0 * d[:, 0]]) + pos, -1)
    return (a, 0 * d[:, :1], a) if two else (a, a, a)
grid = Grid(depths, nd, nt)
if __name__ == '__main__':
    j = json.load(open(f'{OUT}/{name}.json')); img = load(name); box = Box(img, n=150, gray=even(img))
    x = torch.tensor(j['x'], device=dev)[None]; cam = torch.tensor(j['cam'], device=dev)[None]; w = torch.tensor([[j['w']]], device=dev)
    if 'depths' not in j:
        d0 = x[0, 6]; first = [(i + .5) * d0 if n % 2 else (i + 1) * d0 for i in range(nd)]
        x = torch.cat([x[:, :6], torch.log(torch.stack(first))[None], x[:, 7:]], 1)
    best = 9
    for it in range(4):
        for k in range(nt):
            m = 91; X = x.repeat(m, 1); X[:, 6 + nd + k] = torch.linspace(-math.pi / 4, math.pi / 4, m, device=dev)
            with torch.no_grad(): L = losses(box, grid, X, cam[0], w[0], 1, .012, True, .04)
            i = L.argsort()[:6]; X2, c2, w2, L2 = descend(box, grid, X[i], cam.repeat(6, 1), float(w), 150, (1.5, .8), (.02, .01), .004, camlr=.0005, sample=9000, edge=.04)
            b = int(L2.argmin())
            if float(L2[b]) < best - 1e-4: best, x, cam, w = float(L2[b]), X2[b:b+1], c2[b:b+1], w2[b:b+1]
        print(it, f'{best:.4f}', flush=True)
    x, cam, w, L = descend(box, grid, x, cam, float(w), 600, (.8, .5), (.01, .007), .003, camlr=.0004, edge=.04)
    v = x[0].cpu().numpy(); R = rodrigues(x[0, :3]).cpu().numpy()
    print(f'loss {float(L):.4f} w {float(w):.4f}\nR\n', R.round(3), '\ncentre', v[3:6].round(4), 'depths', np.exp(v[6:6+nd]).round(4), 'turns', np.degrees(v[6+nd:]).round(1), 'f', math.exp(float(cam[0, 6])))
    panels(box, grid, x, cam, float(w), size=460, path=f'{OUT}/{name}-panels.png')
    json.dump({'x': x[0].tolist(), 'cam': cam[0].tolist(), 'w': float(w), 'loss': float(L), 'depths': 1}, open(f'{OUT}/{name}.json', 'w'))
