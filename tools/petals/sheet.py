import sys; from PIL import Image
out,W,H,cols=sys.argv[1],*map(int,sys.argv[2:5]); fs=sys.argv[5:]
s=Image.new('RGB',(W*cols,H*((len(fs)+cols-1)//cols)),'white')
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); k=min(W/im.width,H/im.height); im=im.resize((int(im.width*k),int(im.height*k)),3); s.paste(im,(W*(i%cols),H*(i//cols)))
s.save(out)
