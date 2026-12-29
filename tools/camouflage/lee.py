"""Where the axes of the Lee cube lie: python tools/camouflage/lee.py
Photo 3 has its horizontal layers turned; photo 2 the same or others, and one half on its way round a level axis. The layers are found one by
one with the camera fitted in between. Then the half is tried round axes at the heights of the three visible cuts (0, 1, 2), at many angles."""
import sys, json, itertools
import numpy as np, cv2
sys.path[:0] = ['tools/camouflage', 'tools/bandaged']
import layover_mesh as LM
L = LM.L; OUT = 'fit-out/camouflage/layover/'; T = 600
base = LM.Mesh('leemcamouflagemmirrorm4x4x4~x~ppp'); J = json.load(open('fit-out/camouflage/mesh/leemcamouflagemmirrorm4x4x4~x~ppp.json'))
tri = np.array(J['p']).reshape(-1, 3, 3); own = np.array(J['piece']); mid = np.array(J['middle'])
keep = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) > 1e-9; tri, own = tri[keep], own[keep]
centre = {i: (tri[own == i].reshape(-1, 3).min(0) + tri[own == i].reshape(-1, 3).max(0)) / 2 for i in np.unique(own)}
C = np.array([centre[i] for i in own]); LAYER = np.select([C[:, 1] > 2, C[:, 1] > 1, C[:, 1] > 0], [0, 1, 2], 3)
def spin(p, a, deg, o=(0, 0, 0)):
    """Clockwise seen from the positive end."""
    t = -np.radians(deg); u, v = (a + 1) % 3, (a + 2) % 3; q = p - o; r = q.copy(); r[..., u] = np.cos(t) * q[..., u] - np.sin(t) * q[..., v]; r[..., v] = np.sin(t) * q[..., u] + np.cos(t) * q[..., v]; return r + o
def state(y, half=None):
    p = tri.copy()
    for k in range(4): on = LAYER == k; p[on] = spin(p[on], 1, y[k])
    if half:
        a, side, deg, h = half; c = p.reshape(len(p), 3, 3); ctr = {i: c[own == i].reshape(-1, 3).mean(0)[a] for i in centre}; on = np.array([ctr[i] for i in own]) * side > 0; p[on] = spin(p[on], a, deg, (0, h, 0))
    m = LM.Mesh.__new__(LM.Mesh); m.__dict__.update(base.__dict__); m.p = (p - mid).reshape(-1, 3); n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]; m.side = np.unique(np.round(n).astype(int), axis=0, return_inverse=True)[1].ravel(); return m
def photo(name, box):
    path = '../camo/photos/' + name + '.jpg'; im, fg, ok, bx = L.prepare(path, box, dict(hollow=1)); return path, im, fg, ok, bx
def value(m, c, ph): path, im, fg, ok, bx = ph; d, sil, pic = L.score(m, c, im, fg, ok, path); return d + .5 * sil + .01 * L.cuts(m, c, im), d, sil, pic
def camera(m, ph, start=None): path, im, fg, ok, bx = ph; return L.fit(m, im, fg, ok, bx, -30, 28, dict(near=3, hold='UF', hollow=1), start, 1.5, path)
def layers(ph, keep=10):
    """All 256 ways the four layers can stand, from one rough camera; the best get a camera of their own, and then single layers are tried again."""
    c0 = camera(state((0, 0, 0, 0)), ph); every = list(itertools.product((0, 90, 180, -90), repeat=4))
    first = sorted(every, key=lambda y: -value(state(y), c0, ph)[0])[:keep]
    # The bottom layer shows three thin columns and a thick one, so it has made a quarter turn against the top: such ones are always tried.
    first += [y for y in ((0, a, b, c) for a in (90, -90, 180) for b in (90, -90, 180) for c in (90, -90))]; best = []
    for y in dict.fromkeys(first):
        c = camera(state(y), ph); best.append((value(state(y), c, ph)[0], y, c))
    best.sort(key=lambda r: -r[0]); print('  from', [(r[1], round(float(r[0]), 3)) for r in best[:4]], flush=True); out = []
    for v, y, c in best[:3]:
        for sweep in range(3):
            near = [tuple(a if k == j else q for j, q in enumerate(y)) for k in range(4) for a in (0, 90, 180, -90)]; t = max(near, key=lambda q: value(state(q), c, ph)[0])
            if t == y: break
            ct = camera(state(t), ph, c); vt = value(state(t), ct, ph)[0]
            if vt <= v: break
            v, y, c = vt, t, ct
        out.append((v, y, c)); print(' ', y, round(float(v), 3), flush=True)
    v, y, c = max(out, key=lambda r: r[0]); return list(y), c
p3 = photo('tlee4x4x4camouflagemirrorcu-3', (.03, .12, .92, .9)); y, c = layers(p3); v = value(state(y), c, p3); cv2.imwrite(OUT + 'lee-3.png', v[3]); print('photo 3: layers', y, 'dice %.3f outline %.3f' % v[1:3])
json.dump(dict(y=y, dice=float(v[1])), open('fit-out/camouflage/lee.json', 'w'))
p2 = photo('tlee4x4x4camouflagemirrorcu-2', (.08, .13, .92, .87)); rows = []
for h in (0, 1, 2):
    for a, side in ((0, 1), (0, -1)):
        for deg in (-35, -25, -15, 15, 25, 35):
            m = state(y, (a, side, deg, h)); cc = camera(m, p2, c); w = value(m, cc, p2); rows.append((w[0], w[1], w[2], h, a, side, deg, cc))
rows.sort(key=lambda r: -r[0])
for h in (0, 1, 2): r = next(r for r in rows if r[3] == h); print('axis at', h, 'best', [round(float(x), 3) for x in r[:3]], r[3:7]); cv2.imwrite(OUT + f'lee-2-axis{h}.png', value(state(y, (r[4], r[5], r[6], h)), r[7], p2)[3])
