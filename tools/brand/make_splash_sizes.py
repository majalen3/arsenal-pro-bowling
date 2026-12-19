"""v134: derive the other iPhone/iPad launch images from the locked icons/splash-1170x2532.png.
Aspect-preserving cover scale + center crop; the source art is never altered or redrawn.
Run: python3 tools/brand/make_splash_sizes.py"""
from PIL import Image
SRC = 'icons/splash-1170x2532.png'
SIZES = [(1290, 2796), (1179, 2556), (1284, 2778), (1242, 2688), (1125, 2436), (750, 1334), (1242, 2208), (2048, 2732), (1668, 2388), (1620, 2160)]
src = Image.open(SRC).convert('RGB')
for w, h in SIZES:
    s = max(w / src.width, h / src.height)
    sw, sh = round(src.width * s), round(src.height * s)
    im = src.resize((max(sw, w), max(sh, h)), Image.LANCZOS)
    left, top = (im.width - w) // 2, (im.height - h) // 2
    out = im.crop((left, top, left + w, top + h))
    out.save(f'icons/splash-{w}x{h}.png', optimize=True)
    print(f'icons/splash-{w}x{h}.png', out.size)
