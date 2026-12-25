"""Fit camera, cut depths and groove widths of an icosahedral puzzle to one photo, on the graphics card.

  python tools/icosa/fit.py <photo key> ...          photos and models are in models.py

Every pixel's line of sight is met with the solid; near a cut or an edge the pixel shows plastic, elsewhere the
sticker of its face. For given camera and cuts the best sticker and plastic colour of every face follow by least
squares, so no colour is set by hand. Many poses are tried coarsely, the best refined with all parameters free.
Writes fit-out/icosa/<photo>.json and a sheet  photo | outlines | model | photo's stickers against the model's."""
import sys, os, json, math, time
import numpy as np, cv2, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom, models
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'; T = lambda x: torch.tensor(np.asarray(x), dtype=torch.float32, device=DEV)
OUT = 'fit-out/icosa'

def quat_mat(q):
    q = q / q.norm(dim=-1, keepdim=True); w, x, y, z = q.unbind(-1)
    return torch.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(*q.shape[:-1], 3, 3)

def load(key):
    p = models.PHOTOS[key]; img = cv2.imread('dev-assets/icosa26/' + p['file'], cv2.IMREAD_UNCHANGED)
    if img.shape[2] == 4: a = img[..., 3:] / 255.; img = (img[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    if 'crop' in p: x0, y0, x1, y1 = p['crop']; img = img[y0:y1, x0:x1]
    if 'hull' in p:   # corners of the outline marked by hand: everything outside becomes white
        m = np.zeros(img.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(p['hull'])).astype(np.int32)], 1); img = np.where(m[..., None] > 0, img, 255).astype(np.uint8); p = {**p, 'mask': m}
    return p, img

def silhouette(img, p):
    """The puzzle against a plain background: what differs from the border colour, filled."""
    if 'mask' in p: ys, xs = np.nonzero(p['mask']); return p['mask'], (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    if 'box' in p: return None, p['box']
    bg = np.median(np.concatenate([img[:3].reshape(-1, 3), img[-3:].reshape(-1, 3), img[:, :3].reshape(-1, 3), img[:, -3:].reshape(-1, 3)]), 0)
    m = (np.abs(img.astype(int) - bg).max(2) > p.get('bgtol', 14)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + np.argmax(st[1:, 4]); c, _ = cv2.findContours((lab == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros(m.shape, np.uint8); cv2.drawContours(out, [max(c, key=len)], -1, 1, -1); ys, xs = np.nonzero(out)
    return out, (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))

class Scene:
    def __init__(self, model, B=1):
        self.m = model; self.names = list(model.params)
    def dist(self, q, cam, xy, th, px):
        """Per candidate and pixel: hit, face, surface point, distance to the nearest groove line (units), unit per pixel."""
        R = quat_mat(q); cx, cy, s, D, sa, sb = cam.unbind(-1); B = q.shape[0]
        u = (xy[None, :, 0] - cx[:, None]) / s[:, None]; v = -(xy[None, :, 1] - cy[:, None]) / s[:, None]
        d = torch.stack([u + (sa * D)[:, None], v + (sb * D)[:, None], -D[:, None].expand_as(u)], -1); o = torch.stack([-sa * D, -sb * D, D], -1)   # sa, sb: the puzzle off the lens axis
        d = torch.einsum('bji,bpj->bpi', R, d); o = torch.einsum('bji,bj->bi', R, o)   # into the puzzle's frame
        N, H = self.m.shell(th)                          # (B,K,3),(B,K)
        nd = torch.einsum('bpi,bki->bpk', d, N); no = torch.einsum('bi,bki->bk', o, N)[:, None]
        t = (H[:, None] - no) / torch.where(nd.abs() < 1e-9, torch.full_like(nd, 1e-9), nd)
        tin = torch.where(nd < 0, t, torch.full_like(t, -1e9)); tout = torch.where(nd > 0, t, torch.full_like(t, 1e9))
        t0, face = tin.max(-1); t1 = tout.min(-1).values
        P = o[:, None] + d * t0[..., None]; hit = t1 - t0
        nf = torch.gather(N, 1, face[..., None].expand(-1, -1, 3))
        if getattr(self.m, 'dish', None):               # hollow faces: follow the ray through the balls scooped out
            C, Rb = self.m.dish(th); dd = (d * d).sum(-1)[..., None]; oc = o[:, None] - C; od = torch.einsum('bpi,bki->bpk', d, oc); disc = od * od - dd * ((oc * oc).sum(-1) - Rb * Rb)[:, None]; sq = disc.clamp_min(1e-7).sqrt()
            a, b = (-od - sq) / dd, (-od + sq) / dd; t = t0
            for _ in range(4):
                isin = (disc > 0) & (a <= t[..., None] + 1e-5) & (b > t[..., None] + 1e-5); far, k = torch.where(isin, b, torch.full_like(b, -1e9)).max(-1); go = isin.any(-1); t = torch.where(go, far, t); face = torch.where(go, k, face)
            P = o[:, None] + d * t[..., None]; c = torch.gather(C, 1, face[..., None].expand(-1, -1, 3)); nf = (c - P); nf = nf / nf.norm(dim=-1, keepdim=True); hit = torch.minimum(hit, t1 - t)
        cos = -(nf * d).sum(-1) / d.norm(dim=-1)
        return P, face, nf, hit, cos, t0
    def groove(self, P, face, nf, th):
        """Distance along the surface to the nearest cut, and to the nearest edge of the solid."""
        N, H = self.m.shell(th); c = torch.einsum('bpi,bki->bpk', nf, N); gap = H[:, None] - torch.einsum('bpi,bki->bpk', P, N)
        sn = (1 - c * c).clamp_min(1e-6).sqrt(); e = gap / sn; e = torch.where(c > .99999, torch.full_like(e, 9.), e); edge = e.min(-1).values
        if getattr(self.m, 'dish', None):
            C, Rb = self.m.dish(th); v = P[:, :, None] - C[:, None]; l = v.norm(dim=-1); c = -torch.einsum('bpki,bpi->bpk', v, nf) / l; e = (l - Rb[:, None]) / (1 - c * c).clamp_min(1e-4).sqrt(); edge = e.scatter(2, face[..., None], 9.).min(-1).values
        cut = torch.full_like(edge, 9.); void = getattr(self.m, 'void', False); inside = torch.zeros_like(edge)
        for k in self.m.cuts(th):
            A = k['axes']; a = torch.einsum('bpi,bki->bpk', P, A)                    # along every axis
            an = torch.einsum('bpi,bki->bpk', nf, A)
            r2 = (P * P).sum(-1)[..., None]
            if k['kind'] == 'plane':
                h = k['h'][:, None, None]; sd = h - a; f = sd.abs(); g = (1 - an * an).clamp_min(1e-4).sqrt()
            elif k['kind'] == 'sphere':
                c0 = k['c'][:, None, None]; r = k['r'][:, None, None]; rho = (r2 - 2 * a * c0 + c0 * c0).clamp_min(1e-9).sqrt(); sd = rho - r; f = sd.abs()
                gn = ((P * nf).sum(-1)[..., None] - c0 * an) / rho; g = (1 - gn * gn).clamp_min(1e-4).sqrt()
            else:                                        # cone: half angle w, tip at t along the axis
                w = k['w'][:, None, None]; t = k['t'][:, None, None]; rho = (r2 - a * a).clamp_min(1e-9).sqrt(); sd = rho * torch.cos(w) - (a - t) * torch.sin(w); f = sd.abs()
                pn = (P * nf).sum(-1)[..., None]; gn = (pn - a * an) / rho * torch.cos(w) - an * torch.sin(w); g = (1 - gn * gn).clamp_min(1e-4).sqrt()
            f = f / g
            if k.get('where') is not None: f = torch.where(k['where'](P, nf, a), f, torch.full_like(f, 9.))
            cut = torch.minimum(cut, f.min(-1).values)
            if void: inside = inside + (sd < 0).sum(-1)
        if void: cut = torch.where(inside <= 1, torch.zeros_like(cut), cut)   # the middle of a face is an opening
        return cut, edge
    def shade(self, q, cam, xy, th, w, soft):
        P, face, nf, hit, cos, _ = self.dist(q, cam, xy, th, soft)
        cut, edge = self.groove(P, face, nf, th); s = cam[:, 2:3]
        sg = lambda d, m: torch.sigmoid((m - d) * s / soft)
        g = 1 - (1 - sg(cut, w[:, :1])) * (1 - sg(edge, w[:, 1:2])); sil = torch.sigmoid(hit * (cam[:, 3:4]) * s / soft / 2)
        return g, sil, face, cos
    def loss(self, q, cam, xy, th, w, I, soft, bg, plastic=None, full=False, sil_t=None, skip=None):
        g, sil, face, cos = self.shade(q, cam, xy, th, w, soft); K = self.m.shell(th)[0].shape[1]; B, Pn = g.shape
        with torch.no_grad():
            def S(v): return torch.zeros(B, K, device=DEV).scatter_add_(1, face, v * (sil > .5))
            a = S((1 - g) ** 2) + 1e-3; b = S(g * (1 - g)); c = S(g * g)
            b1 = torch.stack([S((1 - g) * I[None, :, k]) for k in range(3)], -1); b2 = torch.stack([S(g * I[None, :, k]) for k in range(3)], -1)
            tot = c.sum(1, keepdim=True); cp = (b2.sum(1) / tot.clamp_min(1e-6)) if plastic is None else plastic.expand(B, 3)   # rough plastic colour of the whole puzzle
            lam = .15 * (a + c) + 1e-3; c2 = c + lam; b22 = b2 + lam[..., None] * cp[:, None]
            det = (a * c2 - b * b).clamp_min(1e-9)
            C1 = (c2[..., None] * b1 - b[..., None] * b22) / det[..., None]; C2 = (a[..., None] * b22 - b[..., None] * b1) / det[..., None]
        c1 = torch.gather(C1, 1, face[..., None].expand(-1, -1, 3)); c2_ = torch.gather(C2, 1, face[..., None].expand(-1, -1, 3))
        col = (1 - g)[..., None] * c1 + g[..., None] * c2_
        if bg is None: r = ((col - I[None]) ** 2).sum(-1) * sil; L = r.mean(-1)
        else: L = (((sil[..., None] * col + (1 - sil[..., None]) * bg) - I[None]) ** 2).sum(-1); L = L.mean(-1) if skip is None else (L * skip[None]).mean(-1)
        if sil_t is not None: L = L + 1.5 * ((sil - sil_t[None]) ** 2).mean(-1)
        if full: return L, dict(g=g, sil=sil, face=face, cos=cos, C1=C1, C2=C2, col=col)
        return L

def small(img, W):
    s = W / max(img.shape[:2]); im = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR); h, w = im.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]; xy = (np.stack([xx.ravel(), yy.ravel()], 1) + .5) / s - .5
    return im, T(im.reshape(-1, 3) / 255.), T(xy), s

def fit(key, verbose=False, seeds=8000, start=None):
    p, img = load(key); model = models.MODELS[p['model']]; sc = Scene(model); mask, box = silhouette(img, p); t0 = time.time()
    plain = mask is not None; bgc = T(np.median(np.concatenate([img[:3].reshape(-1, 3), img[:, :3].reshape(-1, 3)]), 0) / 255.) if plain else None
    names = sc.names; mid = lambda n: sum(model.params[n]) / 2
    th0 = T([mid(n) for n in names])[None] if names else torch.zeros(1, 0, device=DEV)
    x0, y0, x1, y1 = box; R0 = model.radius; ctr = ((x0 + x1) / 2, (y0 + y1) / 2); size = max(x1 - x0, y1 - y0) / 2
    w0 = T([p.get('w', model.w)])
    def data(W):
        im, I, xy, s = small(img, W); st = None
        if plain: st = T(cv2.resize(mask.astype(np.float32), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_AREA).ravel())
        return I, xy, s, st
    if start is None:
        I, xy, s, st = data(40 if plain else 64); g = torch.Generator(device='cpu').manual_seed(1); best = []
        q = torch.randn(seeds, 4, generator=g).to(DEV); q = q / q.norm(dim=1, keepdim=True)
        cam = torch.stack([torch.full((seeds,), ctr[0]), torch.full((seeds,), ctr[1]), size / R0 * (1.02 + .06 * torch.rand(seeds, generator=g)), R0 / (.06 + .32 * torch.rand(seeds, generator=g)), *(.4 * torch.rand(2, seeds, generator=g) - .2)], 1).to(DEV)
        L = []
        n = max(8, int(3e7 / (len(xy) * model.width)))
        with torch.no_grad():
            for i in range(0, seeds, n): b = slice(i, min(i + n, seeds)); m = q[b].shape[0]; L.append(sc.loss(q[b], cam[b], xy, th0.expand(m, -1), w0.expand(m, -1), I, .8 / s, bgc, sil_t=st))
        L = torch.cat(L); top = L.argsort()[:40]; q, cam = q[top], cam[top]
    else: q = T(start['q'])[None]; cam = T((start['cam'] + [0., 0.])[:6])[None]; th0 = T([start['th'].get(n, mid(n)) for n in names])[None] if names else th0; w0 = T(start['w'])[None]
    th = th0.expand(len(q), -1).clone(); w = w0.expand(len(q), -1).clone(); step = T([(model.params[n][1] - model.params[n][0]) / 12 for n in names])[None] if names else None
    stages = [(56, 90, 1.4, 12, 0), (120, 120, 1.0, 3, 1), (240, 120, .8, 1, 1), (min(420, max(img.shape[:2])), 160, .6, 1, 1)]
    if start is not None: stages = stages[2:]
    for W, its, soft, keep, free in stages:
        I, xy, s, st = data(W)
        if W == 120 and names and start is None:   # sweep the proportions at the best poses
            n = 160 if len(names) == 1 else 500 * len(names); u = torch.quasirandom.SobolEngine(len(names), seed=2).draw(n).to(DEV); lo, hi = [T([model.params[a][i] for a in names]) for i in (0, 1)]
            keepq = 6; tt = (lo + u * (hi - lo)).repeat(keepq, 1); ii = torch.arange(keepq, device=DEV).repeat_interleave(n); L = []; m = max(4, int(3e7 / (len(xy) * model.width)))
            with torch.no_grad():
                for i in range(0, len(ii), m): b = slice(i, i + m); L.append(sc.loss(q[ii[b]], cam[ii[b]], xy, tt[b], w[:1].expand(len(ii[b]), -1), I, 1.2 / s, bgc, sil_t=st))
            o = torch.cat(L).argsort()[:16]; q, cam, th, w = q[ii[o]], cam[ii[o]], tt[o], w[:1].expand(16, -1).clone()
        dq = torch.zeros_like(q, requires_grad=True); dc = torch.zeros_like(cam, requires_grad=True); dt = torch.zeros_like(th, requires_grad=True); dw = torch.zeros_like(w, requires_grad=True)
        unitc = torch.stack([torch.ones_like(cam[:, 0]) * 4, torch.ones_like(cam[:, 0]) * 4, cam[:, 2] * .05, cam[:, 3] * .6, torch.full_like(cam[:, 0], .15), torch.full_like(cam[:, 0], .15)], 1)
        opt = torch.optim.Adam([dq, dc, dt, dw], lr=.02 if W < 200 else .008, betas=(.9, .99)); sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, its, eta_min=.0005)
        def cur():
            c = cam + dc * unitc; c = torch.cat([c[:, :3], c[:, 3:4].clamp(2.2 * R0, 40 * R0), c[:, 4:].clamp(-.45, .45)], 1)
            tt = th + dt * step * free * 6 if names else th
            return q + dq, c, tt, (w * torch.exp(dw * 3 * free)).clamp(.008, .3)
        for it in range(its):
            opt.zero_grad(); qq, c, tt, ww = cur(); L = sc.loss(qq, c, xy, tt, ww, I, soft / s, bgc, sil_t=st); reg = 1e-3 * (c[:, 4:] ** 2).sum(1)
            (L + reg).sum().backward(); opt.step(); sch.step()
        with torch.no_grad(): qq, c, tt, ww = cur(); L = sc.loss(qq, c, xy, tt, ww, I, soft / s, bgc, sil_t=st)
        o = L.argsort()[:keep]; q, cam, th, w = [x[o].detach() for x in (qq, c, tt, ww)]; q = q / q.norm(dim=1, keepdim=True)
        if verbose: print(key, W, [round(v, 5) for v in L[o].tolist()][:4], [round(v, 4) for v in th[0].tolist()], [round(v, 4) for v in w[0].tolist()], f'{time.time()-t0:.0f}s', flush=True)
    res = dict(photo=key, model=p['model'], q=q[0].tolist(), cam=cam[0].tolist(), th=dict(zip(names, th[0].tolist())), w=w[0].tolist(), loss=L.min().item())
    res.update(sheet(key, sc, img, res, bgc)); os.makedirs(OUT, exist_ok=True); json.dump(res, open(f'{OUT}/{key}.json', 'w'), indent=1); return res

def dice(a, b): return float(2 * (a & b).sum() / max(1, a.sum() + b.sum()))
def sheet(key, sc, img, r, bgc):
    W = 700; im, I, xy, s = small(img, W); names = sc.names; th = T([r['th'][n] for n in names])[None] if names else torch.zeros(1, 0, device=DEV)
    with torch.no_grad(): L, o = sc.loss(T(r['q'])[None], T(r['cam'])[None], xy, th, T(r['w'])[None], I, .5 / s, bgc, full=True)
    h, w = im.shape[:2]; sh = lambda x: x[0].reshape(h, w, *x.shape[2:]).cpu().numpy(); g, sil, face, cos, col = [sh(o[k]) for k in ('g', 'sil', 'face', 'cos', 'col')]; C1, C2 = o['C1'][0].cpu().numpy(), o['C2'][0].cpu().numpy()
    Y = im / 255.; c1, c2 = C1[face], C2[face]; con = np.linalg.norm(C1 - C2, axis=1)[face]; d = ((Y - c2) * (c1 - c2)).sum(2) / (con ** 2 + 1e-6)
    A = (d > .5) & (sil > .5); Bm = (g < .5) & (sil > .5); see = (cos > .5) & (con > .25) & (sil > .5); ok = (con > .25) & (sil > .5)
    ov = im.copy(); cs, _ = cv2.findContours(Bm.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    ren = (np.where(sil[..., None] > .5, col, 1) * 255).clip(0, 255).astype(np.uint8); df = np.full_like(im, 60); df[ok & A & Bm] = 205; df[ok & A & ~Bm] = (0, 0, 255); df[ok & Bm & ~A] = (255, 120, 0)
    cv2.imwrite(f'{OUT}/{key}.png', np.hstack([im, ov, ren, df])); return dict(dice=round(dice(A & see, Bm & see), 3), all=round(dice(A & ok, Bm & ok), 3))
if __name__ == '__main__':
    keys = [k for a in sys.argv[1:] if a[0] != '-' for k in models.PHOTOS if k == a or models.PHOTOS[k]['model'] == a]
    if '--alt' in sys.argv:   # the same photos with another cut family
        alt = sys.argv[sys.argv.index('--alt') + 1]; keys = [k for k in keys]
        for k in keys: models.PHOTOS[k + '~' + alt] = dict(models.PHOTOS[k], model=alt)
        keys = [k + '~' + alt for k in keys]
    for k in keys:
        if '--new' in sys.argv and os.path.exists(f'{OUT}/{k}.json'): continue
        r = fit(k, '-v' in sys.argv); print(f"{k:14} loss {r['loss']:.5f} dice {r['dice']:.3f} all {r['all']:.3f} D {r['cam'][3]:.1f} off {r['cam'][4]:.2f} {r['cam'][5]:.2f} w " + ' '.join(f'{x:.4f}' for x in r['w']) + ' | ' + ' '.join(f'{n}={v:.4f}' for n, v in r['th'].items()), flush=True)
