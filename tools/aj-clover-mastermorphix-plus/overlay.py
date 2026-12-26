import sys,numpy as np,cv2
from model import *; from fit_dense import *
def overlay(p,s,mg,name,out,scale=1):
    im,m=photo(name); uv=grid(m.shape,1); X,f,ok=hit(p,uv,s[3],s[5]); c,e=sdist(X,f,s)
    R=(ok&(c>mg[0])&(e>mg[1])).astype(np.uint8); a=im.copy()
    a[(np.where(ok,c,9)<.006)]=(255,255,0); a[(np.where(ok,e,9)<.006)]=(255,0,255)
    b=np.zeros_like(im); b[...,2]=m*255; b[...,1]=R*255
    o=np.hstack([a,b]); cv2.imwrite(out,o)
if __name__=='__main__':
    x=np.load(sys.argv[1]); overlay(x[:7],x[7:13],x[13:15],'6571',sys.argv[2])
