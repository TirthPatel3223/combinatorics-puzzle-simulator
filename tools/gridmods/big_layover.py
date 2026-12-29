"""Lays the app's final meshes of Lee's large mods (bignxn.ts) over their photos, with layover.py's own fitter.

  npx vite-node tools/gridmods/export.gen.ts <ids>                           the meshes as in the app
  npx vite-node tools/gridmods/export.gen.ts <ids> wrong '{"shift": 0.08}'   the same with every cut in the wrong place
  python -I tools/gridmods/big_layover.py <fit.json of big_fit.py> [--vary a,b] [photo ...]

The first camera of each photo comes from big_fit.py; only the camera moves here. Pictures (photo with outlines of the
model | the model's stickers against the photo's) and the numbers go to fit-out/gridmods/layover/<id>/. One process."""
import json, math, os, sys
import numpy as np, cv2
from scipy.spatial.transform import Rotation as Rn

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layover
import views
from big_fit import PHOTOS, SIDE, camera

ID = {'ax5': 'lee-axis-cube-5x5', 'ax6': 'lee-axis-cube-6x6', 'df5': 'lee-dual-fisher-5x5', 'df6': 'lee-dual-fisher-6x6', 'fs6': 'lee-6x6-fisher-cuboid'}


def config(fit_file, names):
    """The entries that layover.py wants, from the fit of each photo's best choice of axes, or else from its marked corners."""
    fit = json.load(open(fit_file))
    corners = json.load(open(HERE + '/big_corners.json'))
    out = {}
    for name in names:
        mine = sorted((v['score'], k, v) for k, v in fit.items() if k.startswith(name + '|'))
        kind, left, right, top = PHOTOS[name]
        M = np.array([SIDE[right], SIDE[top], SIDE[left]], float).T
        im = cv2.imread('dev-assets/bignxn/photos/' + name)
        h, w = im.shape[:2]
        c = mine[0][2]['cam'] if mine else camera(np.array(corners[name], float), np.array([w / 2, h / 2]))[0]
        R = Rn.from_rotvec(c[:3]).as_matrix() @ M.T
        cam = [*Rn.from_matrix(R).as_rotvec(), c[3], c[4], math.exp(c[5]), c[6] + math.log(2000 / max(w, h))]
        key = name.rsplit('.', 1)[0]
        views.PHOTOS[key] = ['bignxn/photos/' + name, None]
        out[key] = {'puzzle': ID[kind], 'cam': [round(float(x), 5) for x in cam]}
    return out


def main():
    args = sys.argv[1:]
    kinds = ['right', 'wrong']
    if '--vary' in args:  # other meshes written by export.gen.ts under these names
        i = args.index('--vary')
        kinds = args[i + 1].split(',')
        del args[i:i + 2]
    fit_file, *names = args
    keys = config(fit_file, names or list(PHOTOS))
    layover.USE.clear()
    layover.USE.update(keys)
    layover.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
    for key, u in keys.items():
        row = {}
        for which in kinds:
            if not os.path.exists(f"fit-out/gridmods/mesh/{u['puzzle']}.{which}.bin"):
                continue
            _, _, res, pic = layover.run((key, which, False))
            os.makedirs(f"fit-out/gridmods/layover/{u['puzzle']}", exist_ok=True)
            cv2.imwrite(f"fit-out/gridmods/layover/{u['puzzle']}/{key}.{which}.png", pic)
            row[which] = res
            print(f"{key:28} {which:6}", ' '.join(f'{a} {res[a]}' for a in ('dice', 'loss', 'faces', 's') if a in res), flush=True)
        if row and '--vary' not in sys.argv:
            json.dump(row, open(f"fit-out/gridmods/layover/{u['puzzle']}/{key}.json", 'w'), indent=1)


if __name__ == '__main__':
    main()
