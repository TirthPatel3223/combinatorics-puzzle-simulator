"""Free homography per face against the sticker pattern: tells whether one pinhole camera and a regular dodecahedron can explain a photo."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from refine import *
cv2.setNumThreads(2)
def run(k,T,cam):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2]); M=mask_img(img,*d.get('thr',(70,130)))
    inner=Path(PENT*0.985+np.array([0,.013])).contains_points(GRID.reshape(-1,2)).reshape(H,W); out={}
    for n in d['faces']:
        f=face(n); q=project(cam,to3(f,PENT[[1,3,0,4]]),pp).ravel(); L=np.linalg.norm(q[:2]-q[2:4])
        for s in (12,6,3):
            st=max(1,int(s/2)); g=GRID[::st,::st]; inn=inner[::st,::st]; Ts=cv2.GaussianBlur(T,(0,0),s)[::st,::st]; MB=cv2.GaussianBlur(M,(0,0),s*L/(2*S))
            def fun(e):
                Hm=cv2.getPerspectiveTransform(PENT[[1,3,0,4]].astype(np.float32),(q+e).reshape(4,2).astype(np.float32))
                xy=cv2.perspectiveTransform(g.reshape(-1,1,2).astype(np.float64),Hm).reshape(g.shape).astype(np.float32)
                return ((cv2.remap(MB,xy[...,0],xy[...,1],cv2.INTER_LINEAR)-Ts)[inn]).ravel()
            r=least_squares(lambda e:fun(e*5),np.zeros(8),diff_step=.1,max_nfev=40); q=q+r.x*5
        Hm=cv2.getPerspectiveTransform(PENT[[1,3,0,4]].astype(np.float32),q.reshape(4,2).astype(np.float32))
        out[tuple(n)]=Hm; print(k,np.round(n,2),'rms',round(float(np.sqrt((r.fun**2).mean())),4))
    return out
if __name__=='__main__':
    T=np.load(OUT+'c1-mean.npy').astype(np.float32); T=cv2.resize(T,(W,H),interpolation=cv2.INTER_AREA)
    for k in sys.argv[1:]:
        cam=np.load(OUT+k+('-cam.npy' if k=='c1' else '-cam0.npy')); o=run(k,T,cam); np.save(OUT+k+'-homog.npy',o,allow_pickle=True)
        # shared vertices as each face sees them
        V={}
        for n,Hm in o.items():
            f=face(n)
            for uv in PENT:
                X=tuple(np.round(to3(f,uv),3)+0.); V.setdefault(X,[]).append(np.round(cv2.perspectiveTransform(uv.reshape(1,1,2),Hm).ravel(),1).tolist())
        for X,v in V.items():
            if len(v)>1: print(X,v)
        d=PH[k]; img=cv2.imread(P+d['file']); row=[]
        for n,Hm in o.items():
            xy=cv2.perspectiveTransform(GRID.reshape(-1,1,2),Hm).reshape(H,W,2).astype(np.float32); r=cv2.remap(img,xy[...,0],xy[...,1],cv2.INTER_CUBIC); c,_=cv2.findContours(((T>.5)&INS).astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); cv2.drawContours(r,c,-1,(0,255,255),1); row.append(r)
        cv2.imwrite(OUT+k+'-homog.png',np.hstack(row))
