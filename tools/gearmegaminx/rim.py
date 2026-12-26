"""Black rim round every sticker of the exported mesh: distance from the sticker's outline to the edge of the flat plastic under it."""
import json, numpy as np
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
mesh=json.load(open('fit-out/gearmegaminx/mesh-solved.json')); body=None; rows={}
for m in mesh:
    X=np.array(m['positions']).reshape(-1,3); I=np.array(m['indices']).reshape(-1,3)
    if not m['color']: body=(X,I); continue
    n=X.mean(0); a,b,c=X[I[:,0]],X[I[:,1]],X[I[:,2]]; N=np.cross(b-a,c-a).sum(0); n=N/np.linalg.norm(N); d=X@n; u=np.cross(n,[.3,.5,.8]); u/=np.linalg.norm(u); v=np.cross(n,u); f=lambda P:np.stack([P@u,P@v],-1)
    top=X[d>d.max()-1e-4]; J=I[(d[I]>d.max()-1e-4).all(1)]; st=unary_union([Polygon(f(X[t])).buffer(1e-5) for t in J])
    B,K=body; fl=K[(np.abs(B[K]@n-d.max())<.004).all(1)]; pl=unary_union([Polygon(f(B[t])).buffer(1e-5) for t in fl if Polygon(f(B[t])).area>1e-9])
    e=[pl.boundary.distance(Point(p)) for g in (st.geoms if hasattr(st,'geoms') else [st]) for p in g.exterior.coords]
    rows.setdefault(m['family'],[]).append((min(e),np.median(e),max(e)))
for k,r in rows.items(): r=np.array(r); print(k,len(r),'rim min %.4f median %.4f max %.4f'%(r[:,0].min(),np.median(r[:,1]),r[:,2].max()))
