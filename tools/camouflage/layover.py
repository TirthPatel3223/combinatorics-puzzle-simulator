"""Lays the app's meshes over the photos of the camouflage puzzles, with the camera fit and the scores of tools/bandaged/layover.py.
  python tools/camouflage/layover.py names          writes what mesh.gen.ts has to make
  python tools/camouflage/layover.py [part of a photo's name...]   fits; NOWRONG=1 leaves the wrong model out, AGAIN=1 only does that for what is fitted already
A photo of a turned puzzle comes with all the ways its hidden cuts could lie; the best is right. fit-out/camouflage/layover/ has the pictures."""
import sys, json, os, itertools, time
import numpy as np, cv2
OUT = 'fit-out/camouflage/layover/'; os.makedirs(OUT, exist_ok=True)
W1, W2, W3, X4, L4, S4, S5 = 'witeden-camouflage-2x2x3-1', 'witeden-camouflage-2x2x3-2', 'witeden-camouflage-3x3x4', 'xu-mirror-camouflage-2x3x4', 'lee-camouflage-mirror-4x4x4', 'xu-stealth-4x4x4', 'xu-stealth-3x4x5'
MUSEUM = ['#1f63c8', '#b3202c', '#e9eaf2', '#2f8f1f', '#ff5a1c', '#f4d400']  # Badir's own copy of the 3x4x5
T = 450; b = lambda *q: tuple(v / T for v in q); s = lambda *q: tuple(v / 600 for v in q)
Q = (0, 90, 180, -90)
# mesh, photo, box, axis, angles of the layers from its positive end, axes that may be the other way round, more
P = [
 (W1, 'cubein-2x2x3', b(64, 35, 384, 410), 0, [], '', {}), (W1, 'cubein-2x2x3-2', b(62, 50, 380, 410), 0, [], '', {}), (W1, 'm03846-01', b(48, 0, 402, 446), 0, [], '', {}),
 (W1, 'm03846-03', b(10, 0, 440, 446), 0, [0, -90], 'y', {}),
 (W2, 'm03847-01', b(40, 0, 412, 448), 0, [], '', {}),
 (W2, 'm03847-04', b(18, 0, 432, 448), 0, [], '', dict(states=[(m, 'Bw', a, (1, f, 1)) for m in ('2D', "2D'") for a in (-35, 35) for f in (1, -1)])),
 (W3, 'cubein-3x3x4', b(70, 55, 382, 410), 0, [], '', {}), (W3, 'cubein-3x3x4-1', b(72, 70, 382, 412), 0, [], '', {}), (W3, 'm03852-01', b(28, 0, 422, 448), 0, [], '', {}),
 (W3, 'm03852-05', b(15, 0, 436, 448), 0, [0, 0, -90], 'z', {}),
 (W3, 'm03852-02', b(60, 0, 412, 448), 0, [], '', dict(states=[('', 'D', a, (f, 1, 1)) for a in (-65, 65) for f in (1, -1)])), (W3, 'm03852-03', b(34, 0, 416, 448), 0, [], '', dict(states=[('', 'Dw', a, (f, 1, 1)) for a in (-25, 25) for f in (1, -1)])),
 (S4, 's444-1', b(30, 8, 436, 440), 0, [], '', dict(near=.47)), (S4, 's444-2', b(16, 10, 428, 442), 0, [], '', dict(near=.47)), (S4, 's444-6', b(20, 15, 424, 440), 0, [], '', dict(near=.47)), (S4, 'txumodstealth4x4x4stickered-1', b(52, 36, 398, 412), 0, [], '', dict(near=3)),
 (S4, 's444-3', b(16, 6, 412, 436), 1, [-90, 0, 0, 0], 'xz', dict(near=.47)), (S4, 's444-5', b(34, 14, 408, 432), 1, [0, 90, 180, 90], 'xz', dict(near=.47)),
 (S4, 'txumodstealth4x4x4stickered-2', b(38, 42, 412, 408), 2, [0, -90, 180, 90], '', dict(near=3)), (S4, 'txumodstealth4x4x4stickered-3', b(74, 36, 378, 412), 0, [-90, 180, 90, 0], '', dict(near=3)), (S4, 'txumodstealth4x4x4stickered-4', b(38, 50, 414, 400), 1, [-90, 180, 90, 0], '', dict(near=3)),
 (S5, 's345-5', b(36, 58, 410, 400), 0, [], '', {}), (S5, 's345-6', b(38, 52, 408, 392), 0, [], '', {}), (S5, 'm06553-01', b(38, 0, 412, 448), 0, [], '', dict(colors=MUSEUM)),
 (S5, 'm06553-03', b(6, 0, 442, 448), 0, [0, -90, 180, 90, 0], 'z', dict(colors=MUSEUM)), (S5, 'm06553-02', b(20, 0, 428, 448), 0, [0, 180, 0, 180, 0], 'z', dict(colors=MUSEUM)),
 (X4, 'xu234-1', s(47, 22, 575, 582), 0, [], '', dict(near=.6, hold='UF')), (X4, 'xu234-2', None, 0, [], '', {'in': (.02, .02, .98, .93), **dict(near=.5, hold='FL')}), (X4, 'xu234-5', None, 0, [], '', {'in': (.02, .02, .98, .93), **dict(near=.5, hold='RF')}),
 (L4, 'tlee4x4x4camouflagemirrorcu-1', s(70, 50, 530, 548), 0, [], '', dict(near=3, hold='UF')), (L4, 'lee-cubicle', (.525, .245, .95, .8425), 0, [], '', dict(near=2, hold='UF')),
]
def names(row):
    """Every way the hidden cuts of the axes across the turn could lie."""
    mesh, photo, box, axis, angles, free, more = row; out = []
    if more.get('states'): return [dict(name=f"{mesh}~~{m.replace(chr(39), 'i')}_{g}{a}_{''.join('p' if q > 0 else 'm' for q in f)}", id=mesh, flip=f, axis=0, angles=[], moves=m, last=[g, a]) for m, g, a, f in more['states']]
    for signs in itertools.product((1, -1), repeat=len(free)):
        flip = [1, 1, 1]
        for a, g in zip(free, signs): flip['xyz'.index(a)] = g
        # the turning axis itself: turned layers are counted from its positive end either way
        out.append(dict(name=f"{mesh}~{'xyz'[axis]}{'_'.join(map(str, angles))}~{''.join('+' if f > 0 else '-' for f in flip)}".replace('+', 'p').replace('-', 'm'), id=mesh, flip=flip, axis=axis, angles=angles))
    return out
if __name__ == '__main__':
    if sys.argv[1:] == ['names']:
        want = {n['name']: n for r in P for n in names(r)}; json.dump(list(want.values()), open('fit-out/camouflage/wanted.json', 'w')); print(len(want), 'meshes'); sys.exit()
    sys.path.insert(0, 'tools/camouflage'); from layover_mesh import L, Mesh
    f = OUT + 'scores.json'; done = json.load(open(f)) if os.path.exists(f) else {}
    for row in P:
        mesh, photo, box, axis, angles, free, more = row
        if sys.argv[1:] and not any(a in photo + ' ' + mesh for a in sys.argv[1:]): continue
        # RUN=name: what that run has done already is left alone, so a stopped run goes on.
        run = os.environ.get('RUN')
        if run and done.get(photo, {}).get('run') == run: continue
        t0 = time.time(); path = '../camo/photos/' + photo + '.jpg'; more = dict(more); colors = more.pop('colors', None); im, fg, ok, bx = L.prepare(path, box, more)
        def best(m, start=None):
            out = [(L.score(m, c, im, fg, ok, path), c) for c in (L.fit(m, im, fg, ok, bx, -45, 30, more, start, o, path) for o in (1.5, .5))]; return max(out, key=lambda q: q[0][0])
        tries = {}
        again = done.get(photo) if os.environ.get('AGAIN') else None
        for n in names(row):
            if again and n['name'] != again['state']: continue
            m = Mesh(n['name'], colors=colors); (d, sil, pic), c = (lambda c: (L.score(m, c, im, fg, ok, path), c))(np.array(again['cam'])) if again and again.get('cam') else best(m); tries[n['name']] = (d, sil, c, m); cv2.imwrite(OUT + photo + ('' if not free and 'states' not in more else '~' + n['name'].split('~')[-1]) + '.png', pic)
        name = max(tries, key=lambda k: tries[k][0]); d, sil, c, m = tries[name]; r = dict(mesh=mesh, dice=round(float(d), 3), outline=round(float(sil), 3), cuts=round(float(L.cuts(m, c, im)), 1), turned=bool(angles or 'states' in more), state=name, cam=[round(float(v), 5) for v in c], others=again['others'] if again else {k.split('~')[-1]: round(float(v[0]), 3) for k, v in tries.items()})
        if not os.environ.get('NOWRONG'): w = Mesh(name, True, colors); (dw, _, _), cw = best(w, c); r.update(wrong=round(float(dw), 3), cuts_wrong=round(float(L.cuts(w, cw, im)), 1))
        r['run'] = run; done[photo] = r; json.dump(done, open(f, 'w'), indent=1); print(photo, r, '%.0f s' % (time.time() - t0), flush=True)
