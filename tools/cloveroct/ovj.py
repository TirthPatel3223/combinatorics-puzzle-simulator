import sys; sys.path.insert(0,'tools/cloveroct')
from joint import *
def draw(im,p,X,s,col,sc=2):
    u=project(p,np.clip(X,-.5,1.5)*np.array(s))*sc; ok=X.min(1)>-.004
    for i in range(len(X)-1):
        if ok[i] and ok[i+1]: cv2.line(im,tuple(int(v) for v in np.round(u[i]*4)),tuple(int(v) for v in np.round(u[i+1]*4)),col,1,cv2.LINE_AA,2)
def overlay(q,cams,name,extras=(),sc=2,kind='cone',cols=((255,0,255),(255,255,0),(0,160,255),(255,255,255))):
    im=cv2.resize(cv2.imread(P+name+'.jpg'),None,fx=sc,fy=sc,interpolation=cv2.INTER_CUBIC)
    for s in visible(cams[name]):
        for a in axes(q[0]):
            X=sphere_curve(q[1]*a,q[2]) if kind=='sphere' else cone_curve(a,np.cos(q[1]),720,q[2] if len(q)>2 else 0)
            if len(X): draw(im,cams[name],np.vstack([X,X[:1]]),s,cols[0],sc)
        for i,e in enumerate(extras):
            for X in e: draw(im,cams[name],X,s,cols[1+i%3],sc)
    return im
if __name__=='__main__':
    kind=sys.argv.pop(1); d=np.load(f'fit-out/cloveroct/joint_{kind}.npy',allow_pickle=True).item()
    for n in sys.argv[1:]: cv2.imwrite(f'fit-out/cloveroct/ovj_{n}.png',overlay(d['q'],d['cams'],n))
