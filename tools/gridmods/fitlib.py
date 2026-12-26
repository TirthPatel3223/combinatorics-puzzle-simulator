"""Fits a box cut by a tilted, shifted grid to a corner photo: camera, tilt, shift, cut depths and the turns that some
layers were given before the box got its shape. Everything is one differentiable model: points on the three visible
faces are looked up in the photo and compared with the grooves the model predicts there.

Frame: box [-hx,hx] x [-hy,hy] x [-hz,hz]; the photo shows the front (+z) on the left, the right side (+x) on the right, the top (+y)."""
import json, math, os, sys
import numpy as np, torch, cv2
from PIL import Image
from scipy.optimize import least_squares
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PH = os.path.join(ROOT, 'dev-assets/nxn46/photos')
OUT = os.path.join(ROOT, 'fit-out/gridmods')
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
CORNERS = np.array([[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]], float)  # T0 TL TN TR BL BN BR

def load(name):
    if name.endswith('-1w'): name = name[:-1]
    for e in ('jpg','png'):
        f = f'{PH}/{name}.{e}'
        if os.path.exists(f):
            i = Image.open(f).convert('RGB')
            if i.width > 1200: i = i.resize((900, round(900 * i.height / i.width)), Image.LANCZOS)
            return np.asarray(i).astype(np.float32) / 255
    raise FileNotFoundError(name)

def even(img, r=13):
    """Brightness relative to the brightest nearby plate: grooves stay dark, reflections and shadows go."""
    g = cv2.GaussianBlur(img.mean(-1), (0, 0), .6)
    top = cv2.GaussianBlur(cv2.dilate(g, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))), (0, 0), r / 2)
    return np.clip(g / (top + .02), 0, 1).astype(np.float32) ** 1.5

def rodrigues(r):
    """(...,3) rotation vectors to matrices."""
    th = torch.sqrt((r * r).sum(-1) + 1e-12); k = r / th[..., None]
    z = torch.zeros_like(th)
    K = torch.stack([z, -k[..., 2], k[..., 1], k[..., 2], z, -k[..., 0], -k[..., 1], k[..., 0], z], -1).reshape(*r.shape[:-1], 3, 3)
    I = torch.eye(3, device=r.device, dtype=r.dtype)
    return I + torch.sin(th)[..., None, None] * K + (1 - torch.cos(th))[..., None, None] * K @ K

def project(cam, P, c0):
    """cam (...,7): rotation vector, tx, ty, log distance, log focal length in photo widths; P (N,3) -> (...,N,2) pixels."""
    R = rodrigues(cam[..., :3]); f = torch.exp(cam[..., 6])[..., None] * 1000
    Q = P @ R.transpose(-1, -2)
    z = torch.exp(cam[..., 5])[..., None] - Q[..., 2]
    x = f * (Q[..., 0] + cam[..., 3, None]) / z + c0[0]
    y = -f * (Q[..., 1] + cam[..., 4, None]) / z + c0[1]
    return torch.stack([x, y], -1)

def camera(pts, size, h=(1,1,1), f=None):
    """Start camera from the seven corners (NaN = not seen)."""
    P = torch.tensor(CORNERS * np.array(h)); q = np.array(pts, float); ok = ~np.isnan(q[:, 0]); c0 = (size[0] / 2, size[1] / 2)
    best = None
    for az in (-25, -40, -55):
        for f0 in (0.7, 1.6):
            Ry = cv2.Rodrigues(np.array([0, math.radians(az), 0.]))[0]; Rx = cv2.Rodrigues(np.array([math.radians(25), 0, 0.]))[0]
            r = cv2.Rodrigues(Rx @ Ry)[0].ravel()
            w = np.nanmax(q[:, 0]) - np.nanmin(q[:, 0]); d = 1000 * math.exp(f0) * 2.8 / w
            cxy = np.nanmean(q, 0) - np.array(c0)
            x0 = np.r_[r, cxy[0] * d / 1000 / math.exp(f0), -cxy[1] * d / 1000 / math.exp(f0), math.log(d), f0]
            def res(x):
                e = (project(torch.tensor(x), P, c0).numpy() - q)[ok].ravel()
                return np.r_[e, 3 * max(0, -0.2 - x[6]), 3 * max(0, x[6] - 2.2)]
            s = least_squares(res, x0, loss='soft_l1', f_scale=4)
            if best is None or s.cost < best.cost: best = s
    e = (project(torch.tensor(best.x), P, c0).numpy() - q)
    return best.x, np.hypot(*e.T)

class Box:
    """Points on the three visible faces, and the photo's brightness there."""
    def __init__(s, img, h=(1,1,1), n=110, gray=None):
        s.h = torch.tensor(h, dtype=torch.float32, device=dev)
        g = torch.linspace(-1, 1, n + 2, device=dev)[1:-1]
        u, v = torch.meshgrid(g, g, indexing='ij'); o = torch.ones_like(u)
        s.P = torch.stack([torch.stack([u, v, o], -1), torch.stack([o, v, u], -1), torch.stack([u, o, v], -1)]).reshape(-1, 3) * s.h
        s.N = torch.tensor([[0, 0, 1.], [1, 0, 0], [0, 1, 0]], device=dev).repeat_interleave(n * n, 0)
        s.face = torch.arange(3, device=dev).repeat_interleave(n * n); s.n = n
        s.H, s.W = img.shape[:2]; s.c0 = (s.W / 2, s.H / 2)
        s.gray = img.mean(-1) if gray is None else gray
        s.pyr = {}
    def image(s, sigma):
        if sigma not in s.pyr:
            g = cv2.GaussianBlur(s.gray, (0, 0), sigma) if sigma > 0 else s.gray
            s.pyr[sigma] = torch.tensor(g, device=dev)[None, None]
        return s.pyr[sigma]
    def look(s, cam, P, sigma=0):
        q = project(cam, P, s.c0)
        g = torch.stack([(q[..., 0] + .5) / s.W * 2 - 1, (q[..., 1] + .5) / s.H * 2 - 1], -1)
        shp = g.shape[:-1]
        im = s.image(sigma)
        return torch.nn.functional.grid_sample(im, g.reshape(1, 1, -1, 2), align_corners=False, mode='bilinear', padding_mode='border').reshape(shp)

class Grid:
    """The cuts. x (B, D): rotation vector 3, centre 3, then per-axis cut depths (from `depths`) and layer turns."""
    def __init__(s, depths, ndepth, twists=0, main=1):
        # depths(params (B, ndepth)) -> three (B, m) tensors of cut positions along the x, y, z axis of the mechanism
        s.depths, s.nd, s.nt, s.main = depths, ndepth, twists, main
        s.D = 6 + ndepth + twists
    def split(s, x): return x[:, :3], x[:, 3:6], x[:, 6:6 + s.nd], x[:, 6 + s.nd:]
    def dist(s, x, P, N):
        """Distance within the face to the nearest groove, (B, N points)."""
        r, c, d, t = s.split(x)
        R = rodrigues(r)                               # columns: the mechanism's axes in the box
        q = ((P if P.dim() == 3 else P[None]) - c[:, None]) @ R                 # (B,N,3) mechanism coordinates
        nq = N[None] @ R
        cuts = s.depths(d)
        m = s.main; o = [i for i in range(3) if i != m]
        a = cuts[m]
        da = ((q[..., m, None] - a[:, None]).abs() / torch.sqrt((1 - nq[..., m, None] ** 2).clamp_min(1e-3)))
        out = da.min(-1).values if a.shape[1] else torch.full_like(q[..., 0], 9.)
        u, w = q[..., o[0]], q[..., o[1]]; nu, nw = nq[..., o[0]], nq[..., o[1]]
        if s.nt:
            layer = (q[..., m, None] > a[:, None]).sum(-1)
            ang = torch.gather(t, 1, layer)
            cs, sn = torch.cos(ang), torch.sin(ang)
            u, w = cs * u + sn * w, -sn * u + cs * w
            nu, nw = cs * nu + sn * nw, -sn * nu + cs * nw
        for v, nv, cut in ((u, nu, cuts[o[0]]), (w, nw, cuts[o[1]])):
            if cut.shape[1]:
                dv = (v[..., None] - cut[:, None]).abs() / torch.sqrt((1 - nv[..., None] ** 2).clamp_min(1e-3))
                out = torch.minimum(out, dv.min(-1).values)
        return out

def edge_dist(P, h):
    """Distance to the nearest edge of the box within the face."""
    d = h - P.abs(); d = torch.where(d < 1e-4, torch.full_like(d, 9.), d)
    return d.min(-1).values

def losses(box, grid, x, cam, w, sigma, tau, dark=True, edge=None, rows=None, h=None):
    """Mean over the faces of 1 - correlation between the predicted plastic and the photo's darkness."""
    P, N = (box.P, box.N) if rows is None else (box.P[rows], box.N[rows])
    face = box.face if rows is None else box.face[rows]
    hb = box.h
    if h is not None: P = (P / box.h)[None] * h[:, None]; hb = h[:, None]
    d = grid.dist(x, P, N)
    if edge is None: edge = w
    e = edge_dist(P, hb)
    pred = torch.sigmoid((w - d) / tau)
    if not isinstance(edge, float) or edge > 0:
        pred = torch.maximum(pred, torch.sigmoid((edge - (e if e.dim() == 2 else e[None])) / tau))
    img = box.look(cam, P, sigma)
    if img.dim() == 1: img = img[None]
    if dark: img = 1 - img
    tot = 0
    for f in range(3):
        k = face == f
        a, b = pred[:, k], img[:, k].expand(pred.shape[0], -1)
        a = a - a.mean(1, keepdim=True); b = b - b.mean(1, keepdim=True)
        tot = tot + 1 - (a * b).sum(1) / (a.norm(dim=1) * b.norm(dim=1) + 1e-6)
    return tot / 3

def descend(box, grid, x, cam, w, steps=300, sig=(3, 1), tau=(.03, .012), lr=.01, dark=True, camlr=.002, edge=None, sample=None, report=0, h=None, free=(1, 1, 1), hold=None, lock=None):
    x = x.clone().requires_grad_(True); cam = cam.clone().requires_grad_(True)
    lw = torch.full((x.shape[0], 1), math.log(w), device=dev, requires_grad=True)
    hh = None if h is None else torch.log(h).clone().requires_grad_(True); mask = torch.tensor(free, device=dev, dtype=torch.float32)
    size = lambda: None if hh is None else torch.exp(hh * mask + hh.detach() * (1 - mask))
    opt = torch.optim.Adam([{'params': [x], 'lr': lr}, {'params': [cam], 'lr': camlr}, {'params': [lw], 'lr': .01}] + ([] if hh is None else [{'params': [hh], 'lr': lr / 2}]))
    for i in range(steps):
        k = i / max(1, steps - 1)
        s = sig[0] if k < .4 else sig[-1]; t = tau[0] * (tau[-1] / tau[0]) ** k
        for g, l in zip(opt.param_groups, (lr, camlr, .01, lr / 2)): g['lr'] = l * (1 if k < .6 else .3 if k < .85 else .1)
        rows = None if sample is None else torch.randint(0, box.P.shape[0], (sample,), device=dev)
        L = losses(box, grid, x, cam, torch.exp(lw), s, t, dark, edge, rows, size())
        if hold is not None: L = L + hold(x)
        opt.zero_grad(); L.sum().backward()
        if lock is not None: x.grad[:, lock] = 0
        opt.step()
        if report and i % report == 0: print(i, float(L.min()))
    with torch.no_grad():
        L = losses(box, grid, x, cam, torch.exp(lw), sig[-1], tau[-1], dark, edge, None, size())
    return (x.detach(), cam.detach(), torch.exp(lw).detach(), L) + (() if hh is None else (size().detach(),))

def panels(box, grid, x, cam, w, size=360, path=None, edge=None, h=None):
    """Photo faces laid flat, with the model's grooves beside and over them."""
    b2 = Box.__new__(Box); b2.__dict__.update(box.__dict__)
    if h is not None: b2.h = h.reshape(3); box = b2
    fresh = Box(np.zeros((8, 8, 3), np.float32), tuple(box.h.tolist()), size)
    P, N = fresh.P, fresh.N
    with torch.no_grad():
        im = box.look(cam, P, 0).reshape(3, size, size).cpu().numpy()
        d = grid.dist(x, P, N)
        d = torch.minimum(d, edge_dist(P, box.h)[None]) if edge != 0 else d
        g = (d < w).float().reshape(3, size, size).cpu().numpy()
    rows = []
    for a in (im, g, None):
        r = []
        for f in range(3):
            A = np.stack([im[f]] * 3, -1) if a is not g else np.stack([1 - g[f]] * 3, -1)
            if a is None:
                e = cv2.morphologyEx((g[f] > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
                A = A.copy(); A[e] = (1, 0, 0)
            r.append(np.rot90(A) if f != 1 else np.fliplr(np.rot90(A)))
            r.append(np.ones((size, 8, 3)))
        rows.append(np.concatenate(r, 1))
    if path: Image.fromarray((np.concatenate(rows, 0) * 255).clip(0, 255).astype(np.uint8)).save(path)
    return im, g
