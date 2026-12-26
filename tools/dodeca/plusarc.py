"""python tools/dodeca/plusarc.py: which part of the two carried cuts in every petal of the Andromeda Plus the maker
cut: how dark the photo is along each, inside and outside the other one."""
import os, sys, json, math; sys.path.insert(0, 'tools/dodeca')
from fit import *
from model import orbit, F, cone, rot
OUT = []
for f, hand in (('fit-out/dodeca/plus3-00.json', 1), ('fit-out/dodeca/andro4-cone-08329-01.json', -1), ('fit-out/dodeca/andro4-cone-08329-02.json', -1)):
    d = json.load(open(f)); spec = SPECS[d['spec']](); par, cam = T(d['par'])[None], T(d['cam'])[None]; im = load(d['photo'], d['box']); n = 700; img, uv = pyr(im, n)
    with torch.no_grad():
        ((_, A, (t, a)),) = spec['cuts'](par); A = A[0] if A.dim() == 3 else A
        o, dd = rays(cam, uv); nd = dd[0] @ F.T; no = 1 - o[0] @ F.T; tt = no / torch.where(nd.abs() < 1e-6, torch.full_like(nd, 1e-6), nd); tn, face = torch.where(nd < 0, tt, torch.full_like(tt, -1e3)).max(-1); tf = torch.where(nd > 0, tt, torch.full_like(tt, 1e3)).min(-1).values; hit = tn < tf
        P = (o[0] + tn[:, None] * dd[0]); I = img.mean(-1); mid = torch.zeros_like(I)
        for k in range(12):
            m = hit & (face == k)
            if m.sum() > 500: mid[m] = I[m].quantile(.7)
        good = hit & (mid > .12); rel = (I / mid.clamp(min=.05)).clamp(max=1.3)
        dist = lambda X: cone(P[None], X[None], t.view(1, 1, 1), a.view(1, 1, 1))[0][0]
        D = dist(A); s = 1 if D[hit].min() < -1e-3 and (D[hit] < 0).float().mean() < .5 else -1; D = D * s; near = D.abs().min(-1).values
        # neighbours round axis 0 leave one gap of 112.5 degrees: scan the carried axis through it
        nb = [j for j in range(60) if abs(math.degrees(math.acos(min(1, float(A[0] @ A[j])))) - 26.82) < .1]; e1 = A[nb[0]] - (A[nb[0]] @ A[0]) * A[0]; e1 = e1 / e1.norm(); e2 = torch.linalg.cross(A[0], e1); az = sorted(math.degrees(math.atan2(float(A[j] @ e2), float(A[j] @ e1))) % 360 for j in nb); gap = max(((az[(q + 1) % 5] - az[q]) % 360, az[q]) for q in range(5)); print(f, 'gap', gap)
        k0 = int((F @ A[0]).argmax()); B0 = torch.stack([F[k0], A[0], torch.linalg.cross(F[k0], A[0])]); ks = (A @ F.T).argmax(-1); r = math.radians(26.8215)
        def place(off):
            w = math.radians(gap[1] + off); v = math.cos(r) * A[0] + math.sin(r) * (math.cos(w) * e1 + math.sin(w) * e2); co = torch.linalg.solve(B0.T, v); return torch.stack([co[0] * F[ks[q]] + co[1] * A[q] + co[2] * torch.linalg.cross(F[ks[q]], A[q]) for q in range(60)])
        E1, E2 = (dist(place(gap[0] / 2 + x)) * s for x in (-5.586, 5.586))
        for name, X, Y in (('first', E1, E2), ('second', E2, E1)):
            for part, c in (('inside the other', Y < -.018), ('outside the other', Y > .018)):
                m = ((X.abs() < .006) & (D < -.02) & c).any(-1) & (near > .03) & good; print('  ', name, part, int(m.sum()), round(float(rel[m].mean()), 3))
