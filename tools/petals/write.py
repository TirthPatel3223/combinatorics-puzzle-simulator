"""Writes src/rounds/puzzles/petals.data.ts from fit/geranium.json (export.py) and the Eliac's own closed cuts: python write.py <photos dir>"""
import json,sys,cv2,numpy as np
from shapely.geometry import LineString,Point
from shapely.ops import unary_union,polygonize
from eliacmodel import cuts,A as MA,B as MB
from model import Q,U
import pieces; from pieces import disc
from votes import vote; from color import top; from outline import apply
D=sys.argv[1]; g=json.load(open(f'{D}/fit/geranium.json'))
def corners(f,W):
    """Where the outline passes from one circle to another."""
    xy=np.array(f.exterior.coords)[:-1]; mid=(xy+np.roll(xy,-1,0))/2
    on=np.array([[abs(np.linalg.norm(m-c)-1) for c,_ in W] for m in mid]).argmin(1)
    # slivers of an edge between two others are no wall of their own
    out=[xy[i] for i in range(len(xy)) if on[i]!=on[i-1]]; keep=[]
    for p in out:
        if not any(np.linalg.norm(p-q)<.02 for q in keep): keep.append(p)
    return np.array(keep)
# --- the Eliac
P=cuts(); lines=[]
for c,m in P.items():
    if m.all(): r=np.array(c)+U; lines.append(LineString(np.vstack([r,r[:1]]))); continue
    st=np.nonzero(m&~np.roll(m,1))[0]
    for a in st:
        seq=[np.array(c)+U[(a-1)%Q],]; k=a
        while m[k%Q]: seq.append(np.array(c)+U[k%Q]); k+=1
        seq.append(np.array(c)+U[k%Q]); lines.append(LineString(seq))
reg=disc(MA).union(disc(MB)); faces=[f for f in polygonize(unary_union(lines)) if f.area>1e-4 and reg.buffer(1e-3).contains(f.representative_point())]
img=cv2.imread(f'{D}/photos/eliac-puzzle-0.jpg'); H=np.array(json.load(open(f'{D}/fit/eliac-puzzle-0.json'))['H'])
kinds=[]; at=[]
for f in faces:
    xy=np.array(f.exterior.coords)[:-1]; mid=(xy+np.roll(xy,-1,0))/2; seg=np.linalg.norm(np.roll(xy,-1,0)-xy,axis=1); c0=f.representative_point(); W=[]
    for c in P:
        ln=seg[np.abs(np.linalg.norm(mid-c,axis=1)-1)<1e-4].sum()
        if ln>.02: W.append((np.array(c),-1 if c0.distance(Point(c))<1 else 1))
    cs=corners(f,W); m=cs.mean(0) if len(cs)>1 else np.array(f.centroid.coords[0]); w=[(c-m,s) for c,s in W]
    rot=lambda k:[((c[0],c[1]),(-c[1],c[0]),(-c[0],-c[1]),(c[1],-c[0]))[k]+(s,) for c,s in w]
    hit=None
    for i,(K,_) in enumerate(kinds):
        for k in range(4):
            if len(K)==len(w) and all(min(np.hypot(x-u,y-v)+9*(s!=t) for u,v,t in rot(-k%4))<3e-3 for x,y,s in K): hit=(i,k); break
        if hit: break
    if not hit: kinds.append(([(float(c[0]),float(c[1]),s) for c,s in w],(cs-m).tolist())); hit=(len(kinds)-1,0)
    q=f.buffer(-.05 if f.area>.05 else -.03); q=q if not q.is_empty else f.buffer(-.012); q=q if q.geom_type=='Polygon' else max(q.geoms,key=lambda z:z.area)
    x0,y0,x1,y1=q.bounds; v,A=top(img,H,(x0,y0,x1,y1),200); k=np.zeros(v.shape[:2],np.uint8); cv2.fillPoly(k,[apply(A,np.array(q.exterior.coords)).round().astype(int)],255); med=np.median(v[k>0],0)[::-1]
    hue=cv2.cvtColor(np.uint8([[med[::-1]]]),cv2.COLOR_BGR2HSV)[0,0]; col='orange' if hue[0]<25 else 'teal' if hue[0]<110 else 'purple'; at.append((hit[0],m,hit[1],col,round(f.area,3),[int(x) for x in med]))
from collections import Counter
print('eliac',len(at),'kinds',[(len(w),len(c),sum(a[0]==i for a in at)) for i,(w,c) in enumerate(kinds)],Counter(a[3] for a in at))
for a in sorted(at,key=lambda a:a[4])[:8]: print(a)
n3=lambda x:repr(round(float(x)+0.,5)+0.)
order=['arm','tip','pentagon','pane','dome','bar','star']; T=[]
def kindline(name,w,c): return f"  {name}: {{ walls: [{', '.join('[%s, %s, %d]'%(n3(x),n3(y),s) for x,y,s in w)}], corners: [{', '.join('[%s, %s]'%(n3(x),n3(y)) for x,y in c)}] }},"
T.append('/** Written by tools/petals/write.py; the fit is described in docs/rounds.md. Seen from above: x to the right, y up; circles of radius 1. */\n')
T.append('export interface Outline {\n  /** Middle of a circle from the middle of the piece, and whether the piece lies outside it (1) or inside (-1). */\n  readonly walls: readonly (readonly [x: number, y: number, side: number])[];\n  readonly corners: readonly (readonly [x: number, y: number])[];\n}\n')
T.append('/** Kind, middle, how far it is turned (in steps of the puzzle), colour. */\nexport type Placed = readonly [kind: number, x: number, y: number, turn: number, color: number];\n')
T.append('/** The seven shapes all Geraniums are made of. */\nexport const SHAPES = {'); T+= [kindline(k,g['shapes'][k]['walls'],g['shapes'][k]['corners']) for k in order]; T.append('} as const satisfies Readonly<Record<string, Outline>>;\n')
T.append('/** Discs, hidden circles, names of the colours and pieces, turned in steps of 18°; kinds as in SHAPES. */\nexport const GERANIUMS = {')
for n,p in g['puzzles'].items():
    cols=list(dict.fromkeys(a[4] for a in p['pieces'])); pt=lambda q:'[%r, %r]'%tuple(round(float(v)+0.,13)+0. for v in q)  # exact, or poses that should come back do not
    T.append(f"  '{n}': {{\n    discs: [{', '.join(map(pt,p['real']))}],\n    hidden: [{', '.join(map(pt,p['hidden']))}],\n    colors: [{', '.join(repr(c) for c in cols)}],\n    pieces: [")
    row=[f"[{order.index(k)}, {n3(x)}, {n3(y)}, {t}, {cols.index(c)}]" for k,x,y,t,c in p['pieces']]
    for i in range(0,len(row),6): T.append('      '+', '.join(row[i:i+6])+',')
    T.append('    ],\n  },')
T.append('} as const satisfies Readonly<Record<string, { discs: readonly (readonly [number, number])[]; hidden: readonly (readonly [number, number])[]; colors: readonly string[]; pieces: readonly Placed[] }>>;\n')
T.append('/** The Eliac: circles 1/sqrt 2 apart whose cuts close by themselves; pieces turned in steps of 90°. */\nexport const ELIAC_SHAPES: readonly Outline[] = ['); T+=[kindline('x',w,c).replace('  x: ','  ') for w,c in kinds]; T.append('];')
T.append('export const ELIAC_PIECES: readonly Placed[] = ['); row=[f"[{k}, {n3(m[0])}, {n3(m[1])}, {t}, {['orange','teal','purple'].index(c)}]" for k,m,t,c,_,_ in at]
for i in range(0,len(row),6): T.append('  '+', '.join(row[i:i+6])+',')
T.append('];'); open('src/rounds/puzzles/petals.data.ts','w',encoding='utf8',newline='\n').write('\n'.join(T)+'\n'); print(sum(map(len,T)))
