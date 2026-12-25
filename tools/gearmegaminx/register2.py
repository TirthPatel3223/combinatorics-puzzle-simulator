"""Camera from several starting focal lengths, principal point free (shop pictures are cropped), against the fitted pattern."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from refine import *
cv2.setNumThreads(2)
def go(k,T,starts,pw=.004,verbose=True):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp0=np.array([w/2,h/2]); M=mask_img(img,*d.get('thr',(70,130)))
    fs=[face(n) for n in d['faces']]
    inner=Path(PENT*0.985+np.array([0,.013])).contains_points(GRID.reshape(-1,2)).reshape(H,W); sc=np.array([.02,.02,.02,.04,.04,.3,.08,w*.05,w*.05])
    picks=[(np.array(a,float),d['map'](b)) for a,b in d['picks']]; X=np.array([a for a,_ in picks]); x=np.array([b for _,b in picks])
    ctr=np.array([to3(f,np.array([0,.95])) for f in fs]); best=None
    for f0 in starts:
        K=np.array([[f0,0,pp0[0]],[0,f0,pp0[1]],[0,0,1.]]); ok,rv,tv=cv2.solvePnP(X,x,K,None,flags=cv2.SOLVEPNP_SQPNP)
        p=np.r_[rv.ravel(),tv.ravel(),np.log(f0),0,0]
        for s in (12,6,3):
            st=max(1,int(s/2)); g=GRID[::st,::st]; inn=inner[::st,::st]; Ts=cv2.GaussianBlur(T,(0,0),s)[::st,::st][inn]; XY=[to3(f,g) for f in fs]
            def fun(q):
                pq=p0+q*sc; r=[]
                for X_,W_ in zip(XY,wt):
                    xy=project(pq[:7],X_,pp0+pq[7:]).astype(np.float32); r.append((cv2.remap(MB,xy[...,0],xy[...,1],cv2.INTER_LINEAR)[inn]-Ts)*W_)
                return np.r_[np.array(r).ravel()/np.sqrt(len(Ts))*10/np.sqrt((wt**2).sum()),pw*pq[7:]/w*100]
            for it in range(2):
                p0=p.copy(); ar=[]
                for f in fs:
                    c=cv2.contourArea(project(p[:7],to3(f,PENT),pp0+p[7:]).astype(np.float32)); ar.append(c)
                wt=np.sqrt(np.array(ar)/max(ar)); a=np.sqrt(max(ar)/2.63)/S; MB=cv2.GaussianBlur(M,(0,0),s*a)
                r=least_squares(fun,np.zeros(9),diff_step=3e-2,max_nfev=20); p=p0+r.x*sc
        if verbose: print(k,f0,'->',round(r.cost,3),'f',round(np.exp(p[6])),'pp',np.round(p[7:]),flush=True)
        if best is None or r.cost<best[0]: best=(r.cost,p)
    np.save(OUT+k+'-cam.npy',best[1]); return best
if __name__=='__main__':
    T=np.load(OUT+'pattern.npy').astype(np.float32); w=cv2.imread(P+PH[sys.argv[1]]['file']).shape[1]
    go(sys.argv[1],T,[w*a for a in (1.2,2,4)])
