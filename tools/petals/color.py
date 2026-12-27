"""The colour of every piece in the product photo: python color.py <photos> <names...>; writes fit/<name>-colors.json and a preview."""
import cv2,json,sys,numpy as np
from grooves import D,load,top
from outline import apply
from pieces import pieces,Polygon
def sample(img,H,f,inset=.035):
    g=f.buffer(-inset)
    while g.is_empty: inset*=.7; g=f.buffer(-inset)
    if g.geom_type!='Polygon': g=max(g.geoms,key=lambda q:q.area)
    x0,y0,x1,y1=g.bounds; S=max(40/max(x1-x0,y1-y0),30); v,A=top(img,H,(x0,y0,x1,y1),S)
    m=np.zeros(v.shape[:2],np.uint8); cv2.fillPoly(m,[apply(A,np.array(g.exterior.coords)).round().astype(int)],255)
    px=v[m>0].astype(float); return np.median(px,0)[::-1],px.std(0).mean()
if __name__=='__main__':
    for n in sys.argv[2:]:
        img,H,_=load(n); j=json.load(open(f'{D}/fit/{n}-g.json')); H=np.array(j['H']); L=j.get('L',1.3925); r,real,hid=pieces(n,L)
        col=[]
        for f,w in r: c,s=sample(img,H,f); col.append([round(x) for x in c]); 
        json.dump(col,open(f'{D}/fit/{n}-colors.json','w'))
        b=np.array([f.bounds for f,_ in r]); box=(b[:,0].min()-.1,b[:,1].min()-.1,b[:,2].max()+.1,b[:,3].max()+.1); S=min(900/(box[2]-box[0]),900/(box[3]-box[1]))
        v,A=top(img,H,box,S); w=np.full_like(v,30)
        for (f,_),c in zip(r,col): cv2.fillPoly(w,[apply(A,np.array(f.buffer(-.015).exterior.coords)).round().astype(int)],c[::-1],cv2.LINE_AA)
        cv2.imwrite(f'{D}/fit/col-{n}.png',np.hstack([v,w])); print(n,len(r))
