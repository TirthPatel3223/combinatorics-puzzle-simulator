import cv2,sys; from frames import *
def hard(v): 
    g=cv2.cvtColor(v,cv2.COLOR_BGR2LAB)[...,0]; g=cv2.createCLAHE(8,(6,6)).apply(g); return cv2.cvtColor(g,cv2.COLOR_GRAY2BGR)
def polar(n,r0,r1):
    img,H,_=load(n); H=np.array(json.load(open(f'{D}/fit/{n}-g.json'))['H']); S=150; v,A=top(img,H,(-r1,-r1,r1,r1),S); W,HH=1440,400
    th=np.radians(np.arange(W)/4)[None]; r=(r1-(r1-r0)*np.arange(HH)/HH)[:,None]; m=cv2.remap(v,((r1+r*np.cos(th))*S).astype(np.float32),((r1-r*np.sin(th))*S).astype(np.float32),cv2.INTER_CUBIC); m=hard(m)
    for a in range(0,360,18): cv2.line(m,(a*4,0),(a*4,HH),(0,120,255),1); cv2.putText(m,str(a),(a*4+2,12),0,.4,(0,0,255),1)
    for q in np.arange(np.ceil(r0*5)/5,r1,.2): y=int((r1-q)/(r1-r0)*HH); cv2.line(m,(0,y),(W,y),(0,200,0),1); cv2.putText(m,f'{q:.1f}',(2,y-2),0,.4,(0,160,0),1)
    return m
if __name__=='__main__':
    cv2.imwrite(f'{D}/fit/q.png',np.vstack([polar('geranium-puzzle',1.9,3.1),polar('geranium-plus',1.9,3.1),polar('geranium-v',2.3,3.8),polar('super-geranium',2.6,3.6)]))
    cv2.imwrite(f'{D}/fit/q2.png',hard(wide('butterfly-geranium',210)))
    cv2.imwrite(f'{D}/fit/q3.png',hard(wide('eliac-puzzle',260)))
