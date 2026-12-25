"""Register a photo's camera to a known sticker pattern (a face-plane mask), all visible faces at once."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from refine import *
cv2.setNumThreads(2)
FX={(1,0,PHI):'white'}
def register(k,p,T,sig=(12,6,3),pp_free=False,verbose=True):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2]); M=mask_img(img,*d.get('thr',(70,130)))
    fs=[face(n) for n in d['faces']]; wt=d.get('w',[1]*len(fs))
    inner=Path(PENT*0.985+np.array([0,.013])).contains_points(GRID.reshape(-1,2)).reshape(H,W)
    sc=np.array([.02,.02,.02,.04,.04,.5,.08]); X=np.array([to3(f,PENT) for f in fs])
    for s in sig:
        st=max(1,int(s/2)); g=GRID[::st,::st]; inn=inner[::st,::st]; Ts=cv2.GaussianBlur(T,(0,0),s)[::st,::st][inn]
        XY=[to3(f,g) for f in fs]
        # image prefilter: blur in the photo with about the same width
        a=project(p,to3(fs[0],np.array([[0.,0],[0,1.]])),pp); px=np.linalg.norm(a[1]-a[0])/S
        MB=cv2.GaussianBlur(M,(0,0),s*px)
        def fun(q):
            pq=p0+q*sc; r=[]
            for X_,w_ in zip(XY,wt):
                xy=project(pq,X_,pp).astype(np.float32)
                r.append(((cv2.remap(MB,xy[...,0],xy[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)[inn]-Ts)*w_))
            return np.r_[np.array(r).ravel()/np.sqrt(len(Ts)*len(fs))*10,.03*q[6]]
        for it in range(3):
            p0=p.copy(); r=least_squares(fun,np.zeros(7),diff_step=3e-2,max_nfev=25); p=p0+r.x*sc
        if verbose: print(k,s,round(r.cost,4),np.round(p,4),round(np.exp(p[6])),flush=True)
    return p,r.cost
def sheet(k,p,T=None,name='reg'):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2]); row=[]
    for n in d['faces']:
        r=rect(img,p,face(n),pp); r[~INS]=r[~INS]//2+60
        if T is not None:
            c,_=cv2.findContours((T>.5).astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); cv2.drawContours(r,c,-1,(0,255,255),1)
        row.append(r)
    cv2.imwrite(OUT+f'{k}-{name}.png',np.hstack(row))
if __name__=='__main__':
    T=np.load(OUT+'c1-mean.npy').astype(np.float32); T=cv2.resize(T,(W,H),interpolation=cv2.INTER_AREA) if T.shape!=(H,W) else T
    if len(sys.argv)>2 and sys.argv[2]!='-r': T=np.load(sys.argv[2]).astype(np.float32)
    k=sys.argv[1]; c=np.load(OUT+k+('-cam0.npy' if '-r' not in sys.argv else '-cam.npy')); p,_=register(k,c,T); np.save(OUT+k+'-cam.npy',p); sheet(k,p,T)
