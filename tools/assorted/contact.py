import sys,glob,re
from PIL import Image,ImageDraw
# usage: contact.py out.png cols size files...
out,cols,s=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sys.argv[4:]
W=Image.new('RGB',(cols*s,-(-len(fs)//cols)*(s+14)),'white'); d=ImageDraw.Draw(W)
for i,f in enumerate(fs):
    try: im=Image.open(f).convert('RGBA')
    except Exception as e: print(f,e); continue
    bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); im=bg.convert('RGB'); im.thumbnail((s,s))
    x,y=i%cols*s,i//cols*(s+14); W.paste(im,(x,y+14)); d.text((x+2,y+1),re.sub(r'.*[\\/]','',f)[:s//6],fill='black')
W.save(out)
