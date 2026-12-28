"""Rectified photos with room round the discs, to read the outline of the frames: python frames.py <photos> <px per radius> names..."""
import cv2,json,sys; from grooves import *
def wide(n,S,pad=1.0):
    img,H,_=load(n); H=np.array(json.load(open(f'{D}/fit/{n}-{"0" if n in("mini-geranium","eliac-puzzle","hex-shaper-puzzle") else "g"}.json'))['H']); c=np.array(LAYOUT[n](1.3925)) if n in LAYOUT else np.array([[0,0],[2**-.5,0]])
    b=(c[:,0].min()-1-pad,c[:,1].min()-1-pad,c[:,0].max()+1+pad,c[:,1].max()+1+pad); v,A=top(img,H,b,S)
    for x in range(int(np.floor(b[0])),int(np.ceil(b[2]))+1): p=apply(A,np.array([[x,0.]]))[0].astype(int); cv2.line(v,(p[0],0),(p[0],v.shape[0]),(0,120,255) if x else (0,0,255),1)
    for y in range(int(np.floor(b[1])),int(np.ceil(b[3]))+1): p=apply(A,np.array([[0,y*1.]]))[0].astype(int); cv2.line(v,(0,p[1]),(v.shape[1],p[1]),(0,120,255) if y else (0,0,255),1)
    return v
if __name__=='__main__':
    for n in sys.argv[3:]: v=wide(n,float(sys.argv[2])); cv2.imwrite(f'{D}/fit/wide-{n}.png',v); print(n,v.shape)
