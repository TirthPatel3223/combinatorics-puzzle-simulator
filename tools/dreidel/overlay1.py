import cv2, numpy as np, sys, itertools
sys.path.insert(0,'tools/dreidel')
from model import label
from scipy.optimize import minimize
im=cv2.imread('dev-assets/limcube-dreidel/crops/pm_top.png'); N=im.shape[0]
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
dark=(hsv[...,2]<110).astype(np.float32)
dark_s=cv2.GaussianBlur(dark,(0,0),3)
def bmap(cx,cy,hw,s=1/3,M=450):
    # predicted boundary map on the face z=1, rendered in the image frame
    ys,xs=np.mgrid[0:M,0:M]
    # sample at coarser grid M x M of the rectified image coordinates
    u=(xs*N/M-cx)/hw; v=(cy-ys*N/M)/hw
    P=np.stack([u.ravel(),v.ravel(),np.ones(u.size)],1)
    code,_=label(P,s)
    c=code.reshape(M,M)
    b=np.zeros((M,M),bool)
    b[:-1,:]|=c[:-1,:]!=c[1:,:]; b[:,:-1]|=c[:,:-1]!=c[:,1:]
    inside=(abs(u)<=1)&(abs(v)<=1)
    return b&inside
def score(p,s=1/3):
    cx,cy,hw=p
    b=bmap(cx,cy,hw,s,225)
    ys,xs=np.nonzero(b)
    if len(ys)<50: return 0
    return -dark_s[(ys*4).clip(0,N-1),(xs*4).clip(0,N-1)].mean()
best=None
for hw in (430,445,460):
  for cx in range(430,490,10):
    for cy in range(410,470,10):
      sc=score((cx,cy,hw))
      if best is None or sc<best[0]: best=(sc,(cx,cy,hw))
print(best)
r=minimize(lambda p:score(p),best[1],method='Nelder-Mead',options=dict(xatol=0.5,fatol=1e-4,maxiter=200))
print(r.x,r.fun)
cx,cy,hw=r.x
b=bmap(cx,cy,hw,1/3,900)
out=im.copy(); out[b]=(255,0,255)
cv2.imwrite('dev-assets/limcube-dreidel/crops/ov1_top.png',out)
np.save('dev-assets/limcube-dreidel/top_reg.npy',r.x)
