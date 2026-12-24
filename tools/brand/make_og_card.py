"""v133: social preview card icons/og-card.png (1200x630), Heritage light palette.
Run: python3 tools/brand/make_og_card.py   (not precached; social crawlers fetch it online)."""
from PIL import Image, ImageDraw, ImageFont
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BG, SURFACE, TEXT, TEXT2, ACCENT, LINE = '#F7F1E3', '#FFFDF6', '#201812', '#55483A', '#6B5A1E', '#E3D6BC'
FONT = '/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf'
def font(size, weight='Regular'):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_name(weight)
    except Exception: pass
    return f
W, H = 1200, 630
im = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(im)
d.rounded_rectangle((36, 36, W - 36, H - 36), radius=36, fill=SURFACE, outline=LINE, width=3)
icon = Image.open(os.path.join(ROOT, 'icons', 'icon-512.png')).convert('RGBA').resize((168, 168), Image.LANCZOS)
mask = Image.new('L', icon.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, 167, 167), radius=38, fill=255)
icon.putalpha(Image.composite(icon.getchannel('A'), Image.new('L', icon.size, 0), mask))
im.paste(icon, (84, 80), icon)
d.text((280, 92), 'PinWraith', font=font(84, 'Bold'), fill=TEXT)
d.text((282, 196), 'Predicted approaches. Known breakpoints.', font=font(40, 'Medium'), fill=ACCENT)
d.line((84, 290, W - 84, 290), fill=LINE, width=3)
items = [
    ('709 sourced oil patterns', 'The pattern library, with length, volume and ratio where published.'),
    ('Bag reasoning that explains why', 'A reason for each ball, and why the others stay home.'),
    ('An honest lane model', 'A model, not a measurement; estimated specs are marked.'),
]
y = 322
for title, sub in items:
    d.ellipse((88, y + 12, 106, y + 30), fill=ACCENT)
    d.text((128, y), title, font=font(36, 'SemiBold'), fill=TEXT)
    d.text((128, y + 46), sub, font=font(27), fill=TEXT2)
    y += 92
out = os.path.join(ROOT, 'icons', 'og-card.png')
im.save(out, optimize=True)
print(out, im.size)
