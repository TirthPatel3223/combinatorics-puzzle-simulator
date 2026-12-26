"""Inside disc D1 every extra cut should be a neighbour's cone carried round D1's axis. Scan the azimuth."""
import sys; sys.path.insert(0,'tools/cloveroct')
from joint import *
d=np.load('fit-out/cloveroct/joint_cone.npy',allow_pickle=True).item(); q=d['q']; cams=d['cams']
names=list(PICKS); data={m:centre_lines(m) for m in names}
T=np.radians(22.5); W,OFF=q[1],q[2]
if len(sys.argv)>1: W,OFF=float(sys.argv[1]),float(sys.argv[2])
A1=np.array([np.cos(T),np.sin(T),0])           # disc on edge x-y near +x, face (+,+,+)
E1=np.array([-np.sin(T),np.cos(T),0]); E2=np.array([0,0,1.])   # azimuth 0 = towards +y, 90 = +z (into the face)
def nb(delta,psi): return np.cos(delta)*A1+np.sin(delta)*(np.cos(psi)*E1+np.sin(psi)*E2)
def inside(X,a):
    Y=X-OFF*a; return Y@a-np.cos(W)*np.linalg.norm(Y,axis=1)
def score(a,k=500,seg=False):
    X=cone_curve(a,np.cos(W),k,OFF); X=np.nan_to_num(X,nan=-9.); ok=(X.min(1)>.02)&(inside(X,A1)>.004)&(np.abs(inside(X,a))<1e-6)
    X=X[ok]
    if len(X)<8: return 99,0,X
    t=0
    for m in names:
        u=project(cams[m],X); t+=np.minimum(map_coordinates(data[m][1],[u[:,1],u[:,0]],order=1,mode='nearest'),8)
    return t.mean()/len(names),len(X)/k,X
if __name__=='__main__':
    for nm,dl in (('45',np.pi/4),('31.4',np.arccos(np.cos(T)**2))):
        r=[(score(nb(dl,np.radians(p))),p) for p in np.arange(-180,180,1.)]
        r=[(s[0],p,s[1]) for s,p in r if s[1]>.02]; 
        loc=[r[i] for i in range(1,len(r)-1) if r[i][0]<=r[i-1][0] and r[i][0]<=r[i+1][0] and r[i][0]<2.6]
        print(nm,[(p,round(s,2),round(l,2)) for s,p,l in loc])
    r=[(score(nb(np.radians(dl),np.radians(p)))[:2],dl,p) for dl in np.arange(15,75,1.5) for p in np.arange(-180,180,3.)]
    r=sorted((s[0],dl,p,round(s[1],2)) for s,dl,p in r if s[1]>.05)
    print('free'); 
    for t in r[:45]: print(np.round(t,2),end=' ')
