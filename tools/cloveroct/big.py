import sys; sys.path.insert(0,'tools/cloveroct')
from joint import *
name=sys.argv[1]; prm=[float(v) for v in sys.argv[2:5]]; out=sys.argv[5]
n=1500; p,im=fit(name,False); o,lam=rectify(p,im,(1,1,1),n)
for a in axes(np.radians(prm[0])):
    X=sphere_curve(prm[1]*a,prm[2])
    if not len(X): continue
    q=np.round(pix(X,n)*4).astype(int); ok=X.min(1)>-.01
    for i in range(len(X)):
        j=(i+1)%len(X)
        if ok[i] and ok[j]: cv2.line(o,tuple(int(v) for v in q[i]),tuple(int(v) for v in q[j]),(255,255,0),2,cv2.LINE_AA,2)
cv2.imwrite(out,o[60:])
