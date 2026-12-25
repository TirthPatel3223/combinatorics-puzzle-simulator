"""Joint fit: cut parameters + every camera, on groove centre lines of all visible faces."""
import sys; sys.path.insert(0,'tools/cloveroct')
from ov import *
def skeletonize(m):
    """Zhang-Suen thinning."""
    m=np.pad(m.astype(np.uint8),1)
    while True:
        ch=0
        for st in (0,1):
            n=[np.roll(m,s,(0,1)) for s in ((1,0),(1,-1),(0,-1),(-1,-1),(-1,0),(-1,1),(0,1),(1,1))]
            B=sum(n); A=sum(((n[i]==0)&(n[(i+1)%8]==1)) for i in range(8))
            c1,c2=((n[0]*n[2]*n[4],n[2]*n[4]*n[6]) if st==0 else (n[0]*n[2]*n[6],n[0]*n[4]*n[6]))
            k=(m==1)&(B>=2)&(B<=6)&(A==1)&(c1==0)&(c2==0); ch+=k.sum(); m[k]=0
        if ch==0: return m[1:-1,1:-1]>0
from scipy.ndimage import distance_transform_edt, map_coordinates
FACES=list(itertools.product((1,-1),repeat=3))
def face_map(s): return np.array(s,float)
def centre_lines(name):
    im=cv2.imread(P+name+'.jpg'); g=cv2.GaussianBlur(im,(0,0),.8).max(2)
    m=g<78; m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2)))>0
    sk=skeletonize(m); d=distance_transform_edt(~sk); return im,d
def visible(p):
    R,_=cv2.Rodrigues(p[:3].reshape(3,1)); cam=-R.T@p[3:6]
    return [s for s in FACES if (np.array(s)@cam-1)/np.linalg.norm(cam) > .22]
def curves(kind,q,k=240):
    """curves on face (+,+,+) from the main cuts; any other face is a mirror image."""
    out=[]
    for a in axes(q[0]):
        if a.sum()<.3: continue
        X=sphere_curve(q[1]*a,q[2],k) if kind=='sphere' else cone_curve(a,np.cos(q[1]),k,q[2] if kind=='cone' else 0)
        out.append(np.nan_to_num(X,nan=-9.) if len(X) else np.full((k,3),-9.))
    e=np.linspace(.06,.94,80); z=0*e
    ridge=np.vstack([np.stack(t,1) for t in ((e,1-e,z),(z,e,1-e),(1-e,z,e))])
    return np.vstack(out),ridge
def run(kind,q0,cams,data,names,extra=None,verbose=1,cap=6.,wr=.5):
    n=len(q0)
    vis={m:visible(cams[m]) for m in names}
    def res(v):
        q=v[:n]; C,Rd=curves(kind,q); r=[]
        if extra is not None: C=np.vstack([C,extra(q)])
        for i,m in enumerate(names):
            p=np.r_[v[n+7*i:n+7*i+7],cams[m][7:]]
            for s in vis[m]:
                for X,w in ((C,1),(Rd,wr)):
                    b=np.clip((X.min(1)-.005)/.03,0,1) if X is C else 1.; u=project(p,np.clip(X,-.3,1.3)*np.array(s))
                    r.append(w*b*map_coordinates(data[m][1],[u[:,1],u[:,0]],order=1,mode='nearest')/np.sqrt(300.))
        return np.concatenate(r)*10
    x0=np.r_[q0]+0.
    for m in names: x0=np.r_[x0,cams[m][:7]]
    xs=np.r_[[.02]*n,np.tile([.01,.01,.01,.02,.02,.5,100],len(names))]
    # the residual vector has a varying length when arcs enter or leave the face, so use sum per curve sample count fixed
    def fixed(v):
        r=res(v); r=cap*10/15*np.tanh(r/(cap*10/15)); return r
    f0=fixed(x0); L=len(f0)
    def pad(v):
        r=fixed(v); return np.r_[r,np.zeros(max(0,L+400-len(r)))][:L+400]
    s=least_squares(pad,x0,x_scale=xs,diff_step=1e-6,max_nfev=60)
    out={m:np.r_[s.x[n+7*i:n+7*i+7],cams[m][7:]] for i,m in enumerate(names)}
    if verbose: print(kind,'cost',round(s.cost,3),'deg',np.degrees(s.x[0]).round(3),s.x[1:n].round(4))
    return s.x[:n],out,s.cost
if __name__=='__main__':
    names=list(PICKS); cams={m:fit(m,False)[0] for m in names}; data={m:centre_lines(m) for m in names}
    for m in names: print(m,visible(cams[m]))
    kind=sys.argv[1]; q0={'cone':[np.radians(22.5),.56,.1],'cone0':[np.radians(22.5),.5],'sphere':[np.radians(22.2),.875,.4225]}[kind]
    q,c1,_=run(kind,q0,cams,data,names,cap=8.)
    q,c1,_=run(kind,q,c1,data,names,cap=4.)
    np.save(f'fit-out/cloveroct/joint_{kind}.npy',dict(q=q,cams=c1),allow_pickle=True)
    print({m:c1[m][3:7].round(2).tolist() for m in names})
