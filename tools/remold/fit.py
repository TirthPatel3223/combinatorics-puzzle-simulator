"""Fits a puzzle's measurements, its cameras and its colours to photos, by drawing it and following the gradient (PyTorch).

A puzzle is a dict, as in src/remold/spec.ts:
  body    surfaces; the puzzle is inside all of them. Each may name its colour group: ('plane', n, d), ...
  notches lists of surfaces; what is inside all surfaces of one list is taken away
  cuts    surfaces between pieces
  pre     turns made before the body was shaped: (axis, angle, [(cut, side), ...]) in the order they were made
  scores  surfaces that only part stickers: (surface, border or None)
  void    from the cuts' signs (cuts, N; true beyond a cut, outside it) which points lie in cells without a piece
Surfaces: ('plane', n, d)  ('ball', c, r)  ('cyl', q, a, r)  ('cone', q, a, w)  ('twist', n, d, k, s): the plane n.p = d turned about y by k*y + s.
Every number may be a tensor. A camera is (rotation vector, x, y, distance, log focal length); the photo is 2 wide or high."""
import math, os, sys, json, numpy as np, cv2, torch
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'
T = lambda v: v if torch.is_tensor(v) else torch.tensor(np.asarray(v, dtype=np.float32), device=DEV)
def vec(v): return v if torch.is_tensor(v) else torch.stack([T(x) for x in v]) if any(torch.is_tensor(x) for x in v) else T(v)
def unit(v): v = vec(v); return v / v.norm()
def rot(v):
    """Rotation matrix of a rotation vector."""
    v = vec(v); a = (v * v).sum().add(1e-12).sqrt(); x, y, z = (v / a).unbind(); c, s = torch.cos(a), torch.sin(a); t = 1 - c
    return torch.stack([t*x*x+c, t*x*y-s*z, t*x*z+s*y, t*x*y+s*z, t*y*y+c, t*y*z-s*x, t*x*z-s*y, t*y*z+s*x, t*z*z+c]).reshape(3, 3)
def about(axis, angle): return rot(unit(axis) * T(angle))
def curve(L, V, l):
    """Smooth curve through points, straight beyond its ends; its value and slope at l."""
    n = len(L); D = (V[1:] - V[:-1]) / (L[1:] - L[:-1]); M = torch.cat([D[:1], (D[1:] + D[:-1]) / 2, D[-1:]]); i = (torch.searchsorted(L, l.detach().contiguous()) - 1).clamp(0, n - 2); w = L[i + 1] - L[i]; t = (l - L[i]) / w; u = t.clamp(0, 1)
    v = (2*u**3 - 3*u**2 + 1) * V[i] + (u**3 - 2*u**2 + u) * w * M[i] + (3*u**2 - 2*u**3) * V[i+1] + (u**3 - u**2) * w * M[i+1]; g = ((6*u*u - 6*u) * V[i] / w + (3*u*u - 4*u + 1) * M[i] + (6*u - 6*u*u) * V[i+1] / w + (3*u*u - 2*u) * M[i+1])
    return v + (l - L[i] - u * w) * g.detach() * 1., g
def gap(s, p):
    """Signed distance (negative inside) and unit normal at points (N, 3)."""
    k = s[0]
    if k == 'plane': n = vec(s[1]); return p @ n - s[2], n.expand(p.shape)
    if k == 'ball': v = p - vec(s[1]); l = v.norm(dim=1) + 1e-9; return l - s[2], v / l[:, None]
    if k == 'twist':
        n, d, a, b = vec(s[1]), T(s[2]), T(s[3]), T(s[4]); t = a * p[:, 1] + b; c, z = torch.cos(t), torch.sin(t)
        m = torch.stack([c * n[0] + z * n[2], torch.zeros_like(c), -z * n[0] + c * n[2]], 1); dm = torch.stack([-z * n[0] + c * n[2], torch.zeros_like(c), -c * n[0] - z * n[2]], 1)
        g = m + torch.stack([torch.zeros_like(c), a * (dm * p).sum(1), torch.zeros_like(c)], 1); l = g.norm(dim=1); return ((m * p).sum(1) - d) / l, g / l[:, None]
    q, a = vec(s[1]), vec(s[2]); v = p - q; h = v @ a; r = v - h[:, None] * a; l = r.norm(dim=1) + 1e-9; e = r / l[:, None]
    if k == 'cyl': return l - s[3], e
    if k == 'turned':   # a turned (lathe) cut: the layer is what lies above h = f(l), a curve through (s[3][i], s[4][i])
        f, g = curve(T(s[3]), s[4], l); m = (1 + g * g).sqrt(); return (f - h) / m, (g[:, None] * e - a) / m[:, None]
    w = T(s[3]); return l * torch.cos(w) - h * torch.sin(w), e * torch.cos(w) - a * torch.sin(w)
def inside(puz, p):
    """Distance to the body's surface (negative inside)."""
    f = torch.stack([gap(s, p)[0] for s in puz['body']]).max(0).values
    for n in puz.get('notches', []): f = torch.maximum(f, -torch.stack([gap(s, p)[0] for s in n]).max(0).values)
    return f
def rays(cam, xy):
    R = rot(cam[:3]); f = torch.exp(cam[6]); d = torch.stack([xy[:, 0] / f, xy[:, 1] / f, -torch.ones(len(xy), device=DEV)], 1); d = d / d.norm(dim=1, keepdim=True)
    return (-torch.stack([cam[3], cam[4], -cam[5]])) @ R, d @ R
def shoot(puz, cam, xy, steps=70):
    """Per ray: hit or not, the body surface it lands on (notches count on from the body), the room to the nearest seam or
    edge, a hash of the piece and the closest it came to the body."""
    o, d = rays(cam, xy); N = len(xy)
    flat = all(s[0] == 'plane' for s in puz['body']) and not puz.get('notches')
    if flat: steps = 0
    with torch.no_grad():
        t = (cam[5] - 3.0).clamp(min=.2).expand(N).clone(); near = torch.full((N,), 9., device=DEV); tn = t.clone()
        for _ in range(steps):
            f = inside(puz, o + t[:, None] * d); low = f < near; near = torch.where(low, f, near); tn = torch.where(low, t, tn); t = t + f.clamp(min=-.05) * .98; t = t.clamp(max=cam[5] + 4)
        if flat:
            M = torch.stack([vec(s[1]) for s in puz['body']]); h = torch.stack([T(s[2]) for s in puz['body']]); a = M @ d.T; b = (h - M @ o)[:, None]; q = b / torch.where(a.abs() < 1e-7, 1e-7, a); t = torch.where(a < 0, q, -9.).max(0).values; out = torch.where(a > 0, q, 99.).min(0).values; tn = ((t + out) / 2).clamp(min=.1); near = torch.where(out > t, 0., 1.)
        hit = near < 2e-3
        t = torch.where(hit, t, tn)
    p = o + t[:, None] * d; f = inside(puz, p); f2 = inside(puz, p + 1e-3 * d).detach(); slope = ((f2 - f.detach()) / 1e-3).clamp(-1, -.05); p = torch.where(hit[:, None], p - (f / slope)[:, None] * d, p)
    B = [gap(s, p) for s in puz['body']]; g = torch.stack([b[0] for b in B]); n = torch.stack([b[1] for b in B]); face = g.max(0).indices; k = len(B); own = n.gather(0, face[None, :, None].expand(1, N, 3))[0]
    room = torch.full((N,), 9., device=DEV); sn = lambda m: (1 - (m * own).sum(1) ** 2).clamp(min=1e-3).sqrt()
    for q in puz.get('notches', []):
        Q = [gap(s, p) for s in q]; a = torch.stack([x[0] for x in Q]); m = torch.stack([x[1] for x in Q]); top = a.max(0); mine = top.values.abs() < 4e-3; j = top.indices; face = torch.where(mine, k + j, face)
        own = torch.where(mine[:, None], -m.gather(0, j[None, :, None].expand(1, N, 3))[0], own); k += len(Q); puz.setdefault('_q', []); 
    for i, (a, m) in enumerate(B): room = torch.minimum(room, torch.where(face == i, 9., a.abs() / sn(m)))
    k = len(B)
    for q in puz.get('notches', []):
        Q = [gap(s, p) for s in q]; a = torch.stack([x[0] for x in Q]); far = a.max(0).values.clamp(min=0)
        for j, (b, m) in enumerate(Q): others = torch.cat([a[:j], a[j + 1:]]).max(0).values if len(Q) > 1 else a[0] * 0 - 1; room = torch.minimum(room, torch.where((face == k + j) | (others > .02), 9., b.abs() / sn(m)))
        k += len(Q)
    edge = room; q = p; nn = own; cuts = puz['cuts']; W = None
    def seam(i, q, nn, room):
        a, m = gap(cuts[i], q); return a, torch.minimum(room, a.abs() / (1 - (m * nn).sum(1) ** 2).clamp(min=1e-3).sqrt())
    groove = torch.full((N,), 9., device=DEV)
    for axis, ang, reg in reversed(puz.get('pre', [])):
        isin = torch.ones(N, dtype=torch.bool, device=DEV)
        for i, side in reg: a, groove = seam(i, q, nn, groove); isin &= a * side > 0
        M = about(axis, -T(ang)); q = torch.where(isin[:, None], q @ M.T, q); nn = torch.where(isin[:, None], nn @ M.T, nn)
    key = torch.zeros(N, dtype=torch.long, device=DEV)
    S = []
    for i in range(len(cuts)): a, groove = seam(i, q, nn, groove); key = key * 2 + (a > 0); S.append(a > 0)
    if 'void' in puz: groove = torch.where(puz['void'](torch.stack(S)), -.2, groove)   # cells without a piece show the dark inside
    split = torch.full((N,), 9., device=DEV)
    for j, r, mid in puz.get('discs', []):   # a round sticker of radius r on the centre piece of face j (key `mid`: its cells' signs)
        a = vec(puz['body'][j][1]); l = (p - (p @ a)[:, None] * a).norm(dim=1); split = torch.minimum(split, torch.where((face == j) & (l < mid), (r - l).clamp(min=-.2) + .03, 9.))
    for s in puz.get('scores', []): a, m = gap(s, p); split = torch.minimum(split, a.abs() / sn(m))
    return hit, face, groove, edge, split, key, near, p
def colour_of(puz): return torch.tensor(puz.get('groups', list(range(len(puz['body']) + sum(map(len, puz.get('notches', [])))))), device=DEV)
class Photo:
    def __init__(self, path, box=None, size=360, flip=False, blank=(), marks=None, cam=None, mask=None):
        im = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)
        if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
        if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
        x0, y0, x1, y1 = box or (0, 0, im.shape[1], im.shape[0]); im = im[y0:y1, x0:x1].copy(); self.box = (x0, y0, x1, y1); self.raw = im; self.S = max(im.shape[:2]); self.size = size
        self.weight = np.ones(im.shape[:2], np.float32)
        for b in blank:
            if len(b) == 4 and not isinstance(b[0], (tuple, list)): self.weight[max(0, b[1] - y0):max(0, b[3] - y0), max(0, b[0] - x0):max(0, b[2] - x0)] = 0
            else: cv2.fillPoly(self.weight, [np.array(b, np.int32) - (x0, y0)], 0)
        self.cam = None if cam is None else torch.tensor(np.asarray(cam, np.float32), device=DEV); self.marks = marks; self.c = {}
    def level(self, size, blur):
        k = (size, round(blur, 2))
        if k not in self.c:
            h, w = self.raw.shape[:2]; f = size / self.S; W, H = max(8, round(w * f)), max(8, round(h * f)); a = cv2.resize(self.raw, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; m = cv2.resize(self.weight, (W, H), interpolation=cv2.INTER_AREA)
            lab = cv2.cvtColor(a, cv2.COLOR_BGR2LAB) / 100
            if blur > 0: lab = cv2.GaussianBlur(lab, (0, 0), blur)
            x, y = np.meshgrid((np.arange(W) + .5) * 2 / size - w / self.S, h / self.S - (np.arange(H) + .5) * 2 / size); self.c[k] = (torch.tensor(lab, device=DEV), torch.tensor(np.stack([x.ravel(), y.ravel()], 1).astype(np.float32), device=DEV), torch.tensor(m, device=DEV), (H, W))
        return self.c[k]
    def norm(self, pts):
        h, w = self.raw.shape[:2]; p = np.asarray(pts, float) - self.box[:2]; return np.stack([p[:, 0] * 2 / self.S - w / self.S, h / self.S - p[:, 1] * 2 / self.S], 1)
    def pose(self, pts3, pts2, tries=48, f0=1.6):
        """The camera that puts points of the puzzle on marked pixels of the photo."""
        P = torch.tensor(np.asarray(pts3, np.float32), device=DEV); m = torch.tensor(self.norm(pts2).astype(np.float32), device=DEV); rng = np.random.default_rng(0); from scipy.spatial.transform import Rotation as Rn; from scipy.optimize import least_squares
        Pn, mn = P.cpu().numpy(), m.cpu().numpy(); best = None
        def res(c):
            q = Rn.from_rotvec(c[:3]).apply(Pn) + [c[3], c[4], -c[5]]; z = np.minimum(q[:, 2], -.3); f = np.exp(c[6]); return np.r_[((q[:, :2] / -z[:, None] * f) - mn).ravel(), .03 * (c[6] - f0), .3 * np.maximum(0, 2.2 - c[5])]
        for i in range(tries):
            r = least_squares(res, np.r_[Rn.random(random_state=i).as_rotvec(), 0, 0, 8., f0], max_nfev=150)
            if best is None or r.cost < best.cost: best = r
            if best.cost < 1e-4 * len(Pn): break
        self.cam = torch.tensor(best.x.astype(np.float32), device=DEV); e = res(best.x)[:2 * len(Pn)] * self.S / 2; return float(np.sqrt(np.mean(e ** 2)))
    def project(self, pts):
        q = T(pts) @ rot(self.cam[:3]).T + torch.stack([self.cam[3], self.cam[4], -self.cam[5]]); h, w = self.raw.shape[:2]; f = torch.exp(self.cam[6]); xy = (q[:, :2] / -q[:, 2:] * f).detach().cpu().numpy(); return np.stack([(xy[:, 0] + w / self.S) * self.S / 2, (h / self.S - xy[:, 1]) * self.S / 2], 1) + self.box[:2]
def blur2(im, s):
    if s <= 0: return im
    r = max(1, int(3 * s)); x = torch.arange(-r, r + 1, device=DEV, dtype=torch.float32); k = torch.exp(-x * x / 2 / s / s); k = k / k.sum(); a = im.permute(2, 0, 1)[:, None]
    a = torch.nn.functional.conv2d(torch.nn.functional.pad(a, (r, r, 0, 0), mode='replicate'), k[None, None, None]); a = torch.nn.functional.conv2d(torch.nn.functional.pad(a, (0, 0, r, r), mode='replicate'), k[None, None, :, None]); return a[:, 0].permute(1, 2, 0)
class Fit:
    """`build(x)` gives the puzzle from a dict of tensors; `x0` maps names to numbers or lists. `border`, `rim`: black along the
    grooves and along the body's edges. Photos may have borders of their own (`own=True`)."""
    def __init__(self, build, x0, photos, border=.03, rim=None, bare=False, backs='white', own=False):
        self.build, self.photos, self.bare, self.own = build, photos, bare, own; self.x = {k: torch.tensor(np.asarray(v, np.float32), device=DEV) for k, v in x0.items()}
        n = len(photos) if own else 1; self.b = torch.full((n,), float(border), device=DEV); self.r = torch.full((n,), float(rim if rim is not None else border), device=DEV); self.sb = torch.full((n,), float(border), device=DEV); self.pal = [None] * len(photos)
    def image(self, i, size, soft, x=None, cam=None, b=None, r=None):
        p = self.photos[i]; j = i if self.own else 0; b = (self.b if b is None else b)[j]; r = (self.r if r is None else r)[j]; puz = self.build(x or self.x); lab, xy, w, (H, W) = p.level(size, 0); hit, face, groove, edge, split, key, near, P = shoot(puz, p.cam if cam is None else cam, xy)
        on = torch.sigmoid((-near + 1e-3) / soft * 2) if False else hit.float(); d = torch.minimum(torch.minimum(groove - b, edge - r), split - b); s = torch.sigmoid(d / soft); return dict(hit=hit, face=face, sticker=s, on=on, near=near, key=key, xy=xy, HW=(H, W), group=colour_of(puz)[face] if not puz.get('by') else torch.unique(key * 40 + face, return_inverse=True)[1], d=d, P=P)
    def compose(self, im, target, w, blur):
        """The best colour for the plastic, each face (with a slope for shading) and the backdrop, then the picture they make."""
        H, W = im['HW']; s, g = im['sticker'], im['group'].clone(); hit = im['hit']; cov = hit.float()
        faces = [int(f) for f in torch.unique(g[hit]) if (hit & (g == f)).sum() > 25]; base = []
        base.append(1 - cov); base.append(cov * (1 - s))
        for f in faces:
            m = (hit & (g == f)).float() * s; c = im['xy'] - (im['xy'] * m[:, None]).sum(0) / m.sum().clamp(min=1); base += [m, m * c[:, 0], m * c[:, 1]]
        if self.bare: pass
        A = torch.stack(base, 1); A2 = blur2(A.reshape(H, W, -1), blur).reshape(H * W, -1); y = target.reshape(-1, 3); wt = w.reshape(-1)
        with torch.no_grad():
            r = wt.clone()
            for _ in range(4):
                M = A2 * r[:, None]; reg = torch.diag((A2 * wt[:, None]).pow(2).sum(0) * 2e-3 + 1e-4); sol = torch.linalg.solve(M.T @ A2 + reg, M.T @ y); e = (A2 @ sol - y).norm(dim=1); r = wt / (e / .06).pow(2).add(1).sqrt()
        return A2 @ sol, sol, faces
    def loss(self, i, size, blur, soft, **k):
        p = self.photos[i]; lab, _, w, hw = p.level(size, blur); im = self.image(i, size, soft, **k); pred, sol, faces = self.compose(im, lab, w, blur); e = (pred - lab.reshape(-1, 3)); e = (e * e).sum(1).add(1e-6).sqrt(); return (torch.minimum(e, .25 + .1 * (e - .25)) * w.reshape(-1)).sum() / w.sum(), im
    def run(self, plan=((120, 3, .03, 60), (180, 2, .02, 60), (260, 1.2, .012, 80), (360, .8, .008, 80)), free=None, lr=None, prior=0., verbose=True, cams=True, f_prior=.02, borders=True):
        """plan: (picture size, blur in pixels, softness, steps). `lr` maps names to step sizes."""
        lr = lr or {}; names = [k for k in self.x if free is None or k in free]; f0 = [p.cam[6].item() for p in self.photos]; x00 = {k: v.clone() for k, v in self.x.items()}
        for size, blur, soft, it in plan:
            P = [{'params': [self.x[k].requires_grad_()], 'lr': lr.get(k, .004)} for k in names]
            C = [p.cam.detach().clone() for p in self.photos]; rv = [c[:3].clone().requires_grad_() for c in C]; tr = [c[3:5].clone().requires_grad_() for c in C]; zf = [torch.stack([c[6] - torch.log(c[5]), c[6]]).requires_grad_() for c in C]
            if cams: P += [{'params': rv, 'lr': .004}, {'params': tr, 'lr': .004}, {'params': zf, 'lr': .004}]
            lb, lr_ = [v.detach().clamp(min=.002).log().requires_grad_() for v in (self.b, self.r)]
            if borders: P += [{'params': [lb, lr_], 'lr': .02}]
            opt = torch.optim.Adam(P, betas=(.8, .98)); best = (1e9, None)
            for s in range(it):
                for g in opt.param_groups: g.setdefault('base', g['lr']); g['lr'] = g['base'] * (.1 + .9 * .5 * (1 + math.cos(math.pi * s / it))) * (180 / size) ** .5
                opt.zero_grad(); L = 0; each = []
                for i in range(len(self.photos)):
                    c = torch.cat([rv[i], tr[i], torch.exp(zf[i][1] - zf[i][0])[None], zf[i][1:]]); l, _ = self.loss(i, size, blur, soft, cam=c, b=lb.exp(), r=lr_.exp()); each.append(l.item()); L = L + l + f_prior * (zf[i][1] - f0[i]) ** 2
                for k in names: L = L + prior * ((self.x[k] - x00[k]) ** 2).sum()
                if L.item() < best[0]: best = (L.item(), ({k: v.detach().clone() for k, v in self.x.items()}, [torch.cat([rv[i], tr[i], torch.exp(zf[i][1] - zf[i][0])[None], zf[i][1:]]).detach().clone() for i in range(len(C))], lb.exp().detach().clone(), lr_.exp().detach().clone(), each))
                L.backward(); opt.step()
            self.x, cs, self.b, self.r, each = best[1]
            for p, c in zip(self.photos, cs): p.cam = c
            if verbose: print(size, 'loss', np.round(each, 4).tolist(), 'b', np.round(self.b.cpu().numpy(), 4).tolist(), np.round(self.r.cpu().numpy(), 4).tolist(), {k: np.round(self.x[k].cpu().numpy(), 4).tolist() for k in names}, flush=True)
        self.each = each; return self
    def draw(self, path, size=460):
        rows = []
        with torch.no_grad():
            for i, p in enumerate(self.photos):
                lab, _, w, (H, W) = p.level(size, 0); im = self.image(i, size, .004); pred, sol, _ = self.compose(im, lab, w, .4); a = np.clip(cv2.cvtColor((pred.reshape(H, W, 3).cpu().numpy() * 100).astype(np.float32), cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8); b = cv2.resize(p.raw, (W, H), interpolation=cv2.INTER_AREA)
                m = ((im['sticker'] > .5) & im['hit']).reshape(H, W).cpu().numpy().astype(np.uint8); e = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0; o = b.copy(); o[e] = (255, 0, 255); o[p.level(size, 0)[2].cpu().numpy() < .5] //= 2; r = np.full((size + 4, 3 * size + 8, 3), 255, np.uint8)
                for j, q in enumerate((b, a, o)): r[:H, j * (size + 4):j * (size + 4) + W] = q
                rows.append(r)
        n = 1 if len(rows) < 3 else 2; rows += [np.full_like(rows[0], 255)] * (-len(rows) % n); cv2.imwrite(path, np.vstack([np.hstack(rows[i:i + n]) for i in range(0, len(rows), n)]))
    def save(self, name):
        json.dump(dict(x={k: v.cpu().numpy().tolist() for k, v in self.x.items()}, border=self.b.cpu().numpy().tolist(), rim=self.r.cpu().numpy().tolist(), loss=self.each, photos=[dict(box=p.box, cam=p.cam.cpu().numpy().tolist(), size=p.S) for p in self.photos]), open(f'fit-out/remold/{name}.json', 'w'), indent=1); self.draw(f'fit-out/remold/{name}.png'); print(name, 'saved', np.round(self.each, 4).tolist(), flush=True)

def search(photo, body, model, starts, dark=None, size=110, blur=2.2, soft=.03, b=.05, steps=120, lr=.03, chunk=256, keep=8, rim=.06):
    """Many starts at once with the camera held: `model(x)` gives the grooves' distance for a batch, (B, N), from the points and
    normals on the body; it is compared with how dark the plastic is in the photo. `starts` maps names to (B, ...) arrays."""
    lab, xy, w, (H, W) = photo.level(size, 0); hit, face, _, edge, _, _, _, P = shoot(dict(body=body, cuts=[]), photo.cam, xy); n = torch.stack([gap(s, P)[1] for s in body]).gather(0, face[None, :, None].expand(1, len(P), 3))[0]
    L = lab[..., 0]; lo, hi = torch.quantile(L.reshape(-1)[hit], .06), torch.quantile(L.reshape(-1)[hit], .75); D = ((hi - L) / (hi - lo)).clamp(0, 1) if dark is None else dark(lab); keep_ = (hit & (edge > rim)).float() * w.reshape(-1); r = int(3 * blur); k = torch.arange(-r, r + 1, device=DEV).float(); k = torch.exp(-k * k / 2 / blur ** 2); k = k / k.sum()
    def bl(a): return torch.nn.functional.conv2d(torch.nn.functional.conv2d(a[:, None], k[None, None, None], padding=(0, r)), k[None, None, :, None], padding=(r, 0))[:, 0]
    K = keep_.reshape(1, H, W); t = bl(D[None] * K).reshape(1, -1); wt = keep_[None]; out = []; total = len(next(iter(starts.values())))
    for s in range(0, total, chunk):
        x = {q: torch.tensor(np.asarray(v[s:s + chunk], np.float32), device=DEV, requires_grad=True) for q, v in starts.items()}; o = torch.optim.Adam(list(x.values()), lr=lr)
        for i in range(steps):
            for g in o.param_groups: g['lr'] = lr * (.08 + .92 * (1 - i / steps))
            m = torch.sigmoid((b - model(x, P, n)) / soft); q = bl(m.reshape(-1, H, W) * K).reshape(len(m), -1); q0, t0 = q - (q * wt).sum(1, True) / wt.sum(), t - (t * wt).sum() / wt.sum(); c = (q0 * t0 * wt).sum(1) / ((q0 * q0 * wt).sum(1) * (t0 * t0 * wt).sum() + 1e-9).sqrt(); o.zero_grad(); (-c.sum()).backward(); o.step()
        out += [(c[j].item(), {q: v[j].detach().cpu().numpy() for q, v in x.items()}) for j in range(len(c))]
    out.sort(key=lambda t: -t[0]); return out[:keep]
def rots(v):
    a = (v * v).sum(-1).add(1e-12).sqrt()[..., None, None]; x, y, z = v.unbind(-1); o = torch.zeros_like(x); K = torch.stack([o, -z, y, z, o, -x, -y, x, o], -1).reshape(*v.shape[:-1], 3, 3) / a; return torch.eye(3, device=DEV) + torch.sin(a) * K + (1 - torch.cos(a)) * K @ K
def plane_room(q, d, P, n):
    """Distance along the surface to planes q (B, k, 3), offsets d (B, k), from points (B or 1, N, 3) with normals n."""
    a = (P @ q.transpose(1, 2) - d[:, None]); s = (1 - (n @ q.transpose(1, 2)) ** 2).clamp(min=1e-3).sqrt(); return a, a.abs() / s
