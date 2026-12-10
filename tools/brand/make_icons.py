"""Render the app icons and the iOS launch image from tools/brand/mark.svg (paths only: no fonts, nothing fetched).
   Small-size cut: tools/brand/mark-small.svg (Echo Stitch) is used for the favicon and any PNG <=29px.
   python tools/brand/make_icons.py          (needs playwright + chromium)
This is the one command after an emblem swap. It writes icon.svg (the hero mark), icons/icon-192.png,
icon-512.png, icon-maskable-512.png (same art: the mint disc is already inside the 80% safe zone),
icons/apple-touch-icon.png (180), icons/splash-1170x2532.png (launch image for an iPhone 390x844 @3x;
linked, not precached), and keeps the favicon link in index.html pointing at icons/echo-stitch.svg.
The splash name and tagline come from APP_NAME and SLOGAN in js/ui.js (SLOGAN falls back to
"Free. Works offline." when blank)."""
import asyncio, os, shutil, base64, re, html
from urllib.parse import quote
from PIL import Image
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
def brand_copy():
    src = open(os.path.join(ROOT, 'js/ui.js'), encoding='utf-8').read()
    name = re.search(r"export const APP_NAME = ['\"]([^'\"]*)['\"]", src).group(1)
    slogan = re.search(r"export const SLOGAN = ['\"]([^'\"]*)['\"]", src).group(1)
    return name, slogan
def load_svg(name):
    return open(os.path.join(ROOT, 'tools/brand', name), encoding='utf-8').read()
SVG = load_svg('mark.svg')
SVG_SMALL = load_svg('mark-small.svg')
URI = 'data:image/svg+xml;base64,' + base64.b64encode(SVG.encode()).decode()
URI_SMALL = 'data:image/svg+xml;base64,' + base64.b64encode(SVG_SMALL.encode()).decode()
async def shot(b, html_doc, w, h, out):
    pg = await b.new_page(viewport={'width': w, 'height': h}); await pg.set_content(html_doc); await pg.wait_for_timeout(150)
    path = os.path.join(ROOT, out); await pg.screenshot(path=path); await pg.close()
    Image.open(path).convert('RGB').quantize(128, dither=Image.FLOYDSTEINBERG).save(path, optimize=True)
def write_favicon():
    # Favicon is shown at 16–32px: the Echo Stitch cut (committed as icons/echo-stitch.svg) so the echo stays visible.
    # v101: index.html links the file instead of inlining a 47 KB data URI (it made the HTML 51 KB and slowed first paint);
    # the page's own header mark requests the same URL, so it is one fetch, not two.
    path = os.path.join(ROOT, 'index.html')
    html_doc = open(path, encoding='utf-8').read()
    new = re.sub(r'<link rel="icon" href="[^"]+" type="image/svg\+xml">',
                 '<link rel="icon" href="icons/echo-stitch.svg" type="image/svg+xml">', html_doc, count=1)
    if 'rel="icon" href="icons/echo-stitch.svg"' not in new:
        raise SystemExit('index.html favicon link not found; leave the emblem in tools/brand/mark-small.svg and fix the icon link')
    open(path, 'w', encoding='utf-8').write(new)
async def main():
    name, slogan = brand_copy()
    tag = slogan or 'Free. Works offline.'
    shutil.copy(os.path.join(ROOT, 'tools/brand/mark.svg'), os.path.join(ROOT, 'icon.svg'))
    write_favicon()
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for size, out in ((192, 'icons/icon-192.png'), (512, 'icons/icon-512.png'), (512, 'icons/icon-maskable-512.png'), (180, 'icons/apple-touch-icon.png')):
            await shot(b, f'<body style="margin:0"><img src="{URI}" width={size} height={size} style="display:block"></body>', size, size, out)
        # launch image: the dark first-paint color of the default theme (#0B0F0D) with the mark in its rounded tile and the name under it
        await shot(b, f'''<body style="margin:0;width:390px;height:844px;background:#0B0F0D;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;zoom:3">
          <img src="{URI}" width=132 height=132 style="border-radius:30px;box-shadow:0 8px 28px rgba(0,0,0,.5)">
          <div style="font:800 26px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#F2F3F8;letter-spacing:-.01em">{html.escape(name)}</div>
          <div style="font:600 13px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#B7BCCE;letter-spacing:.04em">{html.escape(tag)}</div></body>''', 1170, 2532, 'icons/splash-1170x2532.png')
        await b.close()
asyncio.run(main())
