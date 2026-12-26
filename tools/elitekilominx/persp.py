"""Fit the Elite Kilominx's cuts and sticker margins to whole photos, through a perspective camera.

fit.py settles which surfaces the cuts are (two planes and the Kilominx's cone) but not their exact size: one
flattened face cannot tell a small margin at the dodecahedron's edges from a slightly bigger face. The
neighbouring faces can. The camera, the outline and the ray casting are the Master Kilominx's
(tools/masterkilominx/persp.py, which explains them); only the stickers and the numbers fitted differ.
k02 is left out: its front layer is part way through a turn, so it is not a plain dodecahedron.

    python -I tools/elitekilominx/persp.py          # fits, and writes fit-out/elite-kilominx/persp.json
"""

import importlib.util
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit  # noqa: E402  (this puzzle's; the module loaded below then uses it too)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

_spec = importlib.util.spec_from_file_location('master_persp', os.path.join(fit.ROOT, 'tools', 'masterkilominx', 'persp.py'))
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)

NAMES = ('k00', 'k01', 'p03', 'p02')
FIT = ('k00', 'k01')

# rough outline of the puzzle in each photo, resized to 900 wide
base.ROUGH = {
    'k00': [(157, 264), (323, 235), (489, 250), (607, 333), (652, 470), (650, 616), (513, 793), (337, 855), (166, 793),
            (20, 610), (23, 460)],
    'k01': [(215, 133), (401, 127), (577, 141), (640, 215), (720, 470), (607, 690), (401, 759), (176, 724), (78, 607),
            (16, 489), (78, 313)],
    'p03': [(225, 157), (440, 88), (656, 166), (798, 362), (798, 558), (744, 646), (460, 808), (196, 675), (94, 548),
            (98, 372)],
    'p02': [(225, 157), (446, 88), (656, 166), (793, 352), (798, 568), (744, 646), (450, 808), (186, 656), (102, 548),
            (102, 362)],
}

# the two planes on a face (from its middle towards the neighbour), the inner cone, margins, corner radius
SHAPE0 = np.array([0.44, 0.27, np.radians(58.5), 0.02, 0.022, 0.028])
LO = np.array([0.36, 0.2, 0.95, 0.0, 0.0, 0.003])
HI = np.array([0.56, 0.36, 1.1, 0.12, 0.06, 0.1])
SCALE = np.array([0.005, 0.005, 0.005, 0.005, 0.003, 0.005])
NS = len(SHAPE0)
NP = base.NPOSE

# the side faces are paler in these photos than in the Master Kilominx's
base.ANY = lambda h, s, v: ((v > 150) & (s < 50)) | ((s > 65) & (v > 75))

# k00's puzzle stands in front of its box, which the automatic outline runs into: its outline by hand
_auto = base.outline
_HAND = {'k00': [(150, 262), (333, 235), (528, 262), (618, 440), (655, 612), (515, 795), (338, 856), (163, 793), (21, 607),
                 (75, 420)]}


def _outline(im, name):
    if name not in _HAND:
        return _auto(im, name)
    sil = np.zeros(im.shape[:2], np.uint8)
    cv2.fillConvexPoly(sil, np.array(_HAND[name], np.int32), 1)
    return sil


base.outline = _outline


class Shot(base.Shot):
    def model(self, pose, shape, pix=None, blur=None):
        pix = self.pix if pix is None else pix
        blur = self.blur if blur is None else blur
        face, P, tilt = self.cast(pose, pix)
        out = np.zeros(len(pix))
        on = face >= 0
        u = np.einsum('nij,nj->ni', base.BASES[face[on]], P[on] - base.NORMALS[face[on]])
        sd = fit.sticker_sdf(('plane', 'plane', 'cone'), shape[:3], shape[3:], u)
        size = np.exp(pose[6]) / np.linalg.norm(pose[3:6])  # pixels per model unit
        out[on] = np.clip(0.5 + sd * size * np.sqrt(np.maximum(tilt[on], 0.05)) / blur, 0, 1)
        return out


def solve(shots, evals=25):
    n = len(shots)
    free = np.full(NP * n, np.inf)
    part = lambda x, i: x[NS + NP * i:NS + NP * (i + 1)]
    sol = base.run(
        lambda x: np.concatenate([base.misfit(s, part(x, i), x[:NS]) for i, s in enumerate(shots)]),
        np.r_[SHAPE0, np.concatenate([s.pose for s in shots])],
        np.r_[LO, -free], np.r_[HI, free], np.r_[SCALE, np.tile(base.POSE_SCALE, n)], evals)
    return sol.x[:NS], [part(sol.x, i) for i in range(n)], float(sol.cost)


def aligned(name):
    """The photo with its camera found from every face in view, from a coarse blur to a fine one."""
    s = Shot(name, samples=16000)
    for blur in (10.0, 5.0, 2.5):
        s.choose(s.pose, False, blur)
        base.fit_pose(s, SHAPE0, 20)
    s.choose(s.pose, False)
    shape, poses, cost = solve([s])
    s.pose = poses[0]
    return s, shape, cost


def describe(shape):
    d = lambda x: np.cos(fit.ALPHA) + x * np.sin(fit.ALPHA)
    return (f'planes {d(shape[0]):.4f} {d(shape[1]):.4f} inner cone {np.degrees(shape[2]):.2f} '
            f'margins edge {shape[3]:.4f} cut {shape[4]:.4f} radius {shape[5]:.4f}')


def main():
    out = {}
    with ProcessPoolExecutor(len(NAMES)) as pool:
        found = list(pool.map(aligned, NAMES))
        shots = [s for s, _, _ in found]
        for s, shape, cost in found:
            out[s.name] = dict(shape=shape.tolist(), dice=float(s.dice(s.pose, shape)))
            print(f'{s.name}: {describe(shape)} | cost {cost:.1f} dice {out[s.name]["dice"]:.3f}', flush=True)
        groups = {'fit k00+k01': [s for s in shots if s.name in FIT], 'all four': shots}
        for (label, group), (shape, poses, cost) in zip(groups.items(), pool.map(solve, groups.values())):
            d = {s.name: float(s.dice(p, shape)) for s, p in zip(group, poses)}
            print(f'{label}: {describe(shape)} | cost {cost:.1f} dice ' + ' '.join(f'{k} {v:.3f}' for k, v in d.items()), flush=True)
            out[label] = dict(shape=shape.tolist(), dice=d, poses={s.name: p.tolist() for s, p in zip(group, poses)})
    for s in shots:
        overlay = s.im.copy()
        h, w = s.mask.shape
        ys, xs = np.mgrid[0:h, 0:w]
        a = s.model(np.array(out['all four']['poses'][s.name]), np.array(out['all four']['shape']),
                    np.c_[xs.ravel(), ys.ravel()].astype(float), 1.0) > 0.5
        for m, colour in ((a.reshape(h, w), (255, 0, 255)), (s.sil, (0, 255, 255))):
            cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(overlay, cs, -1, colour, 1)
        cv2.imwrite(os.path.join(fit.OUT, f'persp_{s.name}.png'), overlay)
    json.dump(out, open(os.path.join(fit.OUT, 'persp.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
