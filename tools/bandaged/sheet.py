"""Contact sheet: python sheet.py out.jpg columns size shot.png ..."""
import sys, os
from PIL import Image, ImageDraw
out, cols, size, *files = sys.argv[1:]
cols, size = int(cols), int(size)
rows = -(-len(files) // cols)
s = Image.new('RGB', (cols * size, rows * (size + 16)), 'white')
d = ImageDraw.Draw(s)
for i, f in enumerate(files):
    if not os.path.exists(f): continue
    im = Image.open(f).convert('RGB'); m = min(im.size)
    x, y = i % cols * size, i // cols * (size + 16)
    s.paste(im.crop(((im.width - m) // 2, (im.height - m) // 2, (im.width + m) // 2, (im.height + m) // 2)).resize((size, size)), (x, y + 16))
    d.text((x + 4, y + 2), os.path.basename(f), fill='black')
s.save(out, quality=88)
