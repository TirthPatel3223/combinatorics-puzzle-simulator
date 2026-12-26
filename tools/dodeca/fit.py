"""Fits the camera and the free sizes of a puzzle to one photo, with no hand-picked points.
  python tools/dodeca/fit.py <spec> <photo> [x0 y0 x1 y1]        (crop in fractions of the photo)
Every pixel's ray is met with the solid; what is seen there is a sticker of its face, or black where a cut or an edge of
the solid runs closer than the border. The colours are read off the photo, so only shapes count. Many starting views run
side by side on the graphics card, the picture gets sharper from stage to stage. -> fit-out/dodeca/<spec>-<photo>.png/.json"""
import sys, json, os, math, time, torch, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import *
from specs import SPECS
OUT = 'fit-out/dodeca'
def load(path, box=None):
    im = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)
    if im.ndim == 3 and im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    H, W = im.shape[:2]
    if box: im = im[int(box[1] * H):int(box[3] * H), int(box[0] * W):int(box[2] * W)]
    H, W = im.shape[:2]; S = max(H, W); sq = np.full((S, S, 3), 255, np.uint8); y, x = (S - H) // 2, (S - W) // 2; sq[:] = np.median(im[:3].reshape(-1, 3), 0); sq[y:y + H, x:x + W] = im; return sq
def rotm(q):
    q = q / q.norm(dim=-1, keepdim=True); w, x, y, z = q.unbind(-1)
    return torch.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).view(-1, 3, 3)
def rays(cam, uv):
    """cam: q(4) tx ty logscale persp sx sy. Eye at distance 1/persp along z; sx, sy = how far the puzzle stands off the photo's axis."""
    R = rotm(cam[:, :4]); s = torch.exp(cam[:, 6]); p = cam[:, 7].abs().clamp(.02, .45)
    x = (uv[None, :, 0] - cam[:, 4, None]) / s[:, None]; y = -(uv[None, :, 1] - cam[:, 5, None]) / s[:, None]; D = 1 / p[:, None]
    eye = torch.stack([-cam[:, 8, None] * D, -cam[:, 9, None] * D, D], -1).expand(-1, uv.shape[0], 3); at = torch.stack([x, y, torch.zeros_like(x)], -1); d = at - eye; d = d / d.norm(dim=-1, keepdim=True)
    return torch.einsum('bji,bpj->bpi', R, eye), torch.einsum('bji,bpj->bpi', R, d)
def shade(spec, par, cam, uv, soft):
    """-> face index, sticker share w, solid share s, groove distance; all (B, pixels)."""
    o, d = rays(cam, uv); B = cam.shape[0]
    if spec.get('ball'):
        b = (o * d).sum(-1); c = (o * o).sum(-1) - 1; near = c - b * b; disc = b * b - c; t = -b - torch.sqrt(disc.clamp(min=1e-6)); P = o + t[..., None] * d; N = P; hit = disc.detach() > 0
        mis = torch.sqrt((c + 1 - b * b).clamp(min=1e-9)); s = torch.sigmoid((1 - mis) / soft); face = spec['face'](P.detach()); edge = spec['rim'](P) if 'rim' in spec else torch.full_like(t, 9)
    else:
        if 'domes' in spec:   # faces that are parts of balls: middles C, radii r (0 = flat)
            n, h, r = spec['domes'](par); C = n * (h - r)[..., None]; nd = torch.einsum('bpi,bfi->bpf', d, n); no = h[:, None] - torch.einsum('bpi,bfi->bpf', o, n); t = no / torch.where(nd.abs() < 1e-6, torch.full_like(nd, 1e-6), nd)
            q = o[:, :, None] - C[:, None]; bb = (q * d[:, :, None]).sum(-1); cc = (q * q).sum(-1) - (r * r)[:, None]; disc = bb * bb - cc; sq = torch.sqrt(disc.clamp(min=1e-6)); rd = (r > 0)[:, None].expand_as(t)
            t_in = torch.where(rd, torch.where(disc > 0, -bb - sq, torch.full_like(t, 1e3)), torch.where(nd < 0, t, torch.full_like(t, -1e3))); t_out = torch.where(rd, torch.where(disc > 0, -bb + sq, -bb), torch.where(nd > 0, t, torch.full_like(t, 1e3)))
            tn, face = t_in.clamp(max=20).max(-1); tf = t_out.min(-1).values
            def outside(m): return torch.where(rd, (m[:, :, None] - C[:, None]).norm(dim=-1) - r[:, None], torch.einsum('bpi,bfi->bpf', m, n) - h[:, None])
            mid = -(o * d).sum(-1); m = o + torch.where(tn < tf, (tn + tf) / 2, mid)[..., None] * d; out = outside(m).max(-1).values; s = torch.sigmoid(-out / soft); P = o + tn[..., None] * d
            full = torch.where(rd[..., None], (P[:, :, None] - C[:, None]) / r.clamp(min=1e-3)[:, None, :, None], n[:, None].expand(-1, P.shape[1], -1, -1)); N = torch.gather(full, 2, face[..., None, None].expand(-1, -1, 1, 3))[:, :, 0]; v = -outside(P); cosn = (N[:, :, None] * full).sum(-1); v = v / torch.sqrt((1 - cosn ** 2).clamp(min=1e-4)); v = v.masked_fill(torch.nn.functional.one_hot(face, n.shape[1]).bool(), 9.); edge = v.min(-1).values
        else:
            n, h = spec['solid'](par); nd = torch.einsum('bpi,bfi->bpf', d, n); no = h[:, None] - torch.einsum('bpi,bfi->bpf', o, n); t = no / torch.where(nd.abs() < 1e-6, torch.full_like(nd, 1e-6), nd)
            tn, face = torch.where(nd < 0, t, torch.full_like(t, -1e3)).max(-1); tf = torch.where(nd > 0, t, torch.full_like(t, 1e3)).min(-1).values
            # soft outline: how far the ray's middle point lies outside or inside the solid
            m = o + ((tn + tf) / 2)[..., None] * d; out = (torch.einsum('bpi,bfi->bpf', m, n) - h[:, None]).max(-1).values; s = torch.sigmoid(-out / soft); P = o + tn[..., None] * d
            N = torch.gather(n, 1, face[..., None].expand(-1, -1, 3)); v = h[:, None] - torch.einsum('bpi,bfi->bpf', P, n); cosn = torch.einsum('bpi,bfi->bpf', N, n); sn = torch.sqrt((1 - cosn ** 2).clamp(min=1e-4)); v = v / sn; v = v.masked_fill(torch.nn.functional.one_hot(face, n.shape[1]).bool(), 9.); edge = v.min(-1).values
    g = torch.full_like(edge, 9.)
    for kind, A, pp in spec['cuts'](par):
        val, gr = {'plane': plane, 'ball': ball, 'cone': cone, 'knob': knob}[kind](P, A, *pp); slope = (gr - (gr * N[:, :, None]).sum(-1, keepdim=True) * N[:, :, None]).norm(dim=-1).clamp(min=.05); dist = val.abs() / slope
        if 'mask' in spec: dist = spec['mask'](kind, dist, P, par, face)
        g = torch.minimum(g, dist.min(-1).values)
    bw = par[:, spec['i']['border']].abs()[:, None]; rw = par[:, spec['i']['rim']].abs()[:, None]; px = soft
    w = torch.sigmoid((g - bw) / px * 2) * torch.sigmoid((edge - rw) / px * 2)
    return face, w, s, torch.minimum(g - bw, edge - rw)
def predict(spec, par, cam, uv, img, soft, ret=False):
    face, w, s, g = shade(spec, par, cam, uv, soft); B = cam.shape[0]; K = spec['faces']; I = img[None].expand(B, -1, -1); one = torch.nn.functional.one_hot(face, K).float() * (w * s)[..., None]
    col = torch.einsum('bpk,bpc->bkc', one, I) / (one.sum(1)[..., None] + 1e-3); bw = (1 - w) * s; body = (bw[..., None] * I).sum(1) / (bw.sum(1, keepdim=True) + 1e-3); bg = ((1 - s)[..., None] * I).sum(1) / ((1 - s).sum(1, keepdim=True) + 1e-3)
    pred = torch.einsum('bpk,bkc->bpc', one, col) + bw[..., None] * body[:, None] + (1 - s)[..., None] * bg[:, None]; e = ((pred - I) ** 2).sum(-1); e = torch.sqrt(e + 1e-3).mean(1)
    return (e, pred, face, w, s, g) if ret else e
def pyr(im, n):
    k = im.shape[0] / n; b = cv2.GaussianBlur(im, (0, 0), k * .55) if k > 1.2 else im; b = cv2.resize(b, (n, n), interpolation=cv2.INTER_AREA); u = (np.arange(n) + .5) / n * 2 - 1; uv = np.stack(np.meshgrid(u, u), -1).reshape(-1, 2); return T((b.reshape(-1, 3) / 255.).tolist()), T(uv.tolist())
def optimise(spec, par, cam, im, n, soft, steps, lr, free=True, keep=None, some=None):
    img, uv = pyr(im, n); img0, uv0 = img, uv; near = (uv - cam[0, 4:6]).abs().max(-1).values < 1.12 * torch.exp(cam[0, 6]) * spec['R']; img0, uv0 = img0[near], uv0[near]; img, uv = img0, uv0; cam = cam.clone().requires_grad_(True); par = par.clone().requires_grad_(True); st = T(spec['step'])
    o = torch.optim.Adam([{'params': [cam], 'lr': lr}, {'params': [par], 'lr': lr * .4}], betas=(.8, .98)); lo, hi = T(spec['lo']), T(spec['hi'])
    for i in range(steps):
        for g, b in zip(o.param_groups, (1, .4)): g['lr'] = lr * b * (.1 + .9 * (1 - i / steps))
        if some and len(uv0) > some: j = torch.randint(len(uv0), (some,), device=DEV); img, uv = img0[j], uv0[j]
        o.zero_grad(); e = predict(spec, par, cam, uv, img, soft); e.sum().backward(); par.grad = par.grad if free else torch.zeros_like(par)
        cam.grad = torch.nan_to_num(cam.grad); par.grad = torch.nan_to_num(par.grad) * st; o.step()
        with torch.no_grad(): par.copy_(torch.minimum(torch.maximum(par, lo), hi)); cam[:, :4] /= cam[:, :4].norm(dim=-1, keepdim=True)
    with torch.no_grad(): j = torch.randperm(len(uv0), device=DEV)[:9000]; e = predict(spec, par, cam, uv0[j], img0[j], soft); r = torch.argsort(e)[:keep or len(e)]
    return par.detach()[r], cam.detach()[r], e[r]
def fit(name, path, box=None, seeds=360, quiet=False, start=None, size=300):
    spec = SPECS[name](); im = load(path, box); torch.manual_seed(1); t0 = time.time(); p0 = T(spec['init'])[None]
    known_sizes = os.environ.get('SIZES')   # sizes from another photo's fit: only the view is searched at first
    if known_sizes: p0 = T(json.load(open(known_sizes))['par'])[None]
    # rough outline: everything unlike the background
    bg = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), 0); m = (np.abs(im.astype(int) - bg).sum(-1) > 45).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); ys, xs = np.nonzero(m); S = im.shape[0]
    cx, cy, ext = ((xs.min() + xs.max()) / S - 1), ((ys.min() + ys.max()) / S - 1), max(np.ptp(xs), np.ptp(ys)) / S
    if start is None:
        q = torch.randn(seeds, 4, device=DEV); q = q / q.norm(dim=-1, keepdim=True); cam = torch.zeros(seeds, 10, device=DEV); cam[:, :4] = q; cam[:, 4], cam[:, 5] = cx, cy; cam[:, 6] = math.log(ext / spec['R']); cam[:, 7] = .14; par = p0.expand(seeds, -1).clone()
        lo, hi = T(spec['lo']), T(spec['hi']); nb = len(spec['names']) - 2
        def spread(n):
            r = p0.expand(n, -1).clone()
            if known_sizes: return r
            u = torch.rand(n, nb, device=DEV); r[:, :nb] = lo[:nb] + u * (hi - lo)[:nb]; return r
        known = f"{OUT}/cam-{spec.get('shape', 'dodeca')}-{os.path.basename(os.path.dirname(path))}-{os.path.splitext(os.path.basename(path))[0]}.json"
        if os.path.exists(known) and not known_sizes: cam = T(json.load(open(known)))[None]
        else: par, cam, e = optimise(spec, spread(seeds), cam, im, 40, .05, 45, .03, False, 90)
        # different views only, each with many sizes
        keep = []
        for j in range(len(cam)):
            if all(1 - (cam[j, :4] * cam[k, :4]).sum().abs() > 4e-4 for k in keep): keep.append(j)
            if len(keep) == 12: break
        cam = cam[keep].repeat_interleave(16 if len(keep) > 1 else 48, 0); par, cam, e = optimise(spec, spread(len(cam)), cam, im, 72, .025, 60, .012, True, 24, 1500); par, cam, e = optimise(spec, par, cam, im, 130, .014, 80, .007, True, 3, 4000)
    else: par, cam = T(start['par'])[None], T(start['cam'])[None]
    par, cam, e = optimise(spec, par, cam, im, min(size, S), .008, 110, .003, True, 1, 16000)
    if start is None: json.dump(cam[0].tolist(), open(known, 'w'))
    names = spec['names']; res = dict(spec=name, photo=path, box=box, loss=round(float(e[0]), 5), **{k: round(float(par[0, i]), 4) for i, k in enumerate(names)}, par=par[0].tolist(), cam=cam[0].tolist())
    n = 640; img, uv = pyr(im, n); parts = []
    with torch.no_grad():
        for a in range(0, n * n, 60000):
            _, pred, face, w, s, g = predict(spec, par, cam, uv[a:a + 60000], img[a:a + 60000], .004, True); parts.append((pred[0], (g[0].abs() < .006) & (s[0] > .5)))
    pred = torch.cat([p[0] for p in parts]).cpu().numpy().reshape(n, n, 3) * 255; line = torch.cat([p[1] for p in parts]).cpu().numpy().reshape(n, n); real = cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA); ov = real.copy(); ov[line] = (255, 0, 255)
    tag = f"{name}-{os.path.splitext(os.path.basename(path))[0]}" + ('' if 'photos' not in path else '-s'); os.makedirs(OUT, exist_ok=True); cv2.imwrite(f'{OUT}/{tag}.png', np.hstack([real, ov, pred.clip(0, 255).astype(np.uint8)])); json.dump(res, open(f'{OUT}/{tag}.json', 'w'))
    if not quiet: print(tag, 'loss', res['loss'], {k: res[k] for k in names}, 'persp', round(res['cam'][7], 3), f'{time.time() - t0:.0f}s', flush=True)
    return res
if __name__ == '__main__':
    a = sys.argv[1:]; b = [float(x) for x in a[2:6]] or None; fit(a[0], a[1], b)
