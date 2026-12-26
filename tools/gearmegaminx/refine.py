"""Refine a camera so that the sticker pattern of every visible face (and its mirror image) agrees."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from rectify import *
def mask_img(img,lo=70,hi=130):
    v=img.max(2).astype(np.float32); m=np.clip((v-lo)/(hi-lo),0,1)
    n,l=cv2.connectedComponents(((v>135)&(img.max(2).astype(int)-img.min(2)<55)).astype(np.uint8)); b=np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]); b=b[b>0]
    bg=cv2.dilate(np.isin(l,b).astype(np.uint8),np.ones((5,5),np.uint8)); m[bg>0]=0
    return m
def refine(k,p,sig=(10,5,2.5),wp=0.0,facesn=None,verbose=True):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2])
    M=mask_img(img,*d.get('thr',(70,130)))
    fs=[face(n) for n in (facesn or d['faces'])]; wt=d.get('w',[1]*len(fs))
    picks=[(np.array(a,float),d['map'](b)) for a,b in d['picks']]
    X=np.array([a for a,_ in picks]) if picks else None; x=np.array([b for _,b in picks]) if picks else None
    inner=Path(PENT*0.93+np.array([0,.06])).contains_points(GRID.reshape(-1,2)).reshape(H,W)
    p=np.array(p,float); sc=np.array([.02,.02,.02,.05,.05,.3,.05])
    for s in sig:
        st=4 if s>3 else 3
        def fun(q):
            r=[cv2.GaussianBlur(rect(M,p0+q*sc,f,pp),(0,0),s*S/100) for f in fs]
            a=np.array([r_*w_ for r_,w_ in zip(r,wt)]); a=np.concatenate([a,a[:,:,::-1]])
            W_=np.array(list(wt)*2)[:,None,None]
            mean=a.sum(0)/W_.sum()
            res=((np.concatenate([np.array(r),np.array(r)[:,:,::-1]])-mean)*W_)[:, ::st, ::st][:,inner[::st,::st]].ravel()/np.sqrt(inner[::st,::st].sum())*10
            pr=(project(p0+q*sc,X,pp)-x).ravel()*0.02*wp if X is not None else np.zeros(1)
            return np.r_[res,np.arctan(pr/ .2)*.2, 0.05*q[6]]
        p0=p.copy()
        r=least_squares(fun,np.zeros(7),diff_step=1e-2,x_scale=1.0,max_nfev=40)
        p=p0+r.x*sc
        if verbose: print(s,r.cost,p,np.exp(p[6]))
    return p
if __name__=='__main__':
    k=sys.argv[1]; d=PH[k]
    p=refine(k,np.load(OUT+k+'-cam0.npy')); np.save(OUT+k+'-cam.npy',p)
    img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2])
    row=[rect(img,p,face(n),pp) for n in d['faces']]
    for r in row: r[~INS]=r[~INS]//2+60
    cv2.imwrite(OUT+k+'-rect.png',np.hstack(row))
    mean=np.mean([rect(mask_img(img,*d.get('thr',(70,130))),p,face(n),pp) for n in d['faces']],0); mean=(mean+mean[:,::-1])/2
    cv2.imwrite(OUT+k+'-mean.png',(cv2.resize(mean,None,fx=2,fy=2)*255).clip(0,255).astype('uint8')); np.save(OUT+k+'-mean.npy',mean)
