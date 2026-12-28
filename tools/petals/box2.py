import cv2,sys,json,itertools
from grooves import *; from model import *
j=json.load(open(f'{D}/fit/pocket-geranium-1.json')); H=np.array(j['H']); img=cv2.imread(f'{D}/photos/pocket-geranium-1.jpg'); L=1.3965; S=L/PHI
v,A=top(img,H,(-1.1,-1.1,3.4,1.1),300)
g=v.max(2).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1); dark=cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((9,9)))-g
dark=np.clip(dark,0,40)
def score(ds):
    P=np.vstack([np.array(q)+U[m] for q,m in cuts(ds,L,False).items()]); p=apply(A,P); d=cv2.dilate(dark,np.ones((5,5)))
    return d[p[:,1].astype(int),p[:,0].astype(int)].mean()
mid=[np.zeros(2),pol(L,0),pol(L+S,0)]
R=[]
for t in itertools.product(range(0,360,18),repeat=3):
    if t[1] not in(54,306): continue
    R.append((score(list(zip(mid,t))),t)) if False else None
best={}
for i in range(3): best[i]=sorted([(round(float(score([(mid[i],a)])),2),a) for a in range(0,360,18)],reverse=True)[:4]
print(best)
ds=[(mid[i],best[i][0][1]) for i in range(3)]; print('all',score(ds))
for q,m in cuts(ds,L,False).items():
    p=(apply(A,np.array(q)+U)*16).astype(int)
    for i in np.nonzero(m)[0]: cv2.line(v,p[i].tolist(),p[(i+1)%Q].tolist(),(255,255,255),1,cv2.LINE_AA,4)
cv2.imwrite(f'{D}/fit/q.png',v)
