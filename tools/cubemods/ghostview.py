import sys; sys.path.insert(0,'tools/cubemods')
import numpy as np,cv2
from fit import *
P0='dev-assets/cubes26/photos/fangshi-ghostz-cube-'; q=np.array(eval(sys.argv[1])) if len(sys.argv)>1 else np.array(P['ghost'][1]); T=[]
for i in (0,1):
    im,cam,D=photo(f'{P0}{i}.img',False); cam=np.array(json.load(open('fit-out/cubemods/fit-ghost.json'))['cams'][f'{P0}{i}.img']['cam']) if len(sys.argv)>1 else cam; h,w=im.shape[:2]; c=[(refine('ghost',q,M,cam,D,w,h,0,cam,0)[1],k) for k,M in enumerate(GROUP)]; c.sort(); print(i,cam.round(3).tolist(),[(round(a,3),k) for a,k in c[:5]])
    pts,_=lines('ghost',q,GROUP[c[0][1]],8000); o=cv2.resize(im,None,fx=2,fy=2)
    for x,y in (project(cam,pts,w,h)*2).astype(int):
        if 0<=x<2*w and 0<=y<2*h: cv2.circle(o,(x,y),1,(255,0,255),-1)
    T.append(o[80:, 230:1230])
m=min(t.shape[0] for t in T); cv2.imwrite('fit-out/cubemods/ghv.jpg',np.hstack([t[:m] for t in T])); print(im.shape, [np.allclose(M,np.eye(3)) for M in GROUP].index(True))
