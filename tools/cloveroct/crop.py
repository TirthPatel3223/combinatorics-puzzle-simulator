import sys; sys.path.insert(0,'tools/cloveroct')
from joint import *
n=1500; p,im=fit('zii_01',False); o,lam=rectify(p,im,(1,1,1),n)
c=o[110:900,40:800]; c=cv2.resize(c,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
for v in range(0,800,50):
    cv2.line(c,(0,(v)*2),(c.shape[1],v*2),(200,200,200),1); cv2.putText(c,str(v+110),(2,v*2+12),0,.5,(0,0,255),1)
    cv2.line(c,(v*2,0),(v*2,c.shape[0]),(200,200,200),1); cv2.putText(c,str(v+40),(v*2+2,12),0,.5,(0,0,255),1)
cv2.imwrite('fit-out/cloveroct/crop.png',c)
