"""Which way each face's pattern is turned: every step scored against the dark grooves of a photo."""
from camera import *
import itertools
R='dev-assets/fenz/raw/'
P=Puzzle('flower',.54);tip=P.apo/np.cos(2*np.pi/7)
X=[P.pt(0,k,tip) for k in(1,3,4,6)]+[P.pt(1,k,tip) for k in(6,4)]
S={'venus1':((1314,420),[(1512,455),(1680,555),(1683,700),(1527,755),(1350,573),(1437,812)]),
'mars1':((0,0),[(205,25),(362,145),(373,288),(205,320),(38,148),(118,385)]),
'mars2':((446,0),[(645,27),(810,142),(812,300),(645,343),(475,150),(540,390)]),
'mercury1':((446,420),[(653,452),(826,575),(818,740),(632,765),(480,562),(525,812)]),
'mercury2':((892,420),[(1092,452),(1262,560),(1265,712),(1107,752),(926,577),(1007,812)]),
'mercury3':((1338,420),[(1553,450),(1690,562),(1702,712),(1555,755),(1370,567),(1453,810)]),
'earth1':((0,0),[(195,24),(378,152),(371,300),(181,347),(29,132),(81,385)])}
def score(img,c,q,pat,face):
    a=img;h,w=a.shape[:2];f=np.exp(q[6]);yy,xx=np.mgrid[0:h:3,0:w:3];d=np.stack([(xx-c[0])/f,(yy-c[1])/f,np.ones_like(xx,float)],-1).reshape(-1,3)
    Rm=cv2.Rodrigues(q[:3])[0];o=-Rm.T@np.array([q[3],q[4],np.exp(q[5])]);d=d@Rm
    t,fc=Body(P).cast(o,d);ok=fc==face;p=o+d[ok]*t[ok][:,None]
    m=cutmask(P,pat,p,.05);v=a[yy.ravel()[ok],xx.ravel()[ok]].astype(int).max(1);dark=v<75
    return np.corrcoef(m,dark)[0,1]
if __name__=='__main__':
    for n,(o,pts) in S.items():
        a=cv2.imread(R+f'flower_{n}.jpg');c=np.array([a.shape[1]/2,a.shape[0]/2]);x=[((u-o[0])/.7,(w-o[1])/.7) for u,w in pts]
        q,e=fit(X,x,c);r=[]
        for face in(0,1):
            row=[]
            for k in range(7):
                pat=[0,0,0];pat[face]=k;row.append(score(a,c,q,pat,face))
            r.append(np.round(row,2))
        print(n,'px',e.round(1),'right',r[0],'left',r[1],flush=True)
