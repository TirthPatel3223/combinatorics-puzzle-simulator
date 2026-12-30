"""A small z-buffer for the meshes quicklook.gen.ts writes: pictures of them, and masks to lay over photographs."""
import numpy as np, numba as nb
def load(path):
    b=open(path,'rb').read(); nv,nf=np.frombuffer(b,np.int32,2); o=8
    v=np.frombuffer(b,np.float32,nv*3,o).reshape(-1,3); o+=12*nv
    n=np.frombuffer(b,np.float32,nv*3,o).reshape(-1,3); o+=12*nv
    c=np.frombuffer(b,np.uint8,nv*3,o).reshape(-1,3); o+=3*nv
    f=np.frombuffer(b[o:],np.uint32,nf*3).reshape(-1,3)
    return v.astype(np.float64),n.astype(np.float64),c.astype(np.float64),f.astype(np.int64)
@nb.njit(cache=True)
def _fill(P,A,F,W,H,out,Z):
    for t in range(F.shape[0]):
        a,b,c=F[t]; x0,y0,z0=P[a]; x1,y1,z1=P[b]; x2,y2,z2=P[c]
        d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-12: continue
        for y in range(max(0,int(np.ceil(min(y0,y1,y2)-.5))),min(H-1,int(np.floor(max(y0,y1,y2)-.5)))+1):
            for x in range(max(0,int(np.ceil(min(x0,x1,x2)-.5))),min(W-1,int(np.floor(max(x0,x1,x2)-.5)))+1):
                px,py=x+.5,y+.5
                u=((x1-px)*(y2-py)-(x2-px)*(y1-py))/d; v=((x2-px)*(y0-py)-(x0-px)*(y2-py))/d; w=1-u-v
                if u<-1e-9 or v<-1e-9 or w<-1e-9: continue
                z=u*z0+v*z1+w*z2
                if z>Z[y,x]:
                    Z[y,x]=z
                    for k in range(A.shape[1]): out[y,x,k]=u*A[a,k]+v*A[b,k]+w*A[c,k]
def draw(mesh,W3,c,f,D,W,H,ss=2,light=(.35,.65,.7),bg=(255,255,255),shade=True):
    """W3 turns the model to the camera's axes (x right, y up, z to the eye), which is D from the middle; f: pixels per unit at distance 1."""
    v,n,col,F=mesh; q=v@np.asarray(W3).T; m=n@np.asarray(W3).T; k=1/(D-q[:,2])
    P=np.stack([ss*(c[0]+f*q[:,0]*k),ss*(c[1]-f*q[:,1]*k),k],1)
    A=np.concatenate([m,col],1); out=np.zeros((H*ss,W*ss,6)); Z=np.zeros((H*ss,W*ss)); _fill(P,A,F,W*ss,H*ss,out,Z)
    N=out[...,:3]/np.maximum(np.linalg.norm(out[...,:3],axis=2),1e-9)[...,None]; L=np.array(light)/np.linalg.norm(light)
    s=(.45+.6*np.clip(N@L,0,1)+.08*np.clip(N[...,2],0,1))[...,None] if shade else 1
    im=np.where(Z[...,None]>0,np.clip(out[...,3:]*s,0,255),np.array(bg,float)); hit=Z>0
    return im.reshape(H,ss,W,ss,3).mean((1,3)), hit.reshape(H,ss,W,ss).mean((1,3))
def frame(d,up):
    z=np.array(d,float); z/=np.linalg.norm(z); x=np.cross(up,z); x/=np.linalg.norm(x); return np.stack([x,np.cross(z,x),z])
def aim(a,e=0):
    a,e=np.radians([a,e]); return np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)])
if __name__=='__main__':
    import sys; from PIL import Image
    # rast.py out.png az,el az,el ... -- mesh ...
    i=sys.argv.index('--'); views=[tuple(map(float,a.split(','))) for a in sys.argv[2:i]]; S=[]
    for p in sys.argv[i+1:]:
        me=load(p); R=np.linalg.norm(me[0],axis=1).max(); s=460
        S.append(np.concatenate([draw(me,frame(aim(*v),[0,1,0] if abs(v[1])<89 else [0,0,-1]),(s/2,s/2),s*.47*7/R*.98,7,s,s)[0] for v in views],1))
    Image.fromarray(np.concatenate(S,0).astype(np.uint8)).save(sys.argv[1])
