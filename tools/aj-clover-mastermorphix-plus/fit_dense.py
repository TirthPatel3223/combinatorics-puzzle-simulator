"""Dense sticker-mask fit. usage: fit_dense.py joint | pose <photo>"""
import sys,numpy as np,cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from model import *
P='dev-assets/aj-clover/photos/'
FILES={'6571':P+'plus_lm6571.jpg','6575':P+'plus_lm6575.jpg','czR':P+'plus_czs_G_1712806637157.jpg','czB':P+'plus_cz_P_1712806653170.jpg','czY':P+'plus_cz_P_1712806654302.jpg'}
def photo(name):
    im=cv2.imread(FILES[name]); hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(float)
    m=((hsv[...,1]>95)&(hsv[...,2]>95)).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3)))
    return im,m
def body_mask(name,im,m):
    g=im.min(-1); s=im.max(-1)
    b=((s<95)|(m>0)).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((9,9)))
    n,l,st,_=cv2.connectedComponentsWithStats(b); return (l==1+np.argmax(st[1:,4])).astype(np.uint8)
SH0=[3,2.072,1.437,.437]
# x = pose7 + shape(t,d,r,b,r2) + margins(m,e)
def render(p,sh,mg,uv,w=.012):
    X,f,ok=hit(p,uv,sh[3],sh[5]); c,e=sdist(X,f,sh)
    s=np.minimum(c-mg[0],e-mg[1]); return np.where(ok,1/(1+np.exp(-np.clip(s/w,-40,40))),0),f,ok
def ignore(name,im):
    if not name.startswith('65'): return np.zeros(im.shape[:2],np.uint8)
    h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); y=((h[...,0]>16)&(h[...,0]<58)&(h[...,1]>40)&(h[...,2]>60)).astype(np.uint8)
    y[:580]=0; return cv2.dilate(y,np.ones((7,7)))
def grid(shape,st):
    v,u=np.mgrid[st//2:shape[0]:st,st//2:shape[1]:st].astype(float); return np.stack([u,v],-1)
def prep(name,st):
    im,m=photo(name); bl=cv2.GaussianBlur(m.astype(float),(0,0),st*.6); uv=grid(m.shape,st); vi=uv.astype(int)
    b=body_mask(name,im,m); b=cv2.GaussianBlur(cv2.dilate(b,np.ones((25,25))).astype(float),(0,0),1)
    y=bl[vi[...,1],vi[...,0]]; keep=(b[vi[...,1],vi[...,0]]>.3)|name.startswith('cz')
    keep&=ignore(name,im)[vi[...,1],vi[...,0]]==0
    return uv[keep],y[keep]
def dice(p,sh,mg,name,st=1):
    im,m=photo(name); uv=grid(m.shape,st); R,_,_=render(p,sh,mg,uv,.0005); I=ignore(name,im)[st//2::st,st//2::st]==0; M=(m[st//2::st,st//2::st]>0)&I; R=(R>.5)&I
    return 2*(M&R).sum()/(M.sum()+R.sum())
def polish(x0,names,free_shape,fixed_t=None,sts=(6,3),fixed_k=False):
    n=len(names)
    def unpack(x):
        s=np.r_[x[7*n:7*n+6]]; 
        if fixed_t: s[0]=fixed_t
        return [x[7*i:7*i+7] for i in range(n)],s,x[7*n+6:7*n+8]
    x=x0.copy()
    for st in sts:
        D=[prep(k,st) for k in names]; w=.03 if st>4 else .015
        act=np.ones(len(x),bool)
        if not free_shape: act[7*n:7*n+6]=False
        if fixed_t: act[7*n]=False
        if fixed_k: act[7*n+5]=False
        base=x.copy(); sc=np.r_[np.tile([.02,.02,.02,3,3,.02,.1],n),.2,.1,.1,.03,.05,.2,.01,.01]
        def res(z):
            q=base.copy(); q[act]=z; ps,s,mg=unpack(q)
            return np.concatenate([(render(p,s,mg,uv,w)[0]-y) for p,(uv,y) in zip(ps,D)])
        s=least_squares(res,x[act],x_scale=sc[act],max_nfev=25); x=base; x[act]=s.x
    ps,s,mg=unpack(x); return x,ps,s,mg,2*s_cost(s,res,x,act)
def s_cost(s,res,x,act): return (res(x[act])**2).mean()/2
def lmfit(D,b,kk,lm):
    from fit_landmarks import pts
    l=np.load('fit-out/aj-clover/d_3.0.npy')
    def res(x):
        P=pts([3,x[6],x[7],b]); q=np.r_[x[:6],np.log(D)]
        return np.concatenate([project(q,P[k])-lm[k] for k in lm])
    s=least_squares(res,np.r_[l[:6],2.03,1.39],x_scale=[.05,.05,.05,5,5,.02,.05,.05]); return s.x,np.sqrt((s.fun**2).mean())
def job(a):
    from fit_landmarks import LM
    D,b=a; l,rms=lmfit(D,b,1,LM['6571'])
    x0=np.r_[l[:6],np.log(D),3,l[6],l[7],b,l[7],1,.047,.066]
    uv,y=prep('6571',4); m0=((render(x0[:7],x0[7:13],x0[13:],uv,.015)[0]-y)**2).mean()
    x,ps,s,mg,c=polish(x0,['6571'],True,3.0,sts=(10,5)); return a,rms,m0,x,s,mg,c,dice(ps[0],s,mg,'6571',2)
if __name__=='__main__':
    J=[(D,b) for D in (5,8,14,30) for b in (.42,.52)]
    with ProcessPoolExecutor(6) as ex:
        for a,rms,m0,x,s,mg,c,d in ex.map(job,J):
            print(a,'lm %.2f m0 %.4f'%(rms,m0),'shape',s.round(3),'mg',mg.round(4),'mse %.5f'%c,'dice %.4f'%d,'pose',x[:7].round(2).tolist(),flush=True); np.save('fit-out/aj-clover/m_%s_%s.npy'%a,x)
