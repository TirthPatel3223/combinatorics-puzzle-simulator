"""Photo layover: the app's own stickers (export.gen.ts) and a face-on render of the app over the rectified face photos.

For each photo the plane's four corners and the common play of the gears are fitted, nothing else. Then Dice per family,
and the same for wrong models as a control. mw1398 and rk221 were left out of the outline fit.
Usage: python layover.py <out dir> <dev server url>
"""
import json
import subprocess
import sys
from pathlib import Path
import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

OUT, URL = sys.argv[1:3]
sys.argv = [sys.argv[0], OUT]
from fit_face import N, PHOTOS, blur, dice, pic, warp  # noqa: E402

HERE = Path(__file__).parent
S = [s for s in json.load(open(f'{OUT}/stickers.json'))[''] if s['normal'][2] > 0.99]
for s in S:
    s['p'], s['t'] = np.array(s['points']), np.array(s['triangles']).reshape(-1, 3)
FAMILIES = ('sun', 'pronged', 'cap', 'tab', 'block')
HELD = ('mw1398', 'rk221')
WRONG = {'suns half a tooth off': dict(sun=22.5), 'pronged gears half a tooth off': dict(pronged=30), 'suns 10 % smaller': dict(size=0.9)}


def raster(play, only=None, sun=0, pronged=0, size=1.0):
    im = np.zeros((2 * N, 2 * N), np.uint8)
    for s in S:
        if only and s['family'] != only:
            continue
        p = s['p']
        if s['family'] in ('sun', 'pronged'):
            axis = np.array(s['axis']) / np.linalg.norm(s['axis'])
            turn = play + np.radians(pronged) if s['family'] == 'pronged' else -0.75 * play + np.radians(sun)
            p = Rotation.from_rotvec(axis * turn).apply(p) * (size if s['family'] == 'sun' else 1)
        a = (np.c_[p[:, 0], -p[:, 1]] + 1) * N - 0.5
        for t in s['t']:
            cv2.fillConvexPoly(im, np.round(a[t] * 16).astype(np.int32), 255, 8, 4)
    return cv2.resize(im, (N, N), interpolation=cv2.INTER_AREA)


def register(k, q0, wrong):
    def res(y):
        q = y - 1
        a, c = pic(k, q[:8])
        return np.r_[((a - blur(raster(q[8], **wrong))) * c)[::2, ::2].ravel(), 12 * q[:8], 3 * q[8]]
    return least_squares(res, q0 + 1, diff_step=3e-3, x_scale=0.01, max_nfev=30, loss='soft_l1', f_scale=0.3).x - 1


def score(k, q, wrong):
    a, c = pic(k, q[:8])
    fam = {}
    for f in FAMILIES:
        r = raster(q[8], f, **wrong)
        fam[f] = float(dice(a, blur(r), c & (cv2.dilate(r, np.ones((13, 13))) > 0)))
    return float(dice(a, blur(raster(q[8], **wrong)), c)), fam


if __name__ == '__main__':
    fit = json.load(open(f'{OUT}/fit_face.json'))['q']
    job = Path(OUT) / 'face_job.json'
    job.write_text(json.dumps([{'name': 'face_render', 'reload': True, 'js': """
      const { stage } = window.timurgearskewb;
      stage.stopMotion();
      const cam = stage.camera.clone();
      cam.fov = 2 * Math.atan(1 / 99) * 180 / Math.PI; cam.aspect = 1; cam.near = 50; cam.far = 150;
      cam.position.set(0, 0, 100); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      stage.scene.background = null; stage.root.quaternion.set(0, 0, 0, 1);
      stage.renderer.setPixelRatio(1); stage.renderer.setSize(800, 800, false);
      stage.renderer.render(stage.scene, cam);
      return stage.renderer.domElement.toDataURL('image/png');"""}]))
    subprocess.run(['node', str(HERE / 'shots.mjs'), URL, OUT, str(job)], check=True)
    render = cv2.imread(f'{OUT}/face_render.png')
    rows, table = [], {}
    for k in PHOTOS:
        q = register(k, np.r_[fit[k][:8], 0], {})
        total, fam = score(k, q, {})
        table[k] = {'dice': round(total, 3), 'held out': k in HELD, **{f: round(v, 3) for f, v in fam.items()}, 'play deg': round(float(np.degrees(q[8])), 1)}
        if k in HELD:
            table[k]['control'] = {n: round(score(k, register(k, q, w), w)[0], 3) for n, w in WRONG.items()}
        print(k, table[k], flush=True)
        photo = cv2.resize(warp(cv2.imread(f'{OUT}/{k}_flat.png'), q[:8]), (800, 800), interpolation=cv2.INTER_CUBIC)
        line = photo.copy()
        cs, _ = cv2.findContours((cv2.resize(raster(q[8]), (800, 800)) > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(line, cs, -1, (255, 0, 255), 2)
        row = np.hstack([photo, render, cv2.addWeighted(photo, 0.5, render, 0.5, 0), line])
        cv2.putText(row, f'{k}{" (held out)" if k in HELD else ""}  Dice {total:.3f}', (12, 34), 0, 1, (0, 0, 255), 2)
        rows.append(cv2.resize(row, None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA))
    cv2.imwrite(f'{OUT}/layover.png', np.vstack(rows))
    json.dump(table, open(f'{OUT}/layover.json', 'w'), indent=1)
