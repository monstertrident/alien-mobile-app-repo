#!/usr/bin/env python3
"""Paint the XENOBROOD game icon (tools/icon_paint.py) and export every size for phones, the web app and PCs.

  python3 tools/icon.py

Writes xenobrood-icon.png (1024, square, used by build.py for the web app icons) and icons/:
square PNGs for phones and the web app, rounded PNGs with transparent corners for desktops,
xenobrood.ico (Windows) and xenobrood.icns (macOS)."""
import os, subprocess, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'icons')
os.makedirs(OUT, exist_ok=True)
art = os.path.join(OUT, 'xenobrood-art-128.png')
subprocess.check_call([sys.executable, os.path.join(ROOT, 'tools', 'icon_paint.py'), art])
src = Image.open(art).convert('RGB')
N = src.width

def sized(n):
    # whole multiples of the art stay crisp pixels; other sizes are filtered from the 1024 master
    if n % N == 0:
        return src.resize((n, n), Image.NEAREST)
    if n > N:
        return src.resize((N * 8, N * 8), Image.NEAREST).resize((n, n), Image.LANCZOS)
    return src.resize((n, n), Image.LANCZOS)

def rounded(im):
    n = im.width
    m = Image.new('L', (n * 4, n * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, n * 4 - 1, n * 4 - 1], radius=int(n * 4 * .2237), fill=255)
    out = im.convert('RGBA'); out.putalpha(m.resize((n, n), Image.LANCZOS))
    return out

sq = [1024, 512, 256, 192, 180, 167, 152, 128, 120, 64, 48, 32, 16]
for n in sq:
    sized(n).save(os.path.join(OUT, 'xenobrood-icon-%d.png' % n))
for n in [1024, 512, 256]:
    rounded(sized(n)).save(os.path.join(OUT, 'xenobrood-icon-rounded-%d.png' % n))
big = rounded(sized(256))
big.save(os.path.join(OUT, 'xenobrood.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
rounded(sized(1024)).save(os.path.join(OUT, 'xenobrood.icns'))
sized(1024).save(os.path.join(ROOT, 'xenobrood-icon.png'))
os.remove(art)
print('icons written to', OUT)
