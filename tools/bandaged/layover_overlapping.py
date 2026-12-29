"""Layovers of the Overlapping Cube family, one photo after another in one process (after overlapping.ts).
  python tools/bandaged/layover_overlapping.py [part of a name...]           scores, and the same with a wrong model
  RADII=1.85,1.9,1.95 python tools/bandaged/layover_overlapping.py [...]     only how well each radius of the ball fits
Photos lie in dev-assets/tony29/photos: tony-* = TheCubicle, lm_* = Los Mundos de Rubik, ci_* = CubeIn."""
import sys, os, json
sys.path.insert(0, 'tools/bandaged'); import layover as L, cv2
cv2.setNumThreads(1)
UP = (0, 1, 0); D = '../tony29/photos/'
def ph(mesh, photo, box, at, **more): return (mesh, D + photo, box, 0, 0, {'at': (at, UP), 'hollow': 1, **more})
MINE = [
    ph('tony-ball-in-cube', 'lm_bic_2545.jpg', (.144, .125, .875, .875), (-.12, .45, 1)),
    ph('tony-ball-in-cube@chequer', 'tony-ball-in-cube_0.jpg', (.505, .19, .975, .885), (1, .7, 1)),
    ph('tony-v-dome-cube', 'lm_dome_4450.jpg', (.087, .055, .923, .955), (-.5, .35, 1)),
    ph('tony-v-dome-cube@base', 'tony-v-dome-cube_0.jpg', (.522, .245, .963, .875), (1, .5, 1)),
    ph('tony-v-robot-cube@head', 'tony-v-robot-cube_0.jpg', (.515, .245, .953, .85), (1, .5, 1)),
    ph('tony-v-robot-cube@other', 'lm_rob_4459.jpg', (.05, .06, .98, .955), (-.5, .45, 1)),
    ph('tony-v-robot-cube@plain', 'lm_rob_4460.jpg', (.045, .06, .935, .925), (-.4, .35, 1)),
    ph('tony-v-robot-cube@half', 'ci_rob_0.jpg', (.415, .35, .94, .857), (.6, .6, 1), swap={0: 3, 1: 2, 2: 1, 3: 0, 4: 5, 5: 4}),
    ph('tony-trophy-infinity-cube', 'tony-trophy-infinity-cube_0.jpg', (.515, .245, .96, .868), (1, .45, 1)),
    ph('tony-trophy-infinity-cube', 'lm_inf_4453.jpg', (.04, .055, .945, .932), (-.6, .4, 1)),
]
L.P = MINE; L.OUT = 'fit-out/bandaged/overlapping/'; os.makedirs(L.OUT, exist_ok=True); L.OLD = {}
if __name__ == '__main__':
    radii = os.environ.get('RADII'); file = L.OUT + 'scores.json'; old = json.load(open(file)) if os.path.exists(file) else {}
    for n, p in enumerate(MINE):
        if sys.argv[1:] and not any(a in p[0] + ' ' + p[1] for a in sys.argv[1:]): continue
        if radii:
            # The camera of the app's own radius is where the fits of the others start.
            os.environ['NOWRONG'] = '1'; os.environ['TRY'] = ''; out = []; q = L.one(n); L.OLD[q['key']] = q; q0 = q['right']; p[5]['lens'] = (1,)
            for r in radii.split(','): os.environ['TRY'] = '~' + r; q = L.one(n); out.append(f"{r}: {q['right']:.4f}/{q['outline']:.4f}/{q['cuts']:.0f}")
            print(p[0], p[1].split('/')[-1], f"own {q0:.4f}", ' '.join(out), flush=True); continue
        q = L.one(n); old[p[1]] = q; json.dump(old, open(file, 'w'))
        print(f"{n:2d} {p[0]:32s} {p[1][17:]:32s} dice {q['right']:.3f} wrong {q['wrong']:.3f} outline {q['outline']:.3f} cuts {q['cuts']:.0f} / {q.get('cuts_wrong', 0):.0f}", flush=True)
