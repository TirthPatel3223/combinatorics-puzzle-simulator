import sys; from over2 import *
def zoom(n,at,r,S,extra=(),photo=None,only=None):
    img=cv2.imread(glob.glob(f'{D}/photos/{photo or n+"-0"}.*')[0]); H=np.array(json.load(open(f'{D}/fit/{photo or n}-g.json'))['H'])
    box=(at[0]-r,at[1]-r,at[0]+r,at[1]+r); v,A=top(img,H,box,S); w=v.copy()
    for q,m in cuts(discs(n,1.3925),1.3925,n in PLUS).items():
        p=(apply(A,np.array(q)+U)*16).astype(int)
        for i in np.nonzero(m)[0]: cv2.line(w,p[i].tolist(),p[(i+1)%Q].tolist(),(255,255,255),1,cv2.LINE_AA,4)
    k=int(2*r*S)-2; return np.hstack([v[:k,:k],w[:k,:k]])
