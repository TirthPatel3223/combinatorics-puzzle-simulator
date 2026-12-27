"""Cuts the outline into pieces: exact arcs, polygonised; each piece with the circles that bound it and the side it lies on."""
import sys,numpy as np
from shapely.geometry import LineString,Point,Polygon
from shapely.prepared import prep
from shapely.ops import unary_union,polygonize
from model import *
L=1.3925
def disc(c,r=1): return Polygon(np.array(c)+r*np.c_[np.cos(np.linspace(0,2*np.pi,1441)[:-1]),np.sin(np.linspace(0,2*np.pi,1441)[:-1])])
def pieces(n,L=L,ext=2):
    ds=discs(n,L); P=cuts(ds,L,n in PLUS); real=[d[0] for d in ds[:REAL.get(n,99)]]; hid=hidden(n,L)
    region=unary_union([disc(c) for c in real]+([disc(c) for c in hid] if n!='geranium-w' else [])+([disc((0,0),1.6)] if n=='geranium-w' else []))
    circ=[np.array(c) for c in P]; lines=[]
    if n=='geranium-w':
        out=unary_union([disc(c) for c in real])
        for h in hid:
            k=np.linalg.norm((h+U)[:,None]-np.array(real)[None],axis=2).min(1)>1; circ.append(h); P[(float(h[0]),float(h[1]))]=k
    for c,m in P.items():
        if m.all(): r=np.array(c)+U; lines.append(LineString(np.vstack([r,r[:1]]))); continue
        m=np.convolve(np.r_[m[-ext:],m,m[:ext]].astype(int),np.ones(2*ext+1),'valid')>0
        st=np.nonzero(m&~np.roll(m,1))[0]
        for a in st:
            k=a; seq=[]
            while m[k%Q]: seq.append(np.array(c)+U[k%Q]); k+=1
            if len(seq)>1: lines.append(LineString(seq))
    lines.append(region.boundary)
    ok=prep(region.buffer(1e-3)); faces=[f for f in polygonize(unary_union(lines)) if f.area>2e-5 and ok.contains(f.representative_point())]
    res=[]
    for f in faces:
        xy=np.array(f.exterior.coords)[:-1]; walls=[]; ctr=np.array(f.representative_point().coords[0])
        seg=np.linalg.norm(np.roll(xy,-1,0)-xy,axis=1); mid=(xy+np.roll(xy,-1,0))/2
        for c in circ+hid:
            d=np.linalg.norm(mid-c,axis=1); ln=seg[np.abs(d-1)<1e-4].sum()
            if ln>.012 and not any(np.linalg.norm(w[0]-c)<1e-3 for w in walls): walls.append((c,-1 if Point(ctr).distance(Point(c))<1 else 1,ln))
        res.append((f,walls))
    return res,real,hid
if __name__=='__main__':
    from collections import Counter
    for n in sys.argv[1:]:
        r,_,_=pieces(n); a=sorted(round(f.area,4) for f,_ in r); print(n,len(r),sorted(Counter((round(x,3)) for x in a).items()))
