"""Contact sheet of photos: python sheet2.py out.png columns size path[@x0,y0,x1,y1] ... (paths under dev-assets/siamese23, box as shares)"""
import sys
from PIL import Image, ImageDraw
out, cols, s, *fs = sys.argv[1:]; cols = int(cols); s = int(s); D = 'dev-assets/siamese23/'
im = Image.new('RGB', (cols * s, -(-len(fs) // cols) * s), 'white'); d = ImageDraw.Draw(im)
for i, f in enumerate(fs):
    f, _, b = f.partition('@'); a = Image.open(D + f).convert('RGB')
    if b: x0, y0, x1, y1 = map(float, b.split(',')); a = a.crop((int(x0 * a.width), int(y0 * a.height), int(x1 * a.width), int(y1 * a.height)))
    k = s / max(a.size); a = a.resize((round(a.width * k), round(a.height * k))); im.paste(a, (i % cols * s, i // cols * s)); d.text((i % cols * s + 4, i // cols * s + 4), f'{i} {f[-40:]}', fill='red')
im.save(out)
