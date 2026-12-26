"""All curves (main and extra), axis tilt fixed or free, cone or sphere, with the cameras. Usage: final_fit.py cone|sphere [free] [holdout photo]"""
import sys; args=sys.argv[1:]; sys.argv=sys.argv[:1]
sys.path.insert(0,'tools/cloveroct')
from full import *
kind=args[0]; free='free' in args; use=[n for n in names if n not in args]
def groups(t):
    a1=np.array([np.cos(t),np.sin(t),0]); e1=np.array([-np.sin(t),np.cos(t),0]); e2=np.array([0,0,1.]); side=np.arccos(np.cos(t)**2); az=np.pi-np.arctan(1/np.cos(t)); in2=np.pi/2-2*t
    f=lambda d,p:np.cos(d)*a1+np.sin(d)*(np.cos(p)*e1+np.sin(p)*e2); r=lambda b:rotm([0,0,1],side-in2)@b
    a2,x1,a3=f(side,az),f(side,0),f(in2,0); y=r(a1); bq=f(in2,2*az-np.pi); p1=f(side,np.pi-az)
    return [(a1,[]),(x1,[a1]),(bq,[a1,a2]),(p1,[a1,a3]),(r(p1),[a1,x1,y]),(y,[a1,x1])]
def curve(u,q,k):
    return (sphere_curve(q[0]*u,q[1],k) if kind=='sphere' else cone_curve(u,np.cos(q[0]),k,q[1]))
def ins(X,u,q):
    Y=X-(q[0] if kind=='sphere' else q[1])*u; return (q[1]-np.linalg.norm(Y,axis=1)) if kind=='sphere' else (np.arccos(np.clip(np.cos(q[0]),-1,1))-np.arccos(np.clip(Y@u/np.linalg.norm(Y,axis=1),-1,1)))
def images(t):
    out=[]; seen=set()
    for b,reg in groups(t):
        for g in S:
            bb=g@b
            if bb.sum()<.25: continue
            rr=[g@r for r in reg]; key=tuple(np.round(np.r_[bb,*sorted(map(tuple,rr))],6))
            if key not in seen: seen.add(key); out.append((g,b,reg))
    return out
IM=images(T)
def allpts(t,q,k=150):
    gr={id(b):0 for b in ()}; G2=groups(t); base=groups(T); P_,Wt=[],[]
    for g,b,reg in IM:
        j=next(i for i,(bb,rr) in enumerate(base) if np.allclose(bb,b) and len(rr)==len(reg) and all(np.allclose(x,y) for x,y in zip(rr,reg)))
        u=g@G2[j][0]; X=curve(u,q,k)
        if len(X)<k: P_.append(np.zeros((k,3))); Wt.append(np.zeros(k)); continue
        X=np.nan_to_num(X,nan=-9.); w=np.clip((X.min(1)-.008)/.02,0,1)
        for r in G2[j][1]: w=w*np.clip(ins(X,g@r,q)/.015,0,1)
        P_.append(X); Wt.append(w)
    return np.vstack(P_),np.concatenate(Wt)
def main():
    q0=[W,OFF] if kind=='cone' else [.875,.4225]
    c=dict(cams)
    def resid(v,cap,raw=False):
        t=v[2] if free else T; X,w=allpts(t,v[:2]); keep=w>0; r=[]; tot=0;s2=0
        for i,m in enumerate(use):
            p=np.r_[v[3+7*i:10+7*i],cams[m][7:]]
            for s in visible(cams[m]):
                u=project(p,np.clip(X,-.3,1.3)*np.array(s)); d=map_coordinates(data[m][1],[u[:,1],u[:,0]],order=1,mode='nearest')*w
                if raw: tot+=w.sum(); s2+=np.minimum(d,6).sum()
                else: r.append(cap*np.tanh(d/cap))
        return s2/tot if raw else np.concatenate(r+[[0. if free else 100*(v[2]-T)]])
    v=np.r_[q0,T,np.concatenate([cams[m][:7] for m in use])]
    if kind=='sphere': pass
    xs=np.r_[.02,.02,.02,np.tile([.01,.01,.01,.02,.02,.5,100],len(use))]
    for cap in (6.,2.5):
        s=least_squares(resid,v,args=(cap,),x_scale=xs,diff_step=1e-5,max_nfev=8); v=s.x
        print(kind,args[1:],'cap',cap,'mean dist px',round(resid(v,0,True),3),'params',v[:2].round(4),'tilt',np.degrees(v[2]).round(3),flush=True)
    np.save(f"fit-out/cloveroct/final_{'_'.join(args)}.npy",dict(kind=kind,q=v[:2],t=v[2],cams={m:np.r_[v[3+7*i:10+7*i],cams[m][7:]] for i,m in enumerate(use)}),allow_pickle=True)
if __name__=='__main__': main()
