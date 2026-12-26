"""Finds the camera of a photo of the solved, black-bodied puzzle from its stickers alone.

Stickers are the connected non-black regions inside the outline. Their centres are matched to the projected
centres of the model's sticker cells (nearest neighbour, repeated), with a pinhole camera (pose, focal length,
principal point). Usage: python camera.py  -> writes fit-out/tuttstarminx/cams.json and overlay pictures.
"""
import json, sys, os
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
from geom import V, pent, hexa, face, P
OUT='fit-out/tuttstarminx/'; PH='dev-assets/dodeca9/xj-tutt-starminx/photos/'; CI='dev-assets/dodeca9/xj-tutt-starminx/cubein/'
R=np.linalg.norm(V[0]); D=1.6899343086
AX=np.vstack([pent,hexa])               # 32 outer faces: 12 pentagons, then 20 hexagons
def clip(poly,n,d,keep):                # half-plane clip of a 3D polygon
    out=[]; s=[(np.dot(p,n)-d)*keep for p in poly]
    for i,p in enumerate(poly):
        q=poly[(i+1)%len(poly)]; a,b=s[i],s[(i+1)%len(poly)]
        if a>=-1e-9: out.append(p)
        if (a>1e-9 and b<-1e-9) or (a<-1e-9 and b>1e-9): out.append(p+(q-p)*a/(a-b))
    return out
def area(poly):
    return np.linalg.norm(sum(np.cross(poly[i]-poly[0],poly[i+1]-poly[0]) for i in range(1,len(poly)-1)))/2
def ring(f):
    n=AX[f]; p=V[face(n)]; c=p.mean(0); u=p[0]-c; u/=np.linalg.norm(u); w=np.cross(n,u)
    return p[np.argsort(np.arctan2((p-c)@w,(p-c)@u))]
def cells(d=D):
    out=[]
    for f in range(32):
        polys=[list(ring(f))]
        for h in hexa:
            nx=[]
            for q in polys:
                for k in (1,-1):
                    c=clip(q,h,d,k)
                    if len(c)>2 and area(c)>1e-4: nx.append(c)
            polys=nx
        out+=[(f,np.array(q)) for q in polys]
    return out
CELLS=cells()
CEN=np.array([q.mean(0) for _,q in CELLS]); CF=np.array([f for f,_ in CELLS])
def rodr(r): return cv2.Rodrigues(np.asarray(r,float))[0]
def project(X,p):                        # p = rx ry rz, tx ty tz(distance), f, cx, cy
    Y=X@rodr(p[:3]).T+np.array([p[3],p[4],p[5]]); return np.c_[p[6]*Y[:,0]/Y[:,2]+p[7],p[6]*Y[:,1]/Y[:,2]+p[8]]
def facing(p,f,X): # faces turned to the camera
    Rm=rodr(p[:3]); n=AX[f]@Rm.T; Y=X@Rm.T+np.array(p[3:6]); return -(n*Y).sum(1)/np.linalg.norm(Y,axis=1)
def load(path):
    im=cv2.imread(path); return im
def stickers(im,dark=70,box=None,minA=0.00008):
    g=im.max(axis=2); m=(g>dark).astype(np.uint8)
    if dark<0: m=((g.astype(int)-im.min(axis=2))>-dark).astype(np.uint8)   # white body: coloured stickers only
    if box is not None:
        k=np.zeros_like(m); x0,y0,x1,y1=box; k[y0:y1,x0:x1]=1; m*=k
    s=max(1,im.shape[0]//900); m=cv2.erode(m,np.ones((3,3),np.uint8),iterations=s)
    n,lab,st,cen=cv2.connectedComponentsWithStats(m,connectivity=4); keep=[]
    H,W=m.shape
    for i in range(1,n):
        x,y,w,h,a=st[i]
        if x<=2 or y<=2 or x+w>=W-2 or y+h>=H-2 or a<minA*H*W or a>0.02*H*W: continue
        keep.append(i)
    return lab,keep,cen[keep]
def rotation_views():
    """Start poses: camera at a set of directions with a set of rolls."""
    rng=np.random.default_rng(3)
    return rng
def fit(im,p0,cen,zs=(3.2,4,5,6.5,9,13)):
    """Refines from several camera distances; one-to-one matches only. Keeps the fit with most stickers explained."""
    S=max(im.shape[:2]); best=None
    for z in zs:
        p=np.array(p0,float); k=1.0
        for it in range(60):
            if not np.isfinite(p).all(): break
            front=facing(p,CF,CEN); vis=np.where(front>(0.7 if it<12 else 0.45 if it<24 else 0.3 if it<36 else 0.12))[0]; uv=project(CEN[vis],p); 
            if len(vis)<6: break
            d,j=cKDTree(uv).query(cen); d2,j2=cKDTree(cen).query(uv)
            ok=(j2[j]==np.arange(len(cen)))&(d<(0.03*S if it<12 else 0.015*S if it<36 else 0.01*S))
            if ok.sum()<8: break
            A=CEN[vis][j[ok]]; B=cen[ok]
            def res(q): return np.r_[(project(A,q)-B).ravel(),q[3:5]*S*0.01]
            q=least_squares(res,p,loss='soft_l1',f_scale=S*0.0015,x_scale=[.01,.01,.01,.01,.01,.1,.03*S,.005*S,.005*S],max_nfev=30).x
            p=q
        else:
          rms=np.sqrt((res(p)[:-2]**2).mean()*2); n=ok.sum(); sc=n-rms/S*2000
          if best is None or sc>best[0]: best=(sc,p,rms,n)
    return best[1:] if best else (np.array(p0),1e9,0)
def search(im,box=None,dark=70,seeds=80,tag='',circle=None):
    lab,keep,cen=stickers(im,dark,box); H,W=im.shape[:2]
    lo=cen.min(0); hi=cen.max(0); c=(lo+hi)/2; rad=max(hi-lo)/2
    if circle: c=np.array(circle[:2],float); rad=circle[2]
    top=[]; rng=np.random.default_rng(1); Q=rng.normal(size=(seeds,4)); Q/=np.linalg.norm(Q,axis=1)[:,None]
    for zr in (3.5,5,8,12):
        z=zr*R; f=rad/np.tan(np.arcsin(0.97/zr))
        ray=np.c_[(cen-c)/f,np.ones(len(cen))]; ray/=np.linalg.norm(ray,axis=1)[:,None]; C=np.array([0,0,z]); r1=0.93*R
        b=ray@C; dd=np.maximum(0,b*b-(z*z-r1*r1)); Y=ray*(b-np.sqrt(dd))[:,None]-C
        for q in Q:
            ang=2*np.arccos(q[0]); r=q[1:]/np.linalg.norm(q[1:])*ang; p=np.array([*r,0,0,z,f,c[0],c[1]])
            for it in range(20):
                vis=facing(p,CF,CEN)>0.2; uv=project(CEN[vis],p); d,j=cKDTree(uv).query(cen); X=CEN[vis][j]
                U,_,Vt=np.linalg.svd(X.T@Y); Rm=Vt.T@np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))])@U.T; p[:3]=cv2.Rodrigues(Rm)[0].ravel()
            top.append((np.median(d),p.copy()))
    top.sort(key=lambda t:t[0]); cand=[]
    for e,p in top:                       # best few that differ in distance
        if all(abs(p[5]-q[1][5])>1e-6 for q in cand): cand.append((e,p))
    best=cand[0]
    p,rms,n=max((fit(im,q,cen,(None,)) for _,q in cand),key=lambda t:t[2]-t[1]/max(H,W)*2000)
    print(tag,'stickers',len(keep),'start',round(best[0],2),'rms px',round(rms,2),'matched',n,'f/size',round(p[6]/max(H,W),2),'dist/R',round(p[5]/R,2))
    return p,lab,keep,cen,rms
def draw(im,p,path,d=None):
    o=im.copy()
    for f,q in CELLS:
        if facing(p,np.array([f]),q.mean(0)[None])[0]<0.02: continue
        uv=project(q,p); cv2.polylines(o,[np.round(uv).astype(int)],True,(255,0,255),max(1,im.shape[0]//700))
    s=1000/max(o.shape[:2]); cv2.imwrite(path,cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_AREA) if s<1 else o)
JOBS={'cubicle-5':(PH+'cubicle-5.png',(0,0,2751,2560),(1380,1385,1275)),'cubicle-6':(PH+'cubicle-6.png',(0,0,2751,2560),(1370,1385,1275)),
 'cubicle-1':(PH+'cubicle-1.png',(400,215,775,575),(586,396,179)),'c-1':(CI+'c-1.jpg',(80,80,740,730),(405,402,305)),'c-2':(CI+'c-2.jpg',(50,70,740,740),(403,410,328))}
JOBS.update({'c-5':(CI+'c-5.jpg',(60,60,745,725),(405,398,320),-45),'c-6':(CI+'c-6.jpg',(50,60,745,735),(405,392,320),-30),'cubicle-3':(PH+'cubicle-3.png',(0,0,2730,2560),(1370,1385,1275),-60)})
if __name__=='__main__':
    cams={}
    for k,(path,box,circ,*dk) in JOBS.items():
        im=load(path); p,lab,keep,cen,rms=search(im,box,tag=k,circle=circ,dark=dk[0] if dk else 70); draw(im,p,OUT+f'cam-{k}.png'); cams[k]=dict(path=path,p=p.tolist(),rms=float(rms),size=im.shape[:2])
    json.dump(cams,open(OUT+'cams.json','w'),indent=1)
