"""Whole outline of the fruits without their stems, photo against model, from the sheets fruitlay.py wrote. Shadows and the background spoil K1 and K9."""
import numpy as np; from PIL import Image; from scipy import ndimage as nd
def body(a,photo):
    a=a.astype(float); r,g,b=a[...,0],a[...,1],a[...,2]; mx,mn=a.max(2),a.min(2)
    m=((mx-mn)/np.maximum(mx,1)>.13)&(g<np.maximum(r,b)*1.0)|((mx<110))
    m=nd.binary_opening(nd.binary_closing(m,iterations=2),iterations=5); l,n=nd.label(m); m=nd.binary_fill_holes(l==1+np.argmax(np.bincount(l.ravel())[1:])); return m
for k in ('P1','P3','G1','G4','K1','K10','K8','K9'):
    a=np.array(Image.open(f'fit-out/newbodies/fruit-{k}.png')); p,m=body(a[:,:520],1),body(a[:,520:1040],0)
    d=lambda x,y:2*(x&y).sum()/(x.sum()+y.sum()); c=lambda x:[v.mean() for v in np.nonzero(x)][::-1]
    cp,cm=c(p),c(m); sh=np.roll(m,(round(cp[1]-cm[1]),round(cp[0]-cm[0])),(0,1)); R=np.sqrt(p.sum()/np.pi)
    print(k,'outline %.3f'%d(p,m),'size of model %.3f'%np.sqrt(m.sum()/p.sum()),'shift %.1f%% %.1f%% of radius'%tuple(100*(cm[i]-cp[i])/R for i in (0,1)),'moved onto it %.3f'%d(p,sh))
