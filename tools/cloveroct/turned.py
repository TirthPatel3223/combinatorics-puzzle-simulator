"""Which one or two turns does the turned photo zii_11 show? Renders every candidate near +x and compares colours."""
import sys, json; sys.path.insert(0,'tools/cloveroct')
from layover import *
N='zii_11'; p=C.load_cam(N); G=app_from_photo(N); v=G@np.array([1.,0,0])
L={(0,1,0):'U',(0,-1,0):'D',(1,0,0):'R',(-1,0,0):'L',(0,0,1):'F',(0,0,-1):'B'}
near=L[tuple(int(x) for x in v)]; opp=dict(zip('UDRLFB','DULRBF')); discs=[near+o for o in 'UDRLFB' if o not in (near,opp[near])]
stops=['','+','2+','-','2-']; one=[d+s for d in discs for s in stops]
two=[a+' '+b for a in one for b in one if a[:2]!=b[:2]]
def run(ms,tag):
    js=[job(N,p,m,f'_{tag}{i}') for i,m in enumerate(ms)]
    for j in js: j.update(f=j['f']*.5,cx=j['cx']*.5,cy=j['cy']*.5,W=j['W']//2,H=j['H']//2,skip=True)
    json.dump(js,open(OUT+f'cams_{tag}.json','w'))
    r=subprocess.run('npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts render.gen',shell=True,env={**os.environ,'CAMS':OUT+f'cams_{tag}.json'},capture_output=True,text=True,encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-1500:])
    im=cv2.imread(C.P+N+'.jpg'); im=cv2.resize(im,(im.shape[1]//2,im.shape[0]//2),interpolation=cv2.INTER_AREA).astype(float); out=[]
    for j,m in zip(js,ms):
        c=cv2.imread(j['out']+'.ppm')
        if c is None: continue
        out.append((np.abs(c.astype(float)-im).mean(),m)); [os.remove(j['out']+e) for e in ('.ppm','_mask.pgm','_id.pgm')]
    return sorted(out)
def split(ms,tag,n=3):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(n) as ex: return sorted(sum(ex.map(lambda k: run(ms[k::n],f'{tag}{k}'),range(n)),[]))
first=split(one,'a'); print(near,first[:6],flush=True)
base=[m for _,m in first[:6]]
print(split([a+' '+b for a in base for b in one if a[:2]!=b[:2]],'b')[:8])
