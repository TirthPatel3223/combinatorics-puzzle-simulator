import sys,itertools,json; sys.path.insert(0,'tools/tetra'); import tori,numpy as np
from concurrent.futures import ProcessPoolExecutor
def one(a):
    k,g=a; return tori.camera((k,C[k],np.array(g),60,1.4)),
C={'box':np.r_[.15,-.3,.1,30,30,16,.08],'dark':np.r_[-.1,0,0,30,30,16,.08]}
def job(g):
    out=[];cams=[]
    for k in C:
        lab=tori.load(k,60)[1]; ys,xs=np.nonzero(lab>=0); x=C[k].copy(); x[3:6]=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2,max(np.ptp(xs),np.ptp(ys))/3.1
        c=tori.camera((k,x,np.array(g),60,1.4)); out.append(tori.err(c,np.array(g),lab,k=='box',1.4)); cams.append(c.tolist())
    return sum(out),out,g,cams
if __name__=='__main__':
    G=[(b,s,.28,.13,t) for b in (1.4,1.7,2.0,2.4) for s in (.08,.16,.28) for t in (1.3,1.5,1.8,2.5)]
    with ProcessPoolExecutor(10) as ex: r=sorted(ex.map(job,G),key=lambda t:t[0])
    for x in r[:8]: print(round(x[0],4),np.round(x[1],4),x[2])
    print('worst',round(r[-1][0],4)); json.dump(r[0],open('fit-out/toribest.json','w'))
