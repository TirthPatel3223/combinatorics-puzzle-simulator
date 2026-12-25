import sys; sys.path.insert(0,'tools/cloveroct')
from scan import *
G=[m for m in S]
def cone_pts(a,k=1440): return np.nan_to_num(cone_curve(a,np.cos(W),k,OFF),nan=-9.)
def face_extra(b,regions,k=1440):
    """curve of the cone about b inside every disc in regions (and all symmetric images on the front face)"""
    out=[]
    seen=set()
    for g in G:
        bb=g@b; rr=[g@r for r in regions]; key=tuple(np.round(np.r_[bb,*sorted(map(tuple,rr))],6))
        if key in seen: continue
        seen.add(key); X=cone_pts(bb,k); ok=(X.min(1)>-.003)
        for r in rr: ok&=inside(X,r)>-1e-9
        out.append(np.where(ok[:,None],X,-9.))
    return out
def picture(name,sets,out,n=1500,cols=((0,255,255),(255,255,0),(255,0,255),(255,255,255),(0,160,255))):
    im=cv2.imread(P+name+'.jpg'); o,_=rectify(cams[name],im,(1,1,1),n)
    for i,st in enumerate(sets):
        for X in st:
            uv=np.round(pix(X,n)*4).astype(int)
            for j in range(len(X)):
                l=(j+1)%len(X)
                if X[j,0]>-1 and X[l,0]>-1: cv2.line(o,tuple(int(v) for v in uv[j]),tuple(int(v) for v in uv[l]),cols[i],2,cv2.LINE_AA,2)
    cv2.imwrite(out,o[60:1440])
if __name__=='__main__':
    X1=nb(np.arccos(np.cos(T)**2),0)
    main=face_extra(A1,[]); ex=face_extra(X1,[A1])
    picture('zii_01',[main,ex],'fit-out/cloveroct/ex.png')
