import json, math, numpy as np, cv2
A='C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/hexastar-prism'
S=300;C=350
polys=json.load(open(A+'/work/model_top.json'))
mask=np.zeros((700,700),np.uint8)
for p in polys:
    pts=np.array([[C+S*x,C-S*y] for x,y in p['poly']],np.float32)
    cv2.fillPoly(mask,[np.round(pts*16).astype(np.int32)],1,shift=4)
img=cv2.imread(A+'/work/top_cubein3.png')
hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV)
photo=((hsv[...,2]>=100)&(hsv[...,1]<60)).astype(np.uint8)   # white stickers
yy,xx=np.mgrid[0:700,0:700]; X=(xx-C)/S; Y=-(yy-C)/S
inside=np.ones_like(X,bool)
for k in range(6):
    a=math.radians(30+60*k); inside&=(X*math.cos(a)+Y*math.sin(a))<=0.866-0.03
photo=photo*inside; m=mask*inside
best=(0,)
for s in np.linspace(.94,1.06,13):
    for dx in range(-14,15,4):
        for dy in range(-14,15,4):
            M=np.float32([[s,0,dx+(1-s)*350],[0,s,dy+(1-s)*350]])
            mm=cv2.warpAffine(mask,M,(700,700),flags=cv2.INTER_NEAREST)*inside
            d=2*(mm&photo).sum()/(mm.sum()+photo.sum())
            if d>best[0]: best=(d,s,dx,dy)
print('top Dice raw %.3f best %.3f'%(2*(m&photo).sum()/(m.sum()+photo.sum()),best[0]))
d,s,dx,dy=best
M=np.float32([[s,0,dx+(1-s)*350],[0,s,dy+(1-s)*350]])
mm=cv2.warpAffine(mask,M,(700,700),flags=cv2.INTER_NEAREST)
cnts,_=cv2.findContours(mm,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
out=img.copy(); cv2.drawContours(out,cnts,-1,(0,0,255),2)
cv2.imwrite(A+'/work/layover_top.png',np.hstack([img,out]))
