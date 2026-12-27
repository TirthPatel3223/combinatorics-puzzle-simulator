"""Which colour of its palette every piece has: a vote of its pixels in the photo. python votes.py <photos dir> names... -> fit/<name>-votes.json"""
import cv2,json,sys,numpy as np
from collections import Counter
from color import *
from shapely import affinity
HUES={'red':(355,'#d8261c'),'orange':(36,'#eda420'),'yellow':(56,'#f4e52e'),'green':(105,'#4fa81e'),'teal':(168,'#66c4b0'),'light':(198,'#6cc4ee'),'blue':(212,'#4da6e8'),'purple':(248,'#4a3aa8'),'lilac':(277,'#bda3d6'),'magenta':(330,'#c2316e'),'pink':(352,'#f0a6b4')}
PAL={'mini-geranium':'red yellow green','pocket-geranium':'red yellow green light','geranium-puzzle':'red yellow green light purple','geranium-v':'red yellow green light purple pink',
 'olympic-geranium':'red yellow green light white black','butterfly-geranium':'red yellow green light purple pink','geranium-w':'red orange yellow green teal light blue purple lilac magenta cream'}
for k in ('geranium-plus','super-geranium','super-geranium-plus'): PAL[k]=PAL['geranium-puzzle']
def vote(px,pal):
    h=cv2.cvtColor(px.reshape(-1,1,3),cv2.COLOR_BGR2HSV).reshape(-1,3).astype(int); out=Counter()
    for H,S,V in h:
        H*=2
        if V<70 and S<150 or V<45: out['black']+=1; continue
        if S<30: out['white']+=1; continue
        if 'cream' in pal and 45<=H<70 and S<100: out['cream']+=1; continue
        if 'pink' in pal and (H>325 or H<15) and S<110: out['pink']+=1; continue
        best=min((c for c in pal if c in HUES and c!='pink'),key=lambda c:min(abs(H-HUES[c][0]),360-abs(H-HUES[c][0]))); out[best]+=1
    return out
if __name__=='__main__':
    for n in sys.argv[2:]:
        r,real,hid=pieces(n); pal=PAL[n].split(); img,H,_=load(n); j=json.load(open(f'{D}/fit/{n}-g.json')); fs=[f for f,_ in r]
        if n=='pocket-geranium': img=cv2.imread(f'{D}/photos/{n}-1.jpg'); j=json.load(open(f'{D}/fit/{n}-1.json'))
        if n=='mini-geranium':
            j=json.load(open(f'{D}/fit/{n}-0.json')); R=real[1]; fs=[affinity.rotate(f,284.5,origin=tuple(R)) if np.hypot(f.representative_point().x-R[0],f.representative_point().y-R[1])<1 else f for f in fs]
        H=np.array(j['H']); out=[]
        for i,f in enumerate(fs):
            g=f.buffer(-.045 if f.area>.06 else -.03)
            if g.is_empty: g=f.buffer(-.02)
            if g.geom_type!='Polygon': g=max(g.geoms,key=lambda q:q.area)
            x0,y0,x1,y1=g.bounds; v,A=top(img,H,(x0,y0,x1,y1),130); m=np.zeros(v.shape[:2],np.uint8); cv2.fillPoly(m,[apply(A,np.array(g.exterior.coords)).round().astype(int)],255)
            c=vote(v[m>0],pal)
            if 'black' not in pal: c.pop('black',0)
            if 'white' not in pal: c.pop('white',0)
            t=sum(c.values()); best=c.most_common(2)
            if not best: print(n,i,'??',f.area,f.centroid); out.append('?'); continue
            out.append(best[0][0])
            if best[0][1]<.75*t: print(n,i,round(f.area,3),(round(f.centroid.x,2),round(f.centroid.y,2)),[(k,round(x/t,2)) for k,x in c.most_common(3)])
        print(n,Counter(out)); json.dump(out,open(f'{D}/fit/{n}-votes.json','w'))
