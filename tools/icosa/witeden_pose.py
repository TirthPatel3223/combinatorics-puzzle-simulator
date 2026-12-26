"""Camera of the WitEden Icosahedral Mixup's shop photo from the crossings of its grooves (pixels of a 4x crop)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
t=np.sqrt(2)-1
S=1.025
P3=np.array([(t,t,1),(1,t,t),(1,-t,t),(t,-t,1),(1,t,-t),(1,-t,-t),(t,1,t),(t,1,-t),(-t,1,t),(-t,t,1),(t,t,-1),(t,-1,t)])
PX=np.array([(350,285),(602,672),(272,1010),(18,592),(1000,970),(648,1300),(866,278),(1240,570),(897,40),(385,50),(1245,1000),(55,1040)],float)*S
def proj(x,X):
    R=Rot.from_rotvec(x[:3]).as_matrix(); Y=X@R.T; f=1-Y[:,2]/x[6]; return np.stack([x[4]+x[3]*Y[:,0]/f,x[5]-x[3]*Y[:,1]/f],-1)
def fit(X,PX):
    best=None
    for r in Rot.random(60,random_state=1).as_rotvec():
        s=least_squares(lambda x:(proj(x,X)-PX).ravel(),[*r,560,650,690,8],bounds=([-7]*3+[100,0,0,3],[7]*3+[2000,1400,1400,60]),loss='soft_l1',f_scale=10)
        if best is None or s.cost<best.cost: best=s
    return best
if __name__=='__main__':
    for m in (1,-1):
        X=P3*[1,1,m]; b=fit(X,PX); e=np.linalg.norm(proj(b.x,X)-PX,axis=1); print(m,b.cost.round(1),e.round(0),b.x.round(3))
    b=fit(P3,PX); x=b.x
    # with a free overall depth of the cuts
    def tip(d,px):
        r=least_squares(lambda s:proj(x,np.array([d])*s[0])[0]-np.array(px)*S,[1.2]); return r.x[0].round(3),np.linalg.norm(r.fun).round(1)
    print('tip z',tip((0,0,1),(18,158)),'tip xy',tip((1,1,0),(1042,607)),'tip x-y',tip((1,-1,0),(232,1368)))
    import cv2
    a=cv2.imread('dev-assets/icosa26/photos/witeden-icosahedral-mixup-02.jpg')
    for n,x0,L in (('black',115,dict(ytip=(1040,460),ysq=(1040,290),beyond=(1110,150),lowtip=(1070,720),lowcorner=(1200,850),orangesq=(620,1000),orangetip=(870,760),xmz=(960,1150),mz=(1130,1190))),('clear',466,dict(top=(600,140),corner=(660,400),tip=(860,540),ytip=(1080,480),ysq=(1040,290),beyond=(1080,130),lowtip=(1100,740),lowcorner=(1170,860)))):
        for k,(u,v) in L.items():
            u=x0+(u-(0 if n=='black' else 0))*S/4; v=140+v*S/4; c=np.median(a[int(v)-3:int(v)+4,int(u)-3:int(u)+4].reshape(-1,3),0); h=cv2.cvtColor(np.uint8([[c]]),cv2.COLOR_BGR2HSV)[0,0]; print(n,k,c[::-1],'hsv',h)
