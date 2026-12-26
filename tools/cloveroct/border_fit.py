"""Refit on sticker borders: points beside every cut and ridge at the sticker margin must lie on the photo's sticker edges.

Usage: border_fit.py [cone W OFF fixed] ... prints cone angle, apex, margin (mm) from cuts and from ridges.
"""
import sys; mine=sys.argv[1:]; sys.argv=sys.argv[:1]+['cone']; sys.path.insert(0,'tools/cloveroct')
import final_fit as F
from final_fit import *
MMU=np.sqrt(2)/120
def signed(name):
    im=cv2.imread(P+name+'.jpg'); s=(cv2.GaussianBlur(im,(0,0),.6).max(2)>105)
    a,b=distance_transform_edt(s),distance_transform_edt(~s); return np.maximum(a-.5,0)-np.maximum(b-.5,0)
def borders(q,mc,mr,k=110,mask=True):
    """points on face (+,+,+): both sides of every cut at mc, and beside the ridges at mr; with weights."""
    curves=[]
    for g,b,reg in IM:
        X=curve(g@b,q,k); 
        if len(X)<k: continue
        X=np.nan_to_num(X,nan=-9.); w=(X.min(1)>-.01).astype(float)
        for r in reg: w*=ins(X,g@r,q)>-.002
        curves.append((X,w))
    e=np.linspace(0,1,k); z=0*e
    for t in ((e,1-e,z),(z,e,1-e),(1-e,z,e)): curves.append((np.stack(t,1),np.ones(k)))
    if mask: allX=np.vstack([X[w>0] for X,w in curves]); from_=np.concatenate([np.full(int((w>0).sum()),i) for i,(X,w) in enumerate(curves)])
    from scipy.spatial import cKDTree
    P_=[];W_=[];R_=[]; n0=len(curves)-3
    for i,(X,w) in enumerate(curves):
        T_=np.roll(X,-1,0)-np.roll(X,1,0); T_/=np.linalg.norm(T_,axis=1)[:,None]+1e-12; N_=np.cross(T_,NF) ; tree=cKDTree(allX[from_!=i]) if mask else None; mm=mr if i>=n0 else mc
        for sg in (1,-1):
            Q=X+sg*mm*MMU*N_; ok=(w>0)&(Q.min(1)>0)&(tree.query(Q)[0]>(max(mc,mr)+1.1)*MMU) if mask else w>0
            P_.append(Q); W_.append(ok.astype(float)); R_.append(np.full(k,i>=n0))
    return np.vstack(P_),np.concatenate(W_),np.concatenate(R_)
def seed(name,like):
    """Pose from a few corners with another photo's focal length: four corners of one square leave it open."""
    pk=PICKS[name]; ax={'+x':(1,0,0),'-x':(-1,0,0),'+y':(0,1,0),'-y':(0,-1,0),'+z':(0,0,1),'-z':(0,0,-1)}
    o=np.array([ax[k] for k in pk],float); u=np.array(list(pk.values()),float); f=like[6]
    def r(p): return (project(np.r_[p,f,like[7:]],o)-u).ravel()
    best=min((least_squares(r,np.r_[like[:6]*(1+.05*np.random.default_rng(i).normal(size=6)*(i>0))]) for i in range(6)),key=lambda a:a.cost); print(name,'seed rms',np.sqrt(best.cost*2/len(o)).round(2)); return np.r_[best.x,f]
def main():
    use=[a for a in mine if a in {**PICKS,**HOLD}] or list(PICKS); d=np.load('fit-out/cloveroct/final_cone.npy',allow_pickle=True).item(); c=d['cams']
    for m in use:
        if m in HOLD: PICKS[m]=HOLD[m]; c[m]=np.r_[seed(m,c['zii_03']),c['zii_03'][7:]] if m=='zii_11' else fit(m)[0]
    fcs={m:HOLD_FACES.get(m,visible(c[m])[:3]) for m in use}; sd={m:signed(m) for m in use}
    fixed=[float(a) for a in mine if a.replace('.','').isdigit()]
    v=np.r_[fixed or d['q'],.97,1.2,np.concatenate([c[m][:7] for m in use])]; mask0=borders(v[:2],v[2],v[3])[1]>0
    def resid(v,cap,parts=False):
        Q=borders(v[:2],v[2],v[3],mask=False)[0][mask0]; r=[]
        for i,m in enumerate(use):
            p=np.r_[v[4+7*i:11+7*i],c[m][7:]]
            for s in fcs[m]:
                u=project(p,Q*np.array(s)); r.append(cap*np.tanh(map_coordinates(sd[m],[u[:,1],u[:,0]],order=1,mode='nearest')/cap))
        r=np.array(r)
        if parts: return np.abs(r).mean(), [float(np.abs(x).mean().round(2)) for x in r]
        return np.r_[r.ravel(), np.r_[1e4*(v[:2]-fixed),1e2*(v[2:4]-[.97,1.2])] if fixed else []]
    xs=np.r_[.01,.01,.3,.3,np.tile([.01,.01,.01,.02,.02,.5,100],len(use))]
    for cap in (5.,2.5):
        v=least_squares(resid,v,args=(cap,),x_scale=xs,diff_step=1e-4 if cap>3 else 1e-5,max_nfev=9).x; mask0=borders(v[:2],v[2],v[3])[1]>0
    e=resid(v,6.,True); print(mine,'cone',v[:2].round(4),'margins mm',v[2:4].round(3),'mean px',e[0].round(3),e[1],flush=True)
    for m in use:
        if m in HOLD: np.save(f'fit-out/cloveroct/cam_{m}.npy',np.r_[v[4:11],c[m][7:]])
    if not mine: np.save('fit-out/cloveroct/border.npy',dict(q=v[:2],m=v[2:4],cams={m:np.r_[v[4+7*i:11+7*i],c[m][7:]] for i,m in enumerate(use)}),allow_pickle=True)
main()
