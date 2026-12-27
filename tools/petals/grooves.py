import cv2, json, sys, glob, numpy as np
from layouts import LAYOUT, e, PHI
from outline import apply
D=sys.argv[1]
def load(n):
    j=json.load(open(f'{D}/fit/{n}-0.json')); return cv2.imread(glob.glob(f'{D}/photos/{n}-0.*')[0]), np.array(j['H']), j['L']
def top(img,H,box,S=150):
    x0,y0,x1,y1=box; A=np.array([[S,0,-S*x0],[0,-S,S*y1],[0,0,1.]])
    return cv2.warpPerspective(img,A@H,(int(S*(x1-x0)),int(S*(y1-y0))),flags=cv2.INTER_CUBIC), A
if __name__=='__main__':
    n=sys.argv[2]; i=int(sys.argv[3]); img,H,L=load(n); c=np.array(LAYOUT[n](L))
    v,A=top(img,H,(c[i][0]-1.1,c[i][1]-1.1,c[i][0]+1.1,c[i][1]+1.1),400)
    g=cv2.cvtColor(v,cv2.COLOR_BGR2HSV)[...,2].astype(float); g=cv2.GaussianBlur(g,(0,0),3)
    t=np.linspace(0,2*np.pi,1440,endpoint=False)
    for nm,r in (('L/f',L/PHI),('L',L),('L*f2/2',0)):
        if not r: continue
        for k in range(20):
            q=c[i]+r*np.array([np.cos(k*np.pi/10),np.sin(k*np.pi/10)]); p=q+np.c_[np.cos(t),np.sin(t)]
            p=p[np.linalg.norm(p-c[i],axis=1)<.94]; xy=apply(A,p).astype(int)
            dark=(g[xy[:,1],xy[:,0]]<90).mean()
            print(nm,k*18,round(dark,2),'#'*int(20*dark))
            if k%2==0: cv2.polylines(v,[apply(A,q+np.c_[np.cos(t),np.sin(t)]).round().astype(int)],True,(255,255,255) if dark>.85 else (255,0,255),2 if dark>.85 else 1,cv2.LINE_AA)
    cv2.imwrite(f'{D}/fit/g-{n}-{i}.png',v)
