"""Median colour of every face in every fitted photo."""
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__))
from camera import *
import colorsys
cams=json.load(open(OUT+'cams.json')); tab={}
for k,c in cams.items():
    im=load(c['path']); p=np.array(c['p']); tab[k]={}
    for f in range(32):
        fr=facing(p,np.array([f]),AX[f][None]*2.3)[0]
        if fr<0.25: continue
        px=[]
        for g,q in CELLS:
            if g!=f: continue
            m=q.mean(0); uv=project(m+(q-m)*0.45,p); mask=np.zeros(im.shape[:2],np.uint8); cv2.fillPoly(mask,[np.round(uv).astype(int)],1); v=im[mask>0]
            if len(v): px.append(np.median(v,axis=0))
        rgb=np.median(px,axis=0)[::-1]; tab[k][f]=(fr,rgb)
if __name__=='__main__':
    for k in tab: print(k); [print('  ',f,'P' if f<12 else 'H',round(a,2),'#%02x%02x%02x'%tuple(int(x) for x in c)) for f,(a,c) in sorted(tab[k].items(),key=lambda t:-t[1][0])]
