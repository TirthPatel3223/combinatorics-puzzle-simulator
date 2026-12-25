"""The angle the second disc of zii_11 was left at: scan it and compare colours."""
import sys, json; sys.path.insert(0,'tools/cloveroct')
from layover import *
N='zii_11'; p=C.load_cam(N); im=cv2.imread(C.P+N+'.jpg'); im=cv2.resize(im,(im.shape[1]//2,im.shape[0]//2),interpolation=cv2.INTER_AREA).astype(float)
def run(angles,tag):
    js=[]
    for i,(d,a) in enumerate(angles):
        j=job(N,p,'BU2-',f'_{tag}{i}'); j.update(f=j['f']*.5,cx=j['cx']*.5,cy=j['cy']*.5,W=j['W']//2,H=j['H']//2,skip=True,part=[d,float(a)]); js.append(j)
    f=OUT+f'cams_{tag}.json'; json.dump(js,open(f,'w'))
    r=subprocess.run('npx vitest run -c tools/cloveroct/vitest.config.ts render.gen',shell=True,env={**os.environ,'CAMS':f},capture_output=True,text=True,encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-1500:])
    out=[]
    for j,a in zip(js,angles):
        c=cv2.imread(j['out']+'.ppm').astype(float); on=c.min(2)<250; out.append((np.abs(c-im)[on].mean().round(2),a)); [os.remove(j['out']+e) for e in ('.ppm','_mask.pgm','_id.pgm')]
    return sorted(out)
got=run([(d,a) for d in ('BR',) for a in range(0,360,15)],'p'); print(got[:5]); b=got[0][1]
got=run([(b[0],b[1]+x) for x in (-10,-7.5,-5,-2.5,0,2.5,5,7.5,10)],'p'); print(got[:4])
