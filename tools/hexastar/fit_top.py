"""Score plane sets on the rectified top face (cubein-3) as well as the three side faces."""
import math, numpy as np, cv2
import fit_orbits as fo
A=fo.ASSETS
S=300; C=350
im=cv2.imread(A+'/work/top_cubein3.png')
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
TOPDARK=(hsv[...,2]<85).astype(np.uint8)
# keep only well inside the hexagon (circumradius 1 -> apothem .866)
yy,xx=np.mgrid[0:700,0:700]
X=(xx-C)/S; Y=-(yy-C)/S
inside=np.ones_like(X,bool)
for k in range(6):
    a=math.radians(30+60*k); inside&=(X*math.cos(a)+Y*math.sin(a))<=0.866-0.03
TOPDARK=TOPDARK*inside
DTT=cv2.distanceTransform(1-TOPDARK,cv2.DIST_L2,5)
ys,xs=np.nonzero(TOPDARK); TP=(ys[::7],xs[::7])
INSIDE=inside.astype(np.uint8)
def render_top(planes,h):
    img=np.zeros((700,700),np.uint8); zt=h/2
    for n,d in planes:
        nxy=n[:2]; nn=np.linalg.norm(nxy)
        if nn<1e-9: continue
        rhs=d-n[2]*zt
        p0=nxy*rhs/nn**2; dv=np.array([-nxy[1],nxy[0]])/nn
        ts=np.linspace(-2,2,1601); pts=p0[None]+ts[:,None]*dv[None]
        ok=np.ones(len(pts),bool)
        for k in range(6):
            a=math.radians(30+60*k); ok&=(pts[:,0]*math.cos(a)+pts[:,1]*math.sin(a))<=0.866-0.03
        q=pts[ok]
        if len(q)<2: continue
        px=np.clip((C+S*q[:,0]).astype(int),0,699); py=np.clip((C-S*q[:,1]).astype(int),0,699)
        img[py,px]=1
    return img
def score_top(planes,h):
    img=render_top(planes,h)
    if img.sum()<30: return 1e3
    a=DTT[img>0].mean()
    dtp=cv2.distanceTransform(1-img,cv2.DIST_L2,5)
    b=np.minimum(dtp[TP],30).mean()
    return a+0.5*b
if __name__=='__main__':
    B=fo.orbit(np.radians(30),np.radians(30),0.07)
    A_=fo.orbit(0,np.radians(30),0.338)
    for name,pl in (('B',B),('A',A_),('A+B',A_+B)):
        print(name,[round(score_top(pl,h),2) for h in (1.3,1.4,1.5,1.6,1.7)])
