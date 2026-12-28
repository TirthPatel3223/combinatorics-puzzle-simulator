import cv2,sys,json
from grooves import *; from model import *
def paint(n,S,ds=None,photo=None,plus=None):
    img=cv2.imread(glob.glob(f'{D}/photos/{photo or n+"-0"}.*')[0]); H=np.array(json.load(open(f'{D}/fit/{photo or n}-g.json'))['H']); L=1.3925
    plus='plus' in n or n in('geranium-v','geranium-w','butterfly-geranium') if plus is None else plus
    ds=ds or discs(n,L); c=np.array([d[0] for d in ds]); lo,hi=c.min(0)-1.1,c.max(0)+1.1; v,A=top(img,H,(*lo,*hi),S)
    for q,m in cuts(ds,L,plus).items():
        p=(apply(A,np.array(q)+U)*16).astype(int)
        for i in np.nonzero(m)[0]: cv2.line(v,p[i].tolist(),p[(i+1)%Q].tolist(),(255,255,255),1,cv2.LINE_AA,4)
    return v
if __name__=='__main__':
    o=[paint(n,s) for n,s in (('geranium-puzzle',230),('geranium-plus',230),('geranium-v',200),('mini-geranium',230))]
    W=max(a.shape[1] for a in o);Hh=max(a.shape[0] for a in o); o=[cv2.copyMakeBorder(a,0,Hh-a.shape[0],0,W-a.shape[1],cv2.BORDER_CONSTANT) for a in o]
    cv2.imwrite(f'{D}/fit/q.png',np.vstack([np.hstack(o[:2]),np.hstack(o[2:])]))
