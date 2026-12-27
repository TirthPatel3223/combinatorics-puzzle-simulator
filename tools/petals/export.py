"""Writes src/rounds/puzzles/geranium.data.ts: the seven piece shapes, and for each puzzle its circles and where every piece lies."""
import json,sys,numpy as np
from collections import Counter
from pieces import *
D=sys.argv[1]; NAMES='mini-geranium pocket-geranium geranium-puzzle geranium-plus geranium-v geranium-w olympic-geranium butterfly-geranium super-geranium super-geranium-plus'.split()
KINDS={.044:'tip',.094:'bar',.128:'star',.175:'pane',.222:'dome',.25:'pentagon',.316:'arm'}
shapes={}  # kind -> (walls round the middle, corners)
def rot(p,a): c,s=np.cos(a),np.sin(a); return np.asarray(p)@np.array([[c,s],[-s,c]])
def corners(f,walls):
    out=[]
    for i,a in enumerate(walls):
        for b in walls[i+1:]:
            d=b[0]-a[0]; q=np.hypot(*d)
            if q>=2: continue
            for s in (1,-1):
                p=(a[0]+b[0])/2+s*np.sqrt(1-q*q/4)*np.array([-d[1],d[0]])/q
                if f.distance(Point(p))<2e-3 and all(s2*(1-np.linalg.norm(p-c))<1e-3 for c,s2,_ in walls) and not any(np.linalg.norm(p-o)<1e-3 for o in out): out.append(p)
    return np.array(out)
def key(W,a): return sorted((round(float(x),3)+0,round(float(y),3)+0,s) for (x,y),s in ((rot(w,a),s) for w,s in W))
def same(A,B): return all(min(np.hypot(x-u,y-v)+9*(s!=t) for u,v,t in B)<4e-3 for x,y,s in A) and len(A)==len(B)
table={}; worst=0
for n in NAMES:
    r,real,hid=pieces(n); votes=json.load(open(f'{D}/fit/{n}-votes.json')); at=[]
    for i,(f,w) in enumerate(r):
        kind=KINDS[min(KINDS,key=lambda a:abs(a-f.area))]; cs=corners(f,w); mid=cs.mean(0); W=[(c-mid,s) for c,s,_ in w]
        if kind not in shapes: shapes[kind]=(W,cs-mid,Counter())
        ref=key(shapes[kind][0],0); hit=[k for k in range(20) if same(key(W,-np.pi*k/10),ref)]
        if not hit: print(n,i,kind,'NOT CONGRUENT',len(w),len(ref)); continue
        shapes[kind][2][len(hit)]+=1; c=votes[i]; x,y=mid
        if n=='geranium-w': c='sky' if c=='light' and y>0 else 'lilac' if c=='blue' else c
        if n=='olympic-geranium' and c=='black' and np.linalg.norm(mid-real[1 if 0 else min(range(5),key=lambda q:np.linalg.norm(mid-real[q]))])>=0:
            b=[q for q in range(5) if np.linalg.norm(mid-real[q])<1]
            if abs(y+1.3)<.1 or y<-1.2: c='green'
            elif len(b)==2: c='white'
        if kind=='pentagon' and np.hypot(x,y)<.01 and n in('geranium-puzzle','geranium-plus','super-geranium','super-geranium-plus'): c='black'
        at.append((kind,round(float(x),6)+0.,round(float(y),6)+0.,hit[0],c))
    table[n]=dict(real=real,hid=hid,at=at); print(n,len(at),Counter(a[0] for a in at),Counter(a[4] for a in at))
for k,(W,cs,c) in shapes.items(): print(k,len(W),len(cs),'turns onto itself x',dict(c),[(np.round(np.hypot(*w),3),round(float(np.degrees(np.arctan2(w[1],w[0])))),s) for w,s in W])
json.dump(dict(shapes={k:dict(walls=[[float(w[0]),float(w[1]),s] for w,s in W],corners=cs.tolist()) for k,(W,cs,c) in shapes.items()},puzzles={n:dict(real=[list(map(float,q)) for q in t['real']],hidden=[list(map(float,q)) for q in t['hid']],pieces=t['at']) for n,t in table.items()}),open(f'{D}/fit/geranium.json','w'))
