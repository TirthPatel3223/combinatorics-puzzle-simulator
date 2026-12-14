import sys,numpy as np,cv2
import fit_orbits as fo
spec=eval(sys.argv[1])   # (h, [(phi,psi,d),...])
out=sys.argv[2]
h,orbs=spec
planes=[]
for phi,psi,d in orbs: planes+=fo.orbit(np.radians(phi),np.radians(psi),d)
tiles=[]
for k in ('purple','green','red'):
    r=cv2.imread(f'{fo.ASSETS}/work/rect_{k}.png')
    img=fo.render_face(planes,fo.FACE_ALPHA[k],h)
    r[img>0]=(0,0,255)
    tiles.append(cv2.resize(r,None,fx=.55,fy=.55))
cv2.imwrite(fo.ASSETS+'/work/'+out,np.hstack(tiles))
print(len(planes))
