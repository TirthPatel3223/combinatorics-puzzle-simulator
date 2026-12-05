"""
Layover Dice for a mesh export on the three photos (studio pm_main / pm_9850 with their layover-refined cameras, blog_1).

    BALL_SET='{"centrePlate":0.1}' BALL_OUT=mesh_t.json npx vitest run --config tools/gear-ball/vitest.config.ts tools/gear-ball/export_mesh.gen.ts
    python -I tools/gear-ball/sweep.py mesh_t.json
"""
import sys,json,os,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
import report
from layover import load_mesh
from em_fit import PHOTOS_DEF,Photo,make_cam
from photo_geom import OUT,Camera,rodrigues
meshes=load_mesh(sys.argv[1])
res={}
for name in ('pm_main','pm_9850'):
    r=json.load(open(os.path.join(OUT,f'refined_{name}.json'))); p=np.array(r['p'])
    report.report(name,Camera(rodrigues(p[0:3])@np.array(r['R0']),p[3],p[4],p[5]),r['s0'],meshes)
ph=Photo('blog_1',PHOTOS_DEF['blog_1']); cam=make_cam(ph,np.array(json.load(open(os.path.join(OUT,'blog1_camera_layover.json')))['p']))
report.report('blog_1',cam,0.8,meshes)
