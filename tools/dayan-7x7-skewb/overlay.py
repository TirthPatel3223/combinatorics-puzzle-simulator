import json, sys, cv2, numpy as np
from camera import *
from photos import *
name = sys.argv[1] if len(sys.argv) > 1 else 'museum-black'
cam=[c for c in json.loads((OUT/'cameras.json').read_text()) if c['name']==name][0]
img=load(name); mask=sticker_mask(name,img)
R=np.array(cam['R']).reshape(3,3); t=np.array(cam['t']); f=cam['f'][0]; c=np.array(cam['c'])
m,_=rasterise(load_stickers(),R,t,f,c,mask.shape)
vis=img.copy()
cnts=cv2.findContours(m.astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)[0]
cv2.drawContours(vis,cnts,-1,(255,0,255),2)
diff=np.zeros(img.shape,np.uint8); diff[mask&~m]=(0,0,255); diff[m&~mask]=(255,0,0); diff[mask&m]=(200,200,200)
print('Dice',dice(m,mask),'f',f,'t',t)
cv2.imwrite(str(OUT/f'fit-{name}.png'),np.hstack([cv2.resize(vis,None,fx=0.6,fy=0.6),cv2.resize(diff,None,fx=0.6,fy=0.6)]))
