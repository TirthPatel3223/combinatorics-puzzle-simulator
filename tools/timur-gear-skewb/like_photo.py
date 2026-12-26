"""Renders the running app through the cameras of poses.json and lays the photos beside it.
Usage: python like_photo.py <photos dir> <out dir> <dev server url>   (after pose.py)"""
import json
import subprocess
import sys
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial.transform import Rotation

SRC, OUT, URL = sys.argv[1:4]
HERE = Path(__file__).parent
poses = json.load(open(f'{OUT}/poses.json'))
jobs = []
for name, p in poses.items():
    q = p['q']
    fov = 2 * np.degrees(np.arctan(p['size'] / 2 / q[6]))
    r = Rotation.from_rotvec(q[:3]).as_quat()
    jobs.append({'name': f'like_{name}', 'reload': True, 'js': f"""
      const {{ stage, visuals }} = window.timurgearskewb;
      // the play of the gears on the photo
      for (const b of visuals.bodies) if (b.gear) {{
        const v = b.part === 'sun' ? [0, 0, 1] : [1, 1, 1].map((x) => x / Math.sqrt(3));
        const Q = b.group.quaternion.clone();
        const a = {q[8]} * (b.part === 'sun' ? -0.75 : 1) / 2;
        Q.set(v[0] * Math.sin(a), v[1] * Math.sin(a), v[2] * Math.sin(a), Math.cos(a));
        b.group.quaternion.multiply(Q);
      }}
      stage.stopMotion(); stage.scene.background = null;
      const cam = stage.camera.clone();
      cam.fov = {fov}; cam.aspect = 1; cam.near = 1; cam.far = 200;
      cam.position.set({-q[3]}, {-q[4]}, {q[5]}); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      stage.root.quaternion.set({','.join(map(str, r))});
      stage.renderer.setPixelRatio(1); stage.renderer.setSize(1050, 1050, false);
      stage.renderer.render(stage.scene, cam);
      return stage.renderer.domElement.toDataURL('image/png');"""})
job = Path(OUT) / 'like_jobs.json'
job.write_text(json.dumps(jobs))
subprocess.run(['node', str(HERE / 'shots.mjs'), URL, OUT, str(job)], check=True)
rows = []
for name, p in poses.items():
    a = cv2.resize(cv2.imread(f'{SRC}/{name}.jpg'), (1050, 1050), interpolation=cv2.INTER_CUBIC)
    b = cv2.imread(f'{OUT}/like_{name}.png', cv2.IMREAD_UNCHANGED).astype(float)
    alpha = b[..., 3:] / 255 if b.shape[2] == 4 else 1
    b = (b[..., :3] * alpha + 255 * (1 - alpha))
    k = p['q'][7]
    b = cv2.warpAffine(b, np.float32([[1, 0, 0], [0, k, 525 * (1 - k)]]), (1050, 1050), borderValue=(255, 255, 255)).astype(np.uint8)
    rows.append(np.hstack([a, b, cv2.addWeighted(a, 0.5, b, 0.5, 0)]))
cv2.imwrite(f'{OUT}/like_photo.png', np.vstack(rows))
