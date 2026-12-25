import sys; sys.path.insert(0,'tools/cloveroct')
from ex import *
side=np.arccos(np.cos(T)**2); az=np.degrees(np.pi-np.arctan(1/np.cos(T)))
A2=nb(side,np.radians(az)); X1=nb(side,0); A3=nb(np.pi/4,0)
print('az',az,'A2',A2.round(4),'A3',A3.round(4))
def sc(a,regions,k=420):
    X=cone_pts(a,k); ok=(X.min(1)>.022)
    for r in regions: ok&=inside(X,r)>.012
    X=X[ok]
    if len(X)<4: return 99,0
    L=np.linalg.norm(np.diff(X,axis=0),axis=1); L=L[L<.05].sum(); t=0
    for m in names:
        u=project(cams[m],X); t+=np.minimum(map_coordinates(data[m][1],[u[:,1],u[:,0]],order=1,mode='nearest'),8)
    return t.mean()/len(names),L
n=5000; i=np.arange(n)+.5; ph=np.arccos(1-2*i/n); th=np.pi*(1+5**.5)*i
D=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1); D=D[D@A1>.2]
def polar(b): return np.degrees(np.arccos(b@A1)).round(1),np.degrees(np.arctan2(b@E2,b@E1)).round(1)
for nm,reg,known,Lm in (('D1&D2',[A1,A2],[],.12),('D1&X1',[A1,X1],[A3],.06),('D1&D3',[A1,A3],[X1],.05)):
    r=[(*sc(b,reg),b) for b in D]; r=[t for t in r if t[1]>Lm]; r.sort(key=lambda t:t[0]); got=[]
    for s,L,b in r[:60]:
        o=minimize(lambda v:(lambda t:t[0]+ (5 if t[1]<Lm*.8 else 0))(sc(v/np.linalg.norm(v),reg)),b,method='Nelder-Mead',options=dict(maxiter=120,xatol=1e-4,fatol=1e-4)); b=o.x/np.linalg.norm(o.x)
        if any(b@g[1]>np.cos(np.radians(1.5)) for g in got): continue
        got.append((o.fun,b,sc(b,reg)[1]))
    got.sort(key=lambda t:t[0]); print(nm)
    for s,b,L in got[:14]: print('  ',round(s,2),'len',round(L,2),'dir',b.round(3),'polar D1',polar(b),'to others',[float(np.degrees(np.arccos(b@v)).round(1)) for v in (A2,X1,A3)])
