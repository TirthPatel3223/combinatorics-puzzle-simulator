"""The Eliac: circles of radius 1, 1/sqrt 2 apart; the left one turns by 90, the right one by 180 degrees. Its cuts close by themselves."""
import numpy as np
from model import Q,U
A,B=np.zeros(2),np.array([2**-.5,0])
def cuts():
    P={}
    def put(c,m):
        for k in P:
            if abs(k[0]-c[0])+abs(k[1]-c[1])<1e-6:
                new=(m&~P[k]).any(); P[k]|=m; return new
        if m.any(): P[(float(c[0]),float(c[1]))]=m.copy(); return True
        return False
    put(A,np.ones(Q,bool)); put(B,np.ones(Q,bool)); go=True
    while go:
        go=False
        for o,n in ((A,4),(B,2)):
            for c,m in list(P.items()):
                c=np.array(c); i=m&(np.linalg.norm(c+U-o,axis=1)<1)
                if np.linalg.norm(c-o)<1e-9 or i.sum()<3: continue
                for k in range(1,n):
                    a=2*np.pi*k/n; co,si=round(np.cos(a)),round(np.sin(a)); d=c-o
                    go|=put(o+np.array([co*d[0]-si*d[1],si*d[0]+co*d[1]]),np.roll(i,Q*k//n))
    return P
if __name__=='__main__':
    import sys,cv2,json; from outline import apply
    D=sys.argv[1]; P=cuts(); print(len(P),[(round(c[0],3),round(c[1],3),int(m.sum())) for c,m in P.items()])
    H=np.array(json.load(open(f'{D}/fit/eliac-puzzle-0.json'))['H']); S=600; M=np.array([[S,0,S*1.05],[0,-S,S*1.05],[0,0,1.]])
    v=cv2.warpPerspective(cv2.imread(f'{D}/photos/eliac-puzzle-0.jpg'),M@H,(int(S*2.8),int(S*2.1)),flags=cv2.INTER_CUBIC)
    for q,m in P.items():
        p=(apply(M,np.array(q)+U)*16).astype(int)
        for i in np.nonzero(m)[0]: cv2.line(v,p[i].tolist(),p[(i+1)%Q].tolist(),(255,255,255),1,cv2.LINE_AA,4)
    cv2.imwrite(f'{D}/fit/q.png',v)
