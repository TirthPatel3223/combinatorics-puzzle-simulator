import cv2,sys,json; from grooves import *
def view(n,at,r,S=350):
    img,H,_=load(n); H=np.array(json.load(open(f'{D}/fit/{n}-g.json'))['H']); return top(img,H,(at[0]-r,at[1]-r,at[0]+r,at[1]+r),S)[0]
if __name__=='__main__':
    a=[cv2.resize(view(n,(0,0),.62),(480,480)) for n in ('geranium-puzzle','geranium-plus','super-geranium','super-geranium-plus')]; cv2.imwrite(f'{D}/fit/q2.png',np.hstack(a))
