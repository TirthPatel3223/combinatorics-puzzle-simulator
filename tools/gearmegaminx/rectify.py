import sys; sys.path.insert(0,'tools/gearmegaminx')
from cam import *
S=150 # px per unit
W=int(2.3*S); H=int(2.1*S)
gx,gy=np.meshgrid((np.arange(W)+.5)/S-1.15,(np.arange(H)+.5)/S-0.1)
GRID=np.stack([gx,gy],-1)
from matplotlib.path import Path
INS=Path(PENT).contains_points(GRID.reshape(-1,2)).reshape(H,W)
def rect(img,p,f,pp):
    xy=project(p,to3(f,GRID),pp).astype(np.float32)
    return cv2.remap(img,xy[...,0],xy[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
PH={'c1':dict(file='cubicle-1.jpg',f0=1100,picks=[((-1,1,1),(330,500)),((1,1,1),(1345,350)),((0,1/PHI,PHI),(850,610)),((0,-1/PHI,PHI),(970,1290)),((-1,-1,1),(470,1460)),((1,-1,1),(1440,1310)),((-PHI,0,1/PHI),(50,920)),((PHI,0,1/PHI),(1600,780))],
   map=lambda q:(530+q[0]/4,100+q[1]/4),faces=[(-1,0,PHI),(1,0,PHI),(0,PHI,1)]),
}
_v=lambda x,y,z:(x,y,z)
# colour frame: white (1,0,PHI), yellow (-1,0,PHI), blue (0,PHI,1), purple (0,-PHI,1), red (PHI,1,0), green (PHI,-1,0)
PH['k4']=dict(file='kewbz-4.jpg',f0=4000,map=lambda q:(100+q[0],100+q[1]),thr=(75,120),
  picks=[((1,0,1),(880,665)),((0,1,1),(690,205)),((1,-1,0),(905,1125)),((0,-1,1),(370,960)),((1,1,0),(1165,430)),((-1,0,1),(190,490)),((.162,0,1.518),(495,515))],
  faces=[(1,0,PHI),(PHI,-1,0),(0,-PHI,1),(0,PHI,1)])
PH['k3']=dict(file='kewbz-3.jpg',f0=4000,map=lambda q:(q[0],500+q[1]),thr=(75,120),
  picks=[((1,0,1),(520,370)),((0,1,1),(905,695)),((1,1,0),(420,885)),((1,-1,0),(250,215)),((-1,0,1),(1090,375)),((.162,0,1.518),(895,290))],
  faces=[(1,0,PHI),(0,PHI,1),(PHI,1,0)])

# solved photos whose colour scheme differs: the faces are named after the ones they stand in for in the frame above
PH['k7']=dict(file='kewbz-7.jpg',f0=2500,map=lambda q:((q[0]*1.048-900)*.92,q[1]*1.048*.951),thr=(75,120),
  picks=[((0,-1,-1),(1295,490)),((0,-1,1),(1290,110)),((-1,-1,0),(1050,310)),((1,-1,0),(1525,280)),((-1,0,-1),(1070,625)),((1,0,-1),(1550,595)),((0,-1.518,-.162),(1295,265))],
  faces=[(0,-PHI,-1),(0,-PHI,1),(1,0,-PHI),(-1,0,-PHI),(PHI,-1,0),(-PHI,-1,0)])
PH['k6']=dict(file='kewbz-6.jpg',f0=2500,map=lambda q:(q[0]*1.1644,q[1]*1.1644),thr=(75,120),
  picks=[((1,0,1),(468,385)),((1,1,0),(370,180)),((1,-1,0),(690,410)),((0,-1,1),(548,640)),((-1,0,1),(280,660)),((0,1,1),(180,430)),((.162,0,1.518),(345,585))],
  faces=[(1,0,PHI),(PHI,1,0),(PHI,-1,0),(0,PHI,1),(0,-PHI,1)])
PH['m1']=dict(file='museum-1.jpg',f0=900,map=lambda q:(q[0]/2,q[1]/2),thr=(90,150),
  picks=[((1,0,1),(432,410)),((-1,0,1),(345,45)),((0,-1,1),(175,235)),((1,-1,0),(175,545)),((1,1,0),(600,490)),((.162,0,1.518),(420,180))],
  faces=[(1,0,PHI),(0,-PHI,1),(PHI,-1,0)])
if __name__=='__main__':
    k=sys.argv[1]; d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2])
    p,res=fit_picks([(a,d['map'](b)) for a,b in d['picks']],pp,d['f0'])
    print(p,np.exp(p[6])); print(res)
    np.save(OUT+k+'-cam0.npy',p)
    row=[rect(img,p,face(n),pp) for n in d['faces']]
    for r in row: r[~INS]=r[~INS]//2+60
    cv2.imwrite(OUT+k+'-rect0.png',np.hstack(row))
