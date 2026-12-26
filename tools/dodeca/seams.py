"""Cut sizes of stickerless puzzles, whose cuts are only thin dark seams.
  python tools/dodeca/seams.py <spec> <photo> [x0 y0 x1 y1]
The camera comes from the outline and the colours of the faces alone; every face seen is laid flat, thin dark lines are
brought out, and the cut sizes are searched for which the curves run along the most of them."""
import sys, os, json, numpy as np, cv2, torch, itertools, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import fit, load
from flat import project, axes
from model import *
from specs import SPECS
KIND = {'plane': plane, 'ball': ball, 'cone': cone, 'knob': knob}
S, HALF = 420, .84
def flats(r, k=3):
    im = load(r['photo'], r['box']); g = (torch.arange(S, device=DEV) + .5) / S * 2 - 1; y, x = torch.meshgrid(-g * HALF, g * HALF, indexing='ij'); _, eye = project(r['cam'], F); order = torch.argsort(-(F @ eye)); out = []
    for f in order[:k].tolist():
        u, a = axes(F[f]); P = F[f] + x.reshape(-1, 1) * u + y.reshape(-1, 1) * a; q, _ = project(r['cam'], P); m = ((q + 1) / 2 * im.shape[0] - .5).reshape(S, S, 2).cpu().numpy().astype(np.float32); pic = cv2.remap(im, m[..., 0], m[..., 1], cv2.INTER_CUBIC)
        room = 1 - (P @ F.T); room[:, f] = 9; ok = room.min(-1).values > .05
        L = cv2.cvtColor(pic, cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32); hat = cv2.GaussianBlur(cv2.morphologyEx(L, cv2.MORPH_CLOSE, np.ones((13, 13))) - L, (0, 0), 1); hat = np.minimum(hat / max(8., np.percentile(hat[ok.reshape(S, S).cpu().numpy()], 96)), 1.5)
        out.append((f, P, ok, T(hat.reshape(-1).tolist()), pic))
    return out
def dist(spec, par, P, f):
    g = torch.full((par.shape[0], P.shape[0]), 9., device=DEV)
    for kind, A, pp in spec['cuts'](par):
        v, gr = KIND[kind](P[None].expand(par.shape[0], -1, -1), A, *pp); gt = gr - (gr * F[f]).sum(-1, keepdim=True) * F[f]; g = torch.minimum(g, (v.abs() / gt.norm(dim=-1).clamp(min=.12)).min(-1).values)
    return g
def score(spec, par, faces, w, N=9000):
    s = 0; n = 0
    for f, P, ok, hat, _ in faces:
        i = torch.nonzero(ok)[:, 0]; i = i[torch.randperm(len(i), device=DEV)[:N]]; P = P[i]; hat = hat[i]; ok = slice(None)
        # on the line dark, beside it not
        d = dist(spec, par, P[ok], f); on = torch.exp(-(d / w) ** 2); side = torch.exp(-((d - 3 * w) / w) ** 2); s = s + (on * hat[ok]).sum(1) / (on.sum(1) + 1) - .5 * (side * hat[ok]).sum(1) / (side.sum(1) + 1); n += 1
        s = s + .6 * (on * hat[ok]).sum(1) / hat[ok].sum()
    return s / n
def seams(name, path, box=None):
    t0 = time.time(); torch.set_grad_enabled(True); r = fit('none', path, box, quiet=True); spec = SPECS[name](); faces = flats(r); nb = len(spec['names']) - 2; lo, hi = T(spec['lo'])[:nb], T(spec['hi'])[:nb]; torch.manual_seed(2)
    torch.set_grad_enabled(False); tail = torch.tensor([.02, .02], device=DEV); par = lo + torch.rand(1500, nb, device=DEV) * (hi - lo); best = None
    for w, spread, n in ((.022, .12, 1500), (.014, .05, 600), (.009, .02, 500), (.007, .007, 400)):
        s = torch.cat([score(spec, torch.cat([p, tail.expand(len(p), 2)], 1), faces, w) for p in par.split(24)]); k = torch.argsort(-s)[:8]; best = (float(s[k[0]]), par[k[0]]); par = torch.cat([par[k], (par[k].repeat_interleave(n // 8, 0) + torch.randn(n // 8 * 8, nb, device=DEV) * spread * (hi - lo)).clamp(lo, hi)])
    s = torch.cat([score(spec, torch.cat([p, tail.expand(len(p), 2)], 1), faces, .007, 40000) for p in par[:200].split(8)]); k = int(torch.argmax(s)); p = torch.cat([par[k], tail]); pics = []
    for f, P, ok, hat, pic in faces:
        d = dist(spec, p[None], P, f)[0].reshape(S, S).cpu().numpy(); o = pic.copy(); o[(d < .004) & ok.reshape(S, S).cpu().numpy()] = (255, 0, 255); pics.append(np.vstack([pic, o]))
    tag = f"seams-{name}-{os.path.basename(os.path.dirname(path))}-{os.path.splitext(os.path.basename(path))[0]}"; cv2.imwrite(f'fit-out/dodeca/{tag}.png', np.hstack(pics)); res = {k: round(float(p[i]), 4) for i, k in enumerate(spec['names'][:nb])}; json.dump(dict(res, score=float(s.max()), cam=r['cam'], photo=path, box=box), open(f'fit-out/dodeca/{tag}.json', 'w')); print(tag, round(float(s.max()), 4), res, f'{time.time() - t0:.0f}s', flush=True)
if __name__ == '__main__':
    D = 'dev-assets/dodeca27/'
    for l in (sys.stdin if len(sys.argv) < 2 else [' '.join(sys.argv[1:])]):
        a = l.split()
        if len(a) > 1:
            try: seams(a[0], D + a[1], [float(x) for x in a[2:6]] or None)
            except Exception as e: print(l.strip(), 'FAILED', repr(e)[:300], flush=True)
