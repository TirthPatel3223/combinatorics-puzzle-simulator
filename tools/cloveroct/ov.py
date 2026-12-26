import sys; sys.path.insert(0,'tools/cloveroct')
from fit_main import *
import itertools
S = [np.array(m,float)*np.array(s)[:,None] for m in ([[1,0,0],[0,1,0],[0,0,1]],[[1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,1]],[[0,1,0],[0,0,1],[1,0,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,1],[0,1,0],[1,0,0]]) for s in itertools.product((1,-1),repeat=3)]
def axes(t):
    a = np.array([np.cos(t),np.sin(t),0]); return np.unique(np.round([m@a for m in S],12),axis=0)
if __name__=='__main__':
    r,lam=load(); con,_=consensus()
    t,c,rad=np.radians(float(sys.argv[1])),float(sys.argv[2]),float(sys.argv[3])
    ims=[cv2.cvtColor((con*255).astype(np.uint8),cv2.COLOR_GRAY2BGR), r['zii_01'].copy(), r['zii_05'].copy(), r['zii_02'].copy()]
    for im in ims:
        for a in axes(t):
            X=sphere_curve(c*a,rad)
            if len(X)==0: continue
            q=np.round(pix(X)*4).astype(int)
            ok=X.min(1)>-.02
            for i in range(len(X)):
                j=(i+1)%len(X)
                if ok[i] and ok[j]: cv2.line(im,tuple(int(v) for v in q[i]),tuple(int(v) for v in q[j]),(0,0,255) if im is ims[0] else (255,255,0),1,cv2.LINE_AA,2)
    cv2.imwrite('fit-out/cloveroct/ov.png',np.vstack([np.hstack(ims[:2]),np.hstack(ims[2:])]))
