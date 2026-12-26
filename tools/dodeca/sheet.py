"""python tools/dodeca/sheet.py out.png w a.png b.png ...: pictures side by side, w per row, cropped to the stage."""
import sys
from PIL import Image
out, w, *files = sys.argv[1:]
w = int(w)
ims = [Image.open(f).convert('RGB') for f in files]
W = max(i.width for i in ims); H = max(i.height for i in ims)
s = Image.new('RGB', (W * w, H * -(-len(ims) // w)), 'white')
for k, i in enumerate(ims): s.paste(i, (W * (k % w), H * (k // w)))
s.thumbnail((2000, 2000)); s.save(out)
