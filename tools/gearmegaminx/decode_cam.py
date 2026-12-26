"""Camera of kewbz-8.jpg, which shows a scrambled puzzle half way through R2: R layer turned 90, slice 45, L layer still."""
import sys,json; sys.path.insert(0,'tools/gearmegaminx')
from cam import *
import numpy as np
from scipy.optimize import least_squares
r=2**.5; g=1.618
W=[((0,g/r,g/r),(465,410)),((0,g/r,-g/r),(285,88)),((0,r,0),(370,230)),((0,0,r),(505,580)),((-1,0,1),(285,555)),((1,1,0),(575,230)),((-1,1,0),(180,285)),((-1,1,1),(255,430)),((1,1,1),(642,390)),((1,1,-1),(495,66)),((-1,1,-1),(108,190)),((-1,-1,1),(318,678))]
X=np.array([a for a,_ in W],float); x=np.array([b for _,b in W],float); pp=np.array([365,365.])
def rx(P,a): c,s=np.cos(a),np.sin(a); return P@np.array([[1,0,0],[0,c,-s],[0,s,c]]).T
def pose(d):  # d = extra angle of the slice and of the R layer beyond 45 and 90 degrees
    Y=X.copy(); m=np.abs(X[:,0])<.1; k=X[:,0]>.5; Y[m]=rx(X[m],d[0]); Y[k]=rx(X[k],d[1]); return Y
R0=np.array([[.87,.03,.49],[-.29,-.54,.79],[.4,-.84,-.36]]); u,_,v=np.linalg.svd(R0); R0=u@np.diag([1,1,np.linalg.det(u@v)])@v
import cv2
best=None
for f in (900,1500,3000):
    p0=np.r_[cv2.Rodrigues(R0)[0].ravel(),0,0,f/172,np.log(f),0,0]
    s=least_squares(lambda p:np.r_[(project(p[:7],pose(p[7:]),pp)-x).ravel(),(p[6]-7.3)*5],p0,x_scale=[.1,.1,.1,.1,.1,1,.1,.1,.1])
    print(f,round(s.cost,1),'extra angles',np.round(np.degrees(s.x[7:]),1))
    if best is None or s.cost<best.cost: best=s
p=best.x; print(np.round(p,3)); print(np.round(project(p[:7],pose(p[7:]),pp)-x,1)); np.save('fit-out/gearmegaminx/k8-cam.npy',p[:7])
json.dump(dict(R=cv2.Rodrigues(p[:3])[0].ravel().tolist(),t=p[3:6].tolist(),f=float(np.exp(p[6])),pp=pp.tolist(),extra=p[7:].tolist()),open('fit-out/gearmegaminx/k8-cam.json','w'))
