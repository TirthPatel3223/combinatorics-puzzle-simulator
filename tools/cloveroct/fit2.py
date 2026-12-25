import sys; sys.path.insert(0,'tools/cloveroct')
from joint import *
names=list(PICKS); cams={m:fit(m,False)[0] for m in names}; data={m:centre_lines(m) for m in names}
def cost(q,ms,cap=8):
    if q[1]<=0 or q[2]<=0: return 99
    C,_=curves('sphere',q,180); b=np.clip((C.min(1)-.005)/.03,0,1)
    if b.sum()<200: return 99
    t=0
    for m in ms:
        u=project(cams[m],np.clip(C,-.3,1.3)); d=map_coordinates(data[m][1],[u[:,1],u[:,0]],order=1,mode='nearest'); t+=np.sum(b*np.minimum(d,cap))/b.sum()
    return t/len(ms)
res=[]
for d in (15,18.4,20,22.5,25,26.6,30):
    for c in (.8,.95,1.1,1.3,1.6):
        for w in (.46,.5,.54,.58,.64):
            q=[np.radians(d),c,w]; res.append((cost(q,names),q))
res.sort(key=lambda t:t[0])
for c0,q in res[:8]:
    o=minimize(cost,q,args=(names,),method='Nelder-Mead',options=dict(maxiter=250,xatol=1e-4,fatol=1e-4,initial_simplex=[q,[q[0]+.05,*q[1:]],[q[0],q[1]+.05,q[2]],[q[0],q[1],q[2]+.03]]))
    print(round(c0,3),round(o.fun,3),np.degrees(o.x[0]).round(2),o.x[1:].round(4),[round(cost(o.x,[m]),2) for m in names])
