"""The camera of each photo from the outline alone, for the lattice layout; free are the camera and the step L."""
import cv2, json, sys, glob, numpy as np
from scipy.optimize import least_squares
from outline import MASK, mask_of, boundary, apply
from layouts import LAYOUT
P={ # pixel seeds of the middles in the layout's order (as many as given)
 'mini-geranium':[(310,300),(635,300)], 'pocket-geranium':[(270,310),(520,315),(860,315)],
 'geranium-puzzle':[(510,310),(730,330),(730,520),(530,560),(330,390)],
 'geranium-plus':[(495,230),(560,300),(495,370),(410,355),(417,265)],
 'geranium-v':[(488,207),(568,303),(490,410),(358,378),(355,250)],
 'geranium-w':[(395,140),(530,145),(635,205),(690,315),(665,430),(560,510),(412,515),(290,440),(245,310),(290,205),(468,310)],
 'olympic-geranium':[(190,190),(453,195),(710,200),(318,280),(590,290)],
 'butterfly-geranium':[(225,180),(330,270),(357,380),(508,383),(550,265),(658,200)],
 'super-geranium':[(380,185),(633,243),(635,475),(372,555),(183,345)],
 'super-geranium-plus':[(382,195),(650,260),(652,502),(365,582),(182,370)]}
R={'mini-geranium':170,'pocket-geranium':190,'geranium-puzzle':200,'geranium-plus':105,'geranium-v':95,'geranium-w':98,'olympic-geranium':115,'butterfly-geranium':98,'super-geranium':112,'super-geranium-plus':118}
def run(n,shot=0):
    src,out=sys.argv[1:3]; name=f'{n}-{shot}'; img=cv2.imread(glob.glob(f'{src}/{name}.*')[0]); s=np.array(P[n],float); lay=LAYOUT[n]
    wide=np.vstack([s,s*.5+s.mean(0)*.5]) if len(s)>=5 else s
    pts=boundary(mask_of(img,*MASK.get(name,(95,95))),wide,R[n],15 if name in MASK else 5)
    m0=np.array(lay(1.39))[:len(s)]; f=m0*[1,-1]
    # start: the best similarity
    A=[];b=[]
    for (x,y),(u,v) in zip(s,f): A+=[[x,-y,1,0],[y,x,0,1]]; b+=[u,v]
    a,c,tx,ty=np.linalg.lstsq(np.array(A),np.array(b),rcond=None)[0]
    H0=np.array([[a,-c,tx],[c,a,ty],[0,0,1]])
    sc=np.array([[.1,.1,.1],[.1,.1,.1],[.05,.05]],dtype=object)
    def un(x):
        B=np.array([[1+x[0]*.1,x[1]*.1,x[2]*.1],[x[3]*.1,1+x[4]*.1,x[5]*.1],[x[6]*.05,x[7]*.05,1]])
        return B@H0, np.array(lay(1.39+x[8]*.05))*[1,-1]
    def dist(x):
        H,m=un(x); return np.linalg.norm(apply(H,pts)[:,None]-m[None],axis=2).min(1)-1
    x=np.zeros(9)
    for g in (.1,.03,.01): x=least_squares(dist,x,loss='cauchy',f_scale=g,max_nfev=80).x
    H,m=un(x); d=dist(x); ok=np.abs(d)<.02; L=1.39+x[8]*.05
    print(f'{name:24s} on the circles {ok.mean():.3f}  rms {np.sqrt((d[ok]**2).mean()):.4f}  L {L:.4f}')
    json.dump(dict(H=(np.diag([1,-1,1])@H).tolist(),L=L),open(f'{out}/{name}.json','w'))   # y up
    v=img.copy();Hi=np.linalg.inv(H);t=np.linspace(0,2*np.pi,200)
    for q in m: cv2.polylines(v,[apply(Hi,q+np.c_[np.cos(t),np.sin(t)]).round().astype(int)],True,(255,0,255),1,cv2.LINE_AA)
    cv2.imwrite(f'{out}/{name}-fit.png',v)
if __name__=='__main__':
    for n in (sys.argv[3:] or list(P)): run(n)
