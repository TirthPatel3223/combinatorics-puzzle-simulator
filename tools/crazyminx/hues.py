"""python tools/crazyminx/hues.py <fit json> ...: colour at the middle of every face a fitted photo shows (median of a small disc)."""
import sys, os, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dodeca'))
import numpy as np
from fit import load
from flat import project, axes
from model import *
for f in sys.argv[1:]:
    r = json.load(open(f)); im = load(r['photo'], r['box']); S = im.shape[0]; _, eye = project(r['cam'], F); out = []
    for i in torch.argsort(-(F @ eye))[:6].tolist():
        u, a = axes(F[i]); g = torch.linspace(-.2, .2, 15, device=DEV); y, x = torch.meshgrid(g, g, indexing='ij'); q, _ = project(r['cam'], F[i] + x.reshape(-1, 1) * u + y.reshape(-1, 1) * a); q = (((q + 1) / 2) * S).long().cpu().numpy(); ok = ((q >= 0) & (q < S)).all(1); c = im[q[ok, 1], q[ok, 0]]; c = c[np.argsort(c.sum(1))[len(c) // 3:]]; b, gg, rr = np.median(c, 0).astype(int); out.append(f'{rr:02x}{gg:02x}{b:02x}')
    print(os.path.basename(f)[:-5], *out)
