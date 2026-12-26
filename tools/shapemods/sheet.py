"""python sheet.py out.png COLS WIDTH shot...: screenshots side by side, the panel cut off with CROP=x0,y0,x1,y1"""
import os, sys
from PIL import Image
out, cols, w, *files = sys.argv[1:]
cols, w = int(cols), int(w)
crop = os.environ.get('CROP')
ims = [Image.open(f).convert('RGB') for f in files]
if crop: ims = [i.crop(tuple(map(int, crop.split(',')))) for i in ims]
h = round(w * ims[0].height / ims[0].width)
s = Image.new('RGB', (cols * w, -(-len(ims) // cols) * h), 'white')
for k, i in enumerate(ims): s.paste(i.resize((w, h), Image.LANCZOS), (k % cols * w, k // cols * h))
s.save(out)
