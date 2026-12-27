"""Outline of a flake of the Snow Mystery, averaged over its twelve mirror images, from the shop photo taken straight from above."""
import cv2,sys,numpy as np
D=sys.argv[1]; v=cv2.imread(f'{D}/more/snow-c4873.jpg'); g=cv2.cvtColor(v,cv2.COLOR_BGR2GRAY); m=(cv2.GaussianBlur(g,(0,0),1)<246).astype(np.uint8)
n,lab,st,ct=cv2.connectedComponentsWithStats(m); k=1+st[1:,4].argmax(); m=(lab==k).astype(np.uint8); M=cv2.moments(m); cx,cy=M['m10']/M['m00'],M['m01']/M['m00']; print('centre',cx,cy,st[k])
S=4.; best=None
f=m.astype(np.float32)
def fold(cx,cy,a0,r=300,N=601):
    x=np.linspace(-r,r,N); X,Y=np.meshgrid(x,x); acc=np.zeros((N,N),np.float32)
    for i in range(6):
        for s in (1,-1):
            t=np.radians(60*i+a0); u,w=X*s,Y; acc+=cv2.remap(f,(cx+np.cos(t)*u-np.sin(t)*w).astype(np.float32),(cy+np.sin(t)*u+np.cos(t)*w).astype(np.float32),cv2.INTER_LINEAR)
    return acc/12
for a0 in np.arange(-6,6.1,1):
    a=fold(cx,cy,a0); q=((a-.5)**2).mean(); best=max(best or (0,),(q,a0))
print(best); a0=best[1]; b=(0,)
for dx in np.arange(-4,4.1,1):
    for dy in np.arange(-4,4.1,1): b=max(b,(((fold(cx+dx,cy+dy,a0,300,301)-.5)**2).mean(),dx,dy))
print(b); cx+=b[1]; cy+=b[2]; a=fold(cx,cy,a0,300,1201)
cs,_=cv2.findContours((a>.5).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=cv2.contourArea)[:,0]/2-300; c[:,1]*=-1
R=np.hypot(*c.T).max(); print('radius px',R); c/=R; an=np.degrees(np.arctan2(c[:,0],c[:,1])); w=(an>=0)&(an<=30); q=c[w]; o=np.argsort(np.arange(len(q))); L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; print('half flake, x across y out:',[(round(float(np.interp(t,L,q[:,0])),3),round(float(np.interp(t,L,q[:,1])),3)) for t in np.linspace(0,L[-1],30)])
big=cv2.resize(v,None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC); lab=cv2.createCLAHE(6,(8,8)).apply(cv2.cvtColor(big,cv2.COLOR_BGR2GRAY)); big=cv2.cvtColor(lab,cv2.COLOR_GRAY2BGR)
for r in (.2,.3,.4,.45,.5): cv2.circle(big,(int(3*cx),int(3*cy)),int(3*r*R),(0,120,255),1)
r=int(3*R*.62); cv2.imwrite(f'{D}/fit/q.png',big[int(3*cy)-r:int(3*cy)+r,int(3*cx)-r:int(3*cx)+r])
