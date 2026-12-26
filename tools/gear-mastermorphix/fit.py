"""Stage 2: joint fit of the sticker sketches, the pillow surface and the cameras -> fit-out/gear-mastermorphix/fit.json

    python tools/gear-mastermorphix/fit.py     (after landmarks.py, shell.py)      HOLD=oskar leaves a photo out
"""
import json, os, sys
import cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy import ndimage, optimize
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks
from cameras import ITEMS, FAM, SKIP, PIECE, rigid
from shell import grazing
from silhouette import KEEP, contour
from sketches import P0, curve

FA = list(P0)
NAMES = [(f, k) for f in FA for k in P0[f]]
isr = np.array([k.endswith('r') and k not in ('',) and (len(k) == 2) for _, k in NAMES])
NS = int(os.environ.get('NS', 7))  # geom.surface; 11 also lets every sticker family stand at its own height (geom.height)
MINIOU = .4
NC = 10  # camera (9) and the angle by which one layer of the puzzle stands turned in the photo
LOOSE = dict(storer=0, cubicle1=0, oskar=0)  # axis of that layer
if os.environ.get('AXIS'): LOOSE = {n: int(os.environ['AXIS']) for n in LOOSE}


def stand(n, i, a):
    """Where sticker i really stands: its rotation, with one layer turned by `a`, the slice by half and the gears in step."""
    f, g, s = ITEMS[i]
    if n not in LOOSE or a == 0: return g
    ax = np.eye(3)[LOOSE[n]]; d = g @ np.array(PIECE[f], float); side = d @ ax
    if n == 'none' or side < -.5: return g
    R = lambda u, t: cv2.Rodrigues(u / np.linalg.norm(u) * t)[0]
    if side > .5: return R(ax, a) @ g
    m = R(ax, a / 2)
    return (m @ R(d, -a * 5 / 3) if f == 'gear' else m) @ g


RATIO = float(os.environ.get('RATIO', 0))  # edge length / height, 3.75 / 3.25 on Storer's page
_u = np.array([[a, a, 1.0] for a in np.linspace(.3, 1.6, 27)]); _u /= np.linalg.norm(_u, axis=1)[:, None]
_v = np.array([[1, 1, 1.0], [-1, 1, 1]]) / S3


def edge_ratio(sh):
    r = surface(_u, sh); t, f = surface(_v, sh)
    return 2 * (_u[:, 0] * r * S2).max() / (t + f)




def seg_dist(P, Q):
    """Distance from each point of P to the closed polyline Q."""
    d = np.roll(Q, -1, 0) - Q; w = P[:, None] - Q[None]
    t = np.clip((w * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1)
    return np.sqrt(((w - t[..., None] * d) ** 2).sum(-1).min(1))


def edge_points(n, U, q):
    """Photo edge points that belong to the sticker drawn at q (px)."""
    H, W = U.shape; t = np.zeros((H, W), np.uint8); cv2.fillPoly(t, [np.round(q).astype(np.int32)], 1)
    k, lab, st, _ = cv2.connectedComponentsWithStats(U.astype(np.uint8), connectivity=4)
    c = np.bincount(lab[t > 0], minlength=k); c[0] = 0; a = st[:, 4]
    m = np.zeros((H, W), np.uint8)
    for i in np.nonzero(c > .5 * a)[0]: m |= (lab == i).astype(np.uint8)
    cs = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]; cs = [c[:, 0] for c in cs if len(c) > 60]
    if not cs: return np.zeros((0, 2))
    e = np.concatenate([c[::max(1, sum(map(len, cs)) // 70)] for c in cs]).astype(float)
    return e[(e[:, 0] > 3) & (e[:, 1] > 3) & (e[:, 0] < W - 4) & (e[:, 1] < H - 4)]


MIR = np.array([-1.0, 1.0])


def instances(names, x, R0, U):
    """Stickers that face the camera and agree with the photo's colour mask."""
    k, sh, cams = unpack(x, names)
    out = []
    for j, n in enumerate(names):
        cam = Cam(R0[n], cams[j]); m = U[n]
        for i, (f, g, s) in enumerate(ITEMS):
            if not rigid(n, i): continue
            xy = curve(f, k[f]) * (MIR if s < 0 else 1)
            g = stand(n, i, cams[j][9]); D = dirs(FAM[f][0], xy) @ g.T; N = g @ N0
            P = D * height(f, D, sh)[:, None]
            c = cam.facing(P, np.broadcast_to(N, P.shape)); q = cam.project(P)
            if c.min() < .22 or any(np.hypot(*(q.mean(0) - a)) < 25 for a in SKIP.get(n, [])): continue
            H, W = m.shape
            if q.min() < 2 or q[:, 0].max() > W - 3 or q[:, 1].max() > H - 3: continue
            t = np.zeros(m.shape, np.uint8); cv2.fillPoly(t, [np.round(q).astype(np.int32)], 1); t = t > 0
            near = cv2.dilate(t.astype(np.uint8), np.ones((9, 9))) > 0
            iou = (t & m).sum() / max(1, (t | (m & near)).sum())
            if iou > MINIOU: out.append((j, i, iou, c.mean()))
    return out


def unpack(x, names):
    k = {f: {} for f in FA}
    for (f, a), v in zip(NAMES, x): k[f][a] = v
    i = len(NAMES)
    return k, x[i:i + NS], x[i + NS:].reshape(len(names), NC)


def sparsity(ins, E, names, sil):
    from scipy.sparse import lil_matrix
    n0 = len(NAMES); nx = n0 + NS + NC * len(names); rows = []
    fam = {f: [i for i, (g, _) in enumerate(NAMES) if g == f] for f in FA}; sf = list(range(n0, n0 + NS)); cam = lambda j: list(range(n0 + NS + NC * j, n0 + NS + NC * (j + 1)))
    for (j, i, _, _), e in zip(ins, E):
        f = ITEMS[i][0]; rows += [(len(curve(f, P0[f])) + len(e), fam[f] + sf + cam(j))]
    rows += [(1, [i]) for i in range(n0)] + [(1, [n0 + NS + NC * j + a]) for j in range(len(names)) for a in (7, 8)] + [(1, [n0 + NS + NC * j + 9]) for j in range(len(names))] + [(1, [n0 + 2 + a]) for a in range(NS - 2)]
    if RATIO: rows += [(1, sf)]
    rows += [(len(sil[n]), sf + cam(j)) for j, n in enumerate(names) if n in sil]
    M = lil_matrix((sum(r[0] for r in rows), nx), dtype=int); at = 0
    for n, c in rows: M[at:at + n, c] = 1; at += n
    return M.tocsr()


def main():
    START = int(os.environ.get('START', 3)) if os.environ.get('WARM') else 0
    q = json.load(open(f'{OUT}/shell.json')); warm = os.environ.get('WARM')
    if warm: q = json.load(open(f'{OUT}/{warm}'))
    if 'gauge' not in q:  # an older result in another unit
        u = raw_surface(N0[None], q['surf'])[0]
        q['surf'] = list(q['surf'][:7]) + [v / u for v in q['surf'][7:]]
        for c in q['cams'].values(): c['p'][5] *= u; c['p'][6] *= u; c['p'][7] /= u; c['p'][8] /= u
    hold = os.environ.get('HOLD', '').split(',')
    if os.environ.get('CAMONLY'):  # only the camera of one photo, on the shapes of WARM; it starts from the camera in cams of model.json
        n = os.environ['CAMONLY']; q['cams'][n] = json.load(open(f'{OUT}/model.json'))['cams'][n]; hold = [m for m in q['cams'] if m != n]
    names = [n for n in q['cams'] if n not in hold]
    ims = {n: load(n) for n in names}
    U = {n: np.any(list(masks(ims[n]).values()), 0) for n in names}
    S = {n: ndimage.gaussian_filter(ndimage.distance_transform_edt(m) - ndimage.distance_transform_edt(~m), .7) for n, m in U.items()}
    R0 = {n: np.array(q['cams'][n]['R0']) for n in names}
    x = np.r_[[P0[f][a] for f, a in NAMES], *q['surf'][:NS], *([0] * (NS - len(q['surf']))), np.concatenate([(list(q['cams'][n]['p']) + [0])[:NC] for n in names])]
    ns = len(NAMES)
    PRI = x[:ns].copy()
    if warm: x[:ns] = [q['shapes'][f][a] for f, a in NAMES]; PRI = x[:ns].copy(); SG = np.where(isr, .02, .03)
    lo, hi = np.full(len(x), -np.inf), np.full(len(x), np.inf)
    lo[:ns], hi[:ns] = PRI - .05, PRI + .05
    lo[:ns][isr], hi[:ns][isr] = .006, .06
    for i, (a, b) in enumerate(NAMES):
        if b in ('tx', 'ty', 'bx', 'by') and a in ('plate', 'tip'): lo[i], hi[i] = PRI[i] - .018, PRI[i] + .018
        if a == 'gear' and b.endswith('A'): lo[i], hi[i] = PRI[i] - .08, PRI[i] + .08
        if b in ('ab', 'b1', 'b2', 'lb', 'hb', 'tb', 'sb'): lo[i], hi[i] = PRI[i] - .15, PRI[i] + .15
    lo[ns:ns + NS], hi[ns:ns + NS] = [1.05, 1.5, *[-1.5] * 5, *[-.12] * (NS - 7)], [14, 60, *[1.5] * 5, *[.12] * (NS - 7)]
    sil = {n: contour(n)[::2] for n in KEEP if n in names}
    for j in range(len(names)): lo[ns + NS + NC * j + 6], hi[ns + NS + NC * j + 6] = .005, .25; lo[ns + NS + NC * j + 7:ns + NS + NC * j + 9], hi[ns + NS + NC * j + 7:ns + NS + NC * j + 9] = -4, 4; lo[ns + NS + NC * j + 9], hi[ns + NS + NC * j + 9] = -.15, .15
    
    sc = np.r_[np.full(ns, .02), .3, 3, *[.05] * 5, *[.02] * (NS - 7), np.tile([.02, .02, .02, 3, 3, 3, .02, .3, .3, .02], len(names))]
    for it, (clip, fs) in enumerate([(.1, .03), (.1, .02), (.08, .01), (.06, .006), (.04, .004), (.03, .003), (.03, .003)][START:]):
        it += START
        ins = instances(names, x, R0, U)
        k, sh, cams = unpack(x, names); E = []
        for j, i, _, _ in ins:
            fam, g, s = ITEMS[i]; D = dirs(FAM[fam][0], curve(fam, k[fam]) * (MIR if s < 0 else 1)) @ stand(names[j], i, cams[j][9]).T
            E.append(edge_points(names[j], U[names[j]], Cam(R0[names[j]], cams[j]).project(D * height(fam, D, sh)[:, None])))
        SP = sparsity(ins, E, names, sil)
        free = np.ones(len(x), bool)
        if it < 2 or os.environ.get('LOCK'): free[:ns] = False
        if it == 0 or os.environ.get('CAMONLY'): free[ns:ns + NS] = False
        if os.environ.get('CAMONLY'): free[:ns] = False

        def res(x, extra=True, cl=clip):
            k, sh, cams = unpack(x, names)
            C = {f: curve(f, k[f]) for f in FA}; cm = [Cam(R0[n], c) for n, c in zip(names, cams)]; r = []
            for (j, i, _, w), e in zip(ins, E):
                f, g, s = ITEMS[i]
                D = dirs(FAM[f][0], C[f] * (MIR if s < 0 else 1)) @ stand(names[j], i, cams[j][9]).T
                xy = cm[j].project(D * height(f, D, sh)[:, None])
                v = ndimage.map_coordinates(S[names[j]], [xy[:, 1], xy[:, 0]], order=1, mode='nearest') / cams[j][5]
                seg = np.linalg.norm(np.roll(C[f], -1, 0) - np.roll(C[f], 1, 0), axis=1) / 2
                r.append(np.clip(v, -cl, cl) * np.sqrt(seg / .02) * w)
                if extra and len(e): r.append(np.clip(seg_dist(e, xy) / cams[j][5], -cl, cl) * w)
            if extra:
                r += [.004 * (x[:ns] - PRI) / SG, [*(.05 * cams[:, 7:9].ravel()), *(.05 * cams[:, 9]), *(.02 * sh[2:] / .1)]]
                if RATIO: r.append([300 * (edge_ratio(sh) - RATIO)])
                for c, n in zip(cm, names):
                    if n in sil: r.append(.5 * np.clip(grazing(c, sil[n], sh), -cl, cl))
            return np.concatenate(r)

        def full(y):
            z = x.copy(); z[free] = y; return z
        x0 = np.clip(x, lo + 1e-6, hi - 1e-6); x = x0
        s = optimize.least_squares(lambda y: res(full(y)), x[free], bounds=(lo[free], hi[free]), x_scale=sc[free], jac_sparsity=SP[:, free], loss='soft_l1', f_scale=fs, max_nfev=15)
        x = full(s.x)
        r = np.abs(res(x, False, .2))
        print(it, 'ratio', round(float(edge_ratio(x[ns:ns + NS])), 3), 'instances', len(ins), 'cost', round(s.cost, 5), 'median', np.median(r).round(5), 'p90', np.quantile(r, .9).round(4), 'px/unit', np.round(unpack(x, names)[2][:, 5]), 'surf', np.round(x[ns:ns + NS], 3), flush=True)
    k, sh, cams = unpack(x, names)
    json.dump(dict(gauge=1, shapes=k, surf=list(sh), cams={n: dict(R0=R0[n].tolist(), p=list(c)) for n, c in zip(names, cams)}), open(f'{OUT}/' + os.environ.get('FIT', 'fit.json'), 'w'), indent=1)
    for f in FA: print(f, {a: round(float(b), 4) for a, b in k[f].items()})
    for n, c in zip(names, cams): print(n, np.round(c, 3))
    ins = instances(names, x, R0, U)
    C = {f: curve(f, k[f]) for f in FA}
    for j, n in enumerate(names):
        e = []
        for jj, i, _, _ in ins:
            if jj != j: continue
            f, g, s0 = ITEMS[i]; D = dirs(FAM[f][0], C[f] * (MIR if s0 < 0 else 1)) @ stand(n, i, cams[j][9]).T
            p = Cam(R0[n], cams[j]).project(D * height(f, D, sh)[:, None]); e.append(ndimage.map_coordinates(S[n], [p[:, 1], p[:, 0]], order=1, mode='nearest'))
        sg = e; e = np.abs(np.concatenate(e)); sgn = np.mean(np.clip(np.concatenate(sg), -30, 30)); print(f'PHOTO {n:9s} signed {sgn:.2f} rms px {np.sqrt((np.minimum(e, 30) ** 2).mean()):.2f} median {np.median(e):.2f} loose {np.degrees(cams[j][9]):.2f} deg')
        im = ims[n].copy(); cam = Cam(R0[n], cams[j])
        used = {i for jj, i, _, _ in ins if jj == j}
        for i, (f, g, s0) in enumerate(ITEMS):
            g = stand(n, i, cams[j][9]); D = dirs(FAM[f][0], curve(f, k[f]) * (MIR if s0 < 0 else 1)) @ g.T
            P = D * height(f, D, sh)[:, None]
            if cam.facing(P, np.broadcast_to(g @ N0, P.shape)).min() < .1: continue
            cv2.polylines(im, [np.round(cam.project(P) * 16).astype(np.int32)], True, (0, 0, 0) if i in used else (255, 0, 255), 1, cv2.LINE_AA, 4)
        cv2.imwrite(f'{OUT}/fit_{n}.png', im)


if __name__ == '__main__':
    main()
