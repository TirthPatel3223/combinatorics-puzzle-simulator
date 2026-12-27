"""Hex Shaper: disc spacing l and dome curvature k (height = -k rho^2, circles of radius 1) from both photos at once.
Points are read off the photos (shown 1700 px wide); each is matched with the nearest corner of a groove."""
import sys,json,numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
P0=np.array([(935,205),(858,240),(1015,238),(860,318),(1025,318),(802,392),(1078,402),(940,357),(700,432),(880,437),(990,437),(1160,455),(700,512),(785,563),(875,523),(985,523),(1070,570),(1155,535),(925,607),(800,180),(885,143),(983,145),(1066,180),(1115,250),(752,250),(662,358),(745,312),(1128,328),(1205,380),(1262,458),(1262,545),(1210,622),(1123,660),(1010,657),(838,652),(725,650),(645,598),(597,514),(605,430)],float)
P1=np.array([(505,350),(652,322),(460,434),(575,497),(620,598),(770,572),(306,422),(345,518),(343,345),(470,275),(607,250),(765,272),(447,578),(575,698),(692,778),(850,750),(1012,573),(1062,685),(888,655),(408,682),(450,790),(565,870),(738,900),(900,873),(1018,797),
 (932,418),(1078,398),(1195,460),(1165,550),(895,508),(1030,318),(1190,350),(1303,403),(1362,490),(1333,575),(1213,655)],float)
def hs(c): return np.array([[np.cos(a),np.sin(a)] for a in np.radians(c)])
def discs(l): return l/np.sqrt(3)*hs([90,210,330])
def corners(l,c):
    """Corners of the grooves of a disc: where the six circles round it meet each other and its rim. The first one leads to a neighbour."""
    q=[c+l*u for u in hs(np.arange(6)*60+0)]; out=[]
    for i in range(6):
        for j in list(range(i))+[-1]:
            a,b=q[i],(q[j] if j>=0 else c); d=b-a; n=np.hypot(*d)
            if n>=2: continue
            for s in (1,-1):
                p=(a+b)/2+s*np.sqrt(1-n*n/4)*np.array([-d[1],d[0]])/n
                if np.hypot(*(p-c))<1.0001: out.append(p)
    return np.array(out)
def model(l,k,turn=None):
    out=[]
    for i,c in enumerate(discs(l)):
        p=corners(l,c); z=-k*(p**2).sum(1)
        if turn and turn[0]==i:
            t=np.radians(turn[1]); p=(p-c)@np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])+c
        out.append(np.c_[p,z])
    return np.vstack(out)
def proj(cam,X): q=R.from_rotvec(cam[:3]).apply(X)+[cam[3],cam[4],cam[5]]; return np.c_[cam[6]*q[:,0]/q[:,2]+cam[7],cam[6]*q[:,1]/q[:,2]+cam[8]]
def near(cam,X,P): q=proj(cam,X); d=np.linalg.norm(q[:,None]-P[None],axis=2); return X[d.argmin(0)]
def start(c2,X2,ctr):
    best=None
    for tilt in (.2,.5,.8):
        r0=R.from_euler('x',np.pi-tilt)
        for a in np.arange(0,2*np.pi,.3):
            f=2200.; cam=np.r_[(r0*R.from_euler('z',a)).as_rotvec(),0,0,9,f]
            g=lambda q:(proj(np.r_[q,f,ctr],X2)-c2).ravel(); s=least_squares(g,cam[:6])
            if best is None or s.cost<best.cost: best=s
    return np.r_[best.x,2200.,ctr]
D=sys.argv[1]; ctr0,ctr1=(850,694),(850,646)
dz=np.c_[discs(1.444),np.zeros(3)]
c0=start(np.array([(937,275),(785,490),(1070,490)],float),dz,ctr0)
# the discs of the second photo, matched every way round
fits=[]
for o in ((0,1,2),(1,2,0),(2,0,1)):
    c1=start(np.array([(555,420),(735,690),(1050,500)],float)[list(np.argsort(o))],dz,ctr1)
    for ang in (60,120,180,240,300):
        cam0,cam1,l,k=c0.copy(),c1.copy(),1.444,.03; turned=o.index(2) if 0 else o[2]
        for it in range(12):
            X0,X1=near(cam0,model(l,k),P0),near(cam1,model(l,k,(turned,ang)),P1)
            # keep track of which corner: indices
            i0=[int(np.linalg.norm(model(l,k)-x,axis=1).argmin()) for x in X0]; i1=[int(np.linalg.norm(model(l,k,(turned,ang))-x,axis=1).argmin()) for x in X1]
            def g(q): return np.r_[(proj(np.r_[q[:7],ctr0],model(q[14],q[15])[i0])-P0).ravel(),(proj(np.r_[q[7:14],ctr1],model(q[14],q[15],(turned,ang))[i1])-P1).ravel()]
            s=least_squares(g,np.r_[cam0[:7],cam1[:7],l,k],loss='soft_l1',f_scale=6,x_scale=np.r_[[.1]*3,1,1,3,500,[.1]*3,1,1,3,500,.05,.02]); q=s.x; cam0=np.r_[q[:7],ctr0]; cam1=np.r_[q[7:14],ctr1]; l,k=q[14:]
        fits.append((s.cost,o,ang,l,k,np.sqrt(np.mean(g(q)**2)),cam0,cam1))
fits.sort(key=lambda f:f[0])
for f in fits[:6]: print(round(f[0]),f[1],f[2],'l %.4f k %.4f rms %.2f'%f[3:6],'f',round(f[6][6]),round(f[7][6]))
b=fits[0]; json.dump(dict(l=b[3],k=b[4],turned=b[1][2],angle=b[2],cam0=b[6].tolist(),cam1=b[7].tolist()),open(f'{D}/fit/hex.json','w'))
