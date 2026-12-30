"""Finds the mechanisms on the graphics card: many starts in one batch, all photos of a puzzle together, and the places without a
piece counted as dark.  python tools/ghosts/hunt.py <name> ...   (tools/ghosts/fits.py then fits the shape of the cut)."""
import sys; sys.path.insert(0, 'tools/ghosts')
from fits import *
HOLES = {'copter': lambda s: torch.minimum(s.max(2).values, -torch.stack([torch.minimum(s[..., i], s[..., j]) for i in range(12) for j in range(i) if abs(np.dot(EDGE[i], EDGE[j])) < 1e-6]).max(0).values), 'kilo': lambda s: s.topk(3, 2).values[..., 2]}
def mech(axes, pre=(), holes=None):
    """The room to the nearest groove for a batch of mechanisms. s: how far inside each layer a point is; holes(s) < 0: no piece there."""
    A = T(axes)
    def go(x, P, n):
        R = rots(x['r']).transpose(1, 2); B = len(R); a = A[None] @ R; P = P[None] - x['c'][:, None]; n = n[None].expand(B, -1, 3); room = None; w = x['w'] if 'w' in x else torch.full((B,), math.pi / 2, device=DEV)
        def cut(js): k = a[:, js]; g, d = cone_room(k * x['p'][:, None, None], k, w[:, None].expand(-1, len(js)), P, n); return g, d
        for m in reversed(range(len(pre))):
            g, d = cut([pre[m]]); room = d[..., 0] if room is None else torch.minimum(room, d[..., 0]); M = rots(a[:, pre[m]] * x['a'][:, m, None]); i = g[..., :1] < 0; P = torch.where(i, P @ M, P); n = torch.where(i, n @ M, n)
        g, d = cut(list(range(len(axes)))); o = d.min(2).values; room = o if room is None else torch.minimum(room, o)
        return room if holes is None else torch.minimum(room, HOLES[holes](torch.where(g < 0, d, -d)))
    return go
class View:
    def __init__(self, ph, body, dark): self.ph, self.body, self.dark, self.g, self.c = ph, body, dark, torch.eye(3, device=DEV), {}
    def at(self, size, blur, rim=.05):
        k = (size, blur)
        if k not in self.c:
            lab, xy, w, (H, W) = self.ph.level(size, 0); hit, face, _, edge, _, _, _, P = shoot(dict(body=self.body, cuts=[]), self.ph.cam, xy); n = torch.stack([gap(s, P)[1] for s in self.body]).gather(0, face[None, :, None].expand(1, len(P), 3))[0]
            K = ((hit & (edge > rim)).float() * w.reshape(-1)).reshape(1, H, W); r = int(3 * blur); q = torch.arange(-r, r + 1, device=DEV).float(); q = torch.exp(-q * q / 2 / blur ** 2); q = q / q.sum(); bl = lambda a: torch.nn.functional.conv2d(torch.nn.functional.conv2d((a.reshape(-1, H, W) * K)[:, None], q[None, None, None], padding=(0, r)), q[None, None, :, None], padding=(r, 0))[:, 0]
            t = bl(self.dark(lab)).reshape(1, -1); wt = K.reshape(1, -1); t0 = (t - (t * wt).sum() / wt.sum()) * wt; on = wt[0] > 0; self.c[k] = (P[on], n[on], on, bl, wt, t0, (t0 * t0).sum())
        return self.c[k]
    def score(self, m, x, size, blur, b, soft, turn=None):
        P, n, on, bl, wt, t0, tt = self.at(size, blur); g = self.g if turn is None else turn; v = torch.sigmoid((b - m(x, P @ g.T, n @ g.T)) / soft); full = torch.zeros(len(v), len(on), device=DEV); full[:, on] = v; q = bl(full).reshape(len(v), -1); q0 = (q - (q * wt).sum(1, True) / wt.sum()) * wt; return (q0 * t0).sum(1) / ((q0 * q0).sum(1) * tt + 1e-9).sqrt()
def climb(views, m, starts, fixed=(), steps=40, size=90, blur=2., soft=.03, b=.05, lr=.03, chunk=64):
    out = []; N = len(next(iter(starts.values())))
    for s in range(0, N, chunk):
        x = {q: torch.tensor(np.asarray(v[s:s + chunk], np.float32), device=DEV, requires_grad=q not in fixed) for q, v in starts.items()}; o = torch.optim.Adam([v for v in x.values() if v.requires_grad], lr=lr); best = None
        for i in range(steps):
            for g in o.param_groups: g['lr'] = lr * (.08 + .92 * (1 - i / steps))
            c = sum(v.score(m, x, size, blur, b, soft) for v in views) / len(views); now = {q: v.detach().clone() for q, v in x.items()}; d = c.detach()
            if best is None: best = [d.clone(), now]
            else: up = d > best[0]; best = [torch.where(up, d, best[0]), {q: torch.where(up.reshape(-1, *[1] * (v.dim() - 1)), now[q], v) for q, v in best[1].items()}]
            o.zero_grad(); (-c.sum()).backward()
            for v in x.values():
                if v.grad is not None: v.grad.nan_to_num_(0)
            o.step()
        out += [(best[0][j].item(), {q: v[j].cpu().numpy() for q, v in best[1].items()}) for j in range(len(d))]
    out.sort(key=lambda t: -t[0] if t[0] == t[0] else 9); return out
def seen(views, m, x, path):
    rows = []
    for v in views:
        lab, xy, w, (H, W) = v.ph.level(520, 0); hit, face, _, edge, _, _, _, P = shoot(dict(body=v.body, cuts=[]), v.ph.cam, xy); n = torch.stack([gap(s, P)[1] for s in v.body]).gather(0, face[None, :, None].expand(1, len(P), 3))[0]
        with torch.no_grad(): r = m({k: T(np.asarray(q, np.float32))[None] for k, q in x.items()}, P @ v.g.T, n @ v.g.T)[0]
        im = cv2.resize(v.ph.raw, (W, H), interpolation=cv2.INTER_AREA); o = im.copy(); f = lambda t: (t & hit).reshape(H, W).cpu().numpy(); o[f((r < .012) & (r >= 0))] = (255, 0, 255); h = f(r < 0); o[h] = o[h] // 2 + np.array((0, 110, 0), np.uint8); o[w.cpu().numpy() < .5] //= 2; q = np.full((520, 1048, 3), 255, np.uint8); q[:H, :W] = im; q[:H, 524:524 + W] = o; rows.append(q)
    if len(rows) > 1 and len(rows) % 2: rows.append(np.full_like(rows[0], 255))
    cv2.imwrite(path, np.vstack([np.hstack(rows[i:i + 2]) for i in range(0, len(rows), 2)]) if len(rows) > 1 else rows[0])
def say(s, x, pre=()): return f"{s:.4f} pre {list(pre)} {[] if 'a' not in x else np.degrees(x['a']).round(1).tolist()} " + ' '.join(f'{k}={np.round(v, 3).tolist()}' for k, v in x.items() if k != 'a')
def keep(name, views, pre, x, score, holes, axes):
    json.dump(dict(pre=list(pre), x={k: np.asarray(v).tolist() for k, v in x.items()}, score=float(score), turns={v.key: v.g.cpu().numpy().tolist() for v in views}), open(OUT + name + 'h.json', 'w'), indent=1); seen(views, mech(axes, pre, holes), x, OUT + name + 'h.png')
def begin(name, views, axes, starts, G, fixed=(), holes=None, b=.05, k=4, chunk=64):
    """From many starts on the first photo(s)."""
    m = mech(axes, (), holes); a = climb(views, m, starts, fixed, 45, 80, 2.2, .04, b, .03, chunk); top = best_of(a, G, 32); print(name, 'coarse', [round(t[0], 3) for t in top[:12]], flush=True)
    q = best_of(climb(views, m, {f: np.stack([t[1][f] for t in top]) for f in starts}, fixed, 80, 140, 1.6, .02, b, .01, 16), G, k)
    for t in q: print('  ', say(*t), flush=True)
    keep(name, views, (), q[0][1], q[0][0], holes, axes); return q
def grow(name, views, axes, beam, angles, fixed=(), holes=None, b=.04, rounds=6, wide=3, more=.004):
    """Adds turns made before the shaping, one at a time at every place in the list, keeping the `wide` best lists. beam: [(score, pre, x)]"""
    ang = np.radians(angles); B = len(ang); done = set(); best = None
    def fine(pre, x, steps=70): c, y = climb(views, mech(axes, pre, holes), {f: np.asarray(v, np.float32)[None] for f, v in x.items()}, fixed, steps, 150, 1.6, .02, b, .008)[0]; return c, pre, y
    beam = sorted([fine(p, {**x, 'a': np.asarray(x.get('a', np.zeros(0)))}) for _, p, x in beam], key=lambda t: -t[0]); best = beam[0]; print(name, 'start', say(best[0], best[2], best[1]), flush=True); keep(name, views, best[1], best[2], best[0], holes, axes)
    for r in range(rounds):
        res = []
        for _, pre, x in beam:
            for at in range(len(pre) + 1):
                for j in range(len(axes)):
                    if j in pre[max(0, at - 1):at + 1]: continue
                    q = tuple(pre[:at]) + (j,) + tuple(pre[at:]); st = {f: np.repeat(np.asarray(v)[None], B, 0) for f, v in x.items() if f != 'a'}; st['a'] = np.stack([np.insert(x['a'], at, v) for v in ang]); g = climb(views, mech(axes, q, holes), st, fixed, 26, 90, 2., .03, b, .025)
                    res += [(c, q, y) for c, y in g[:2]]
                    if at < len(pre) or 'r' in fixed: continue
                    A = np.asarray(axes); R = Rn.from_rotvec(x['r']); far = [i for i, k in enumerate(pre) if A[k] @ A[j] < -.999]   # the same, but the rest turns and the layer stays: a layer across from it goes along
                    for sg in ((1, -1) if far else (0,)):
                        t = dict(st, a=st['a'].copy()); t['r'] = np.stack([(Rn.from_rotvec(-v * R.apply(A[j])) * R).as_rotvec() for v in ang])
                        for i in far: t['a'][:, i] += sg * ang
                        g = climb(views, mech(axes, q, holes), t, fixed, 26, 90, 2., .03, b, .025); res += [(c, q, y) for c, y in g[:2]]
        res.sort(key=lambda t: -t[0]); pick = []
        for t in res:
            if all(t[1] != o[1] or np.abs(t[2]['a'] - o[2]['a']).max() > .08 for o in pick): pick.append(t)
            if len(pick) == 10: break
        nxt = sorted([fine(p, x) for _, p, x in pick], key=lambda t: -t[0]); beam = []
        for t in nxt:
            if all(set(t[1]) != set(o[1]) or np.abs(np.sort(t[2]['a']) - np.sort(o[2]['a'])).max() > .05 for o in beam): beam.append(t)
            if len(beam) == wide: break
        for t in beam: print(name, 'round', r, say(t[0], t[2], t[1]), flush=True)
        if beam[0][0] < best[0] + more: break
        best = beam[0]; keep(name, views, best[1], best[2], best[0], holes, axes)
    return best
def view(key, body, dark): v = View(photo_of(key), body, dark); v.key = key; return v
def join(views, news, G, axes, pre, x, holes, b=.04):
    """Turns each new photo's camera by the body's rotation that fits best, and adds it."""
    m = mech(axes, pre, holes); X = {k: T(np.asarray(v, np.float32))[None] for k, v in x.items()}
    for v in news:
        with torch.no_grad(): s = [v.score(m, X, 160, 2., b, .025, T(np.asarray(g, np.float32))).item() for g in G]
        o = np.argsort(s)[::-1]; v.g = T(np.asarray(G[o[0]], np.float32)); print('  ', v.key, 'best turns', np.round(np.array(s)[o[:4]], 3).tolist(), flush=True); views.append(v)
    return views
violet = lambda l: ((-l[..., 2] - .12) / .25).clamp(0, 1); gold = lambda l: ((.42 - l[..., 0]) / .25).clamp(0, 1)
def rand(n, c=0., w=(90, 90), p=(0., 0.), turn=True, seed=0): s = random(n, c, w, p, turn, seed); s['a'] = np.zeros((n, 0)); return s
def go_mega():
    v = [view('mega1', DODB, plastic)]; q = begin('mega', v, DODECA, rand(600, .35, (45, 80), (0, .4), False), [np.eye(3)], ('r',))[0]; join(v, [view(k, DODB, plastic) for k in ('mega2', 'mega3')], G60, DODECA, (), q[1], None); grow('mega', v, DODECA, [(0, (), q[1])], [0], ('r',), rounds=0)
def go_kilo():
    v = [view('kilo2', CUBB, plastic)]; q = begin('kilo', v, DODECA, rand(6000, .4, (56, 61), (-.03, .03)), G60, (), 'kilo', k=6, chunk=64)
    join(v, [view(k, CUBB, plastic) for k in ('kilo1', 'kilo3', 'kilo4')], G24, DODECA, (), q[0][1], 'kilo'); grow('kilo', v, DODECA, [(0, (), q[0][1])], [0], (), 'kilo', rounds=0)
def go_cmirror():
    v = [view('cmi1', CUBB, violet)]; q = begin('cmirror', v, EDGE, rand(700, .3, (42, 75), (-.3, .4), False), [np.eye(3)], ('r',), 'copter', chunk=48)[0]; join(v, [view(k, CUBB, violet) for k in ('cmi2', 'cmi3')], G24, EDGE, (), q[1], 'copter'); grow('cmirror', v, EDGE, [(0, (), q[1])], [0], ('r',), 'copter', rounds=0)
def go_rhomdo():
    d = json.load(open(OUT + 'rhomdo1.json')); v = [view('rho1', TRDB, yellow)]; x = {k: np.array(q) for k, q in d['x'].items()}; join(v, [view(k, TRDB, yellow) for k in ('rho2', 'rho3')], SETS['rhomdo'][2], OCTA, d['pre'], x, None); grow('rhomdo', v, OCTA, [(0, tuple(d['pre']), x)], range(-56, 57, 8), ('c', 'p'), rounds=2)
def go_fto():
    d = json.load(open(OUT + 'fto1.json')); v = [view('fto6', DODB, black)]; best = grow('fto', v, OCTA, [(0, tuple(d['pre']), {k: np.array(q) for k, q in d['x'].items()})], range(-56, 57, 8), ('c',), b=.03)
    join(v, [view(k, DODB, black) for k in ('fto4', 'fto5', 'fto3', 'fto1', 'fto2')], G60, OCTA, best[1], best[2], None, .03); grow('fto', v, OCTA, [best], range(-56, 57, 8), ('c',), b=.03)
def go_cghost():
    v = [view('cgh2', CUBB, plastic)]; x = dict(r=np.array([-.01, -.01, -1.55]), c=np.zeros(3), w=np.array(.9), p=np.array(0.), a=np.zeros(0)); best = grow('cghost', v, EDGE, [(0, (), x), (0, (), {**x, 'r': np.array([0, 0, 1e-3])})], range(-78, 79, 12), ('c',), 'copter')
    join(v, [view(k, CUBB, plastic) for k in ('cgh1', 'cgh3')], G24, EDGE, best[1], best[2], 'copter'); grow('cghost', v, EDGE, [best], range(-78, 79, 12), ('c',), 'copter')
def go_hexa():
    v = [view('hexa102', CUBB, gold)]; q = begin('hexa', v, DODECA, rand(5000, 0, (40, 90), (0, .5)), G60, ('c',), k=5, chunk=96); best = grow('hexa', v, DODECA, [(0, (), t[1]) for t in q], range(-32, 33, 8), ('c',), wide=5)
    join(v, [view(k, CUBB, gold) for k in ('hexa016', 'hexa020', 'hexa140', 'hexa014', 'hexa010', 'hexa053')], G24, DODECA, best[1], best[2], None); grow('hexa', v, DODECA, [best], range(-32, 33, 8), ('c',))
def odd_one(name, views, v, G, axes, pre, x, holes, angles, fixed, b=.04):
    """A photo that does not fit in any of the body's rotations: tries all of them, each with one more turned layer."""
    ang = np.radians(angles); got = []; best = None
    for at in (0, len(pre)):
        for j in range(len(axes)):
            q = tuple(pre[:at]) + (j,) + tuple(pre[at:]); m = mech(axes, q, holes); X = {k: T(np.repeat(np.asarray(w, np.float32)[None], len(ang), 0)) for k, w in x.items() if k != 'a'}; X['a'] = T(np.stack([np.insert(x['a'], at, w) for w in ang]).astype(np.float32))
            with torch.no_grad():
                for i, g in enumerate(G): c = v.score(m, X, 100, 2., b, .035, T(np.asarray(g, np.float32))); got += [(c[k].item(), i, q, {f: w[k].cpu().numpy() for f, w in X.items()}) for k in c.argsort(descending=True)[:2].tolist()]
    got.sort(key=lambda t: -t[0]); fine = []
    for c, i, q, y in got[:24]: v.g = T(np.asarray(G[i], np.float32)); s, z = climb(views + [v], mech(axes, q, holes), {k: np.asarray(w)[None] for k, w in y.items()}, fixed, 50, 140, 1.6, .02, b, .01)[0]; fine.append((s, i, q, z))
    fine.sort(key=lambda t: -t[0])
    for s, i, q, z in fine[:6]: print(name, v.key, 'turned', i, say(s, z, q), flush=True)
    s, i, q, z = fine[0]; v.g = T(np.asarray(G[i], np.float32)); views.append(v); return s, q, z
def go_cghost2():
    d = json.load(open(OUT + 'cghosth.json')); i = [k for k, a in enumerate(d['x']['a']) if abs(a) > .1]; pre = [d['pre'][k] for k in i]; x = {k: np.array(v) for k, v in d['x'].items()}; x['a'] = x['a'][i]; v = [view('cgh2', CUBB, plastic)]
    join(v, [view('cgh1', CUBB, plastic)], G24, EDGE, pre, x, 'copter'); best = odd_one('cghost', v, view('cgh3', CUBB, plastic), G24, EDGE, pre, x, 'copter', range(-84, 85, 6), ('c',)); grow('cghost', v, EDGE, [best], range(-78, 79, 12), ('c',), 'copter', rounds=2)
def settle(name, good, odd, axes, holes, dark, angles, G):
    """Seats one photo anew: every rotation of the body with the layers known so far, and with one more turned layer."""
    d = json.load(open(OUT + name + 'h.json')); i = [k for k, a in enumerate(d['x']['a']) if abs(a) > .1]; pre = tuple(d['pre'][k] for k in i); x = {k: np.array(v) for k, v in d['x'].items()}; x['a'] = x['a'][i]; views = []
    for k in good: v = view(k, CUBB, dark); v.g = T(np.array(d['turns'][k], np.float32)); views.append(v)
    v = view(odd, CUBB, dark); m = mech(axes, pre, holes); n = [None]
    s, x = climb(views, m, {k: np.asarray(w)[None] for k, w in x.items()}, ('c',), 50, 140, 1.6, .02, .04, .008)[0]; print(name, 'without', odd, say(s, x, pre), flush=True); X = {k: T(np.asarray(w, np.float32))[None] for k, w in x.items()}
    with torch.no_grad(): c = [v.score(m, X, 200, 1.5, .04, .02, T(np.asarray(g, np.float32))).item() for g in G]
    o = np.argsort(c)[::-1]; print('  ', odd, 'as it is', [(int(k), round(c[k], 3)) for k in o[:5]], flush=True)
    s, q, z = odd_one(name, views, v, G, axes, pre, x, holes, angles, ('c',)); keep(name + 'x', views, q, z, s, holes, axes); return views, s, q, z
def go_settle(): settle('cghost', ('cgh2', 'cgh3'), 'cgh1', EDGE, 'copter', plastic, range(-84, 85, 6), G24)
def go_seats():
    """Which sides of the cube the frames show, and how well each fits in every seat."""
    d = json.load(open(OUT + 'hexah.json')); i = [k for k, a in enumerate(d['x']['a']) if abs(a) > .1]; pre = tuple(d['pre'][k] for k in i); x = {k: np.array(v) for k, v in d['x'].items()}; x['a'] = x['a'][i]; m = mech(DODECA, pre, None); X = {k: T(np.asarray(w, np.float32))[None] for k, w in x.items()}
    for k in ('hexa102', 'hexa016', 'hexa020', 'hexa140', 'hexa014', 'hexa010', 'hexa053'):
        v = view(k, CUBB, gold)
        with torch.no_grad(): c = [v.score(m, X, 200, 1.5, .04, .02, T(np.asarray(g, np.float32))).item() for g in G24]
        o = np.argsort(c)[::-1]; print(k, 'known', np.array(d['turns'].get(k, 0)).astype(int).tolist()); [print('   seat', int(n), round(c[n], 3), np.round(G24[n]).astype(int).tolist()) for n in o[:4]]
if __name__ == '__main__':
    import time, traceback
    for a in sys.argv[1:]:
        t = time.time()
        try: globals()['go_' + a]()
        except Exception: traceback.print_exc()
        print(a, 'took', round(time.time() - t), 's; card used at most', round(torch.cuda.max_memory_allocated() / 1e9, 2) if DEV == 'cuda' else 0, 'GB', flush=True)
