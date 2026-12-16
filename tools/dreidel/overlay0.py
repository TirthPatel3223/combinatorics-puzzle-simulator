import cv2, numpy as np, sys
s=float(sys.argv[1]) if len(sys.argv)>1 else 1/3
name=sys.argv[2] if len(sys.argv)>2 else 'top'
im=cv2.imread(f'dev-assets/limcube-dreidel/crops/pm_{name}.png'); N=im.shape[0]
def P(x,y): return (int((x+1)/2*N), int((y+1)/2*N))
# face z=1, face coords x,y in [-1,1]
for a in (-s,s):
    cv2.line(im,P(a,-1),P(a,1),(0,255,0),2); cv2.line(im,P(-1,a),P(1,a),(0,255,0),2)
# chamfer lines: R-images of slice planes restricted to each corner. planes n.p=3s*... n=(2,2,-1)/3 etc at z=1
for sx in (-1,1):
  for sy in (-1,1):
    # corner (sx,sy,1) -> axis a=(sx,sy,1)/sqrt3. orbit normals in corner frame: flip coords so corner at (+,+,+)
    # chamfer planes (in flipped frame): 2x+2y-z=3s, 2x-y+2z=3s, -x+2y+2z=3s ; z=1 face: 
    # (x,y) flipped: X=sx*x, Y=sy*y
    for (a,b,c) in ((2,2,-1),(2,-1,2),(-1,2,2)):
        # a X + b Y + c Z = 3s with Z=1
        d=3*s-c
        # line in X,Y: aX+bY=d
        pts=[]
        for X in (-1,1):
            if b!=0:
                Y=(d-a*X)/b
                if -1<=Y<=1: pts.append((X,Y))
        for Y in (-1,1):
            if a!=0:
                X=(d-b*Y)/a
                if -1<=X<=1: pts.append((X,Y))
        pts=list(dict.fromkeys(pts))
        if len(pts)>=2:
            p0,p1=pts[0],pts[1]
            cv2.line(im,P(sx*p0[0],sy*p0[1]),P(sx*p1[0],sy*p1[1]),(255,0,255),2)
cv2.imwrite(f'dev-assets/limcube-dreidel/crops/ov0_{name}.png',im)
