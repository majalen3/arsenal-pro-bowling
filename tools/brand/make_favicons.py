"""v134: favicon fallbacks rendered from the locked icons/echo-stitch.svg (read-only).
Writes icons/favicon-16.png, icons/favicon-32.png and favicon.ico (16, 32, 48 frames) at the repo root.
Each size is rendered by headless Chrome at 4x and downsampled with LANCZOS for clean edges.
Run: python3 tools/brand/make_favicons.py"""
import asyncio, io
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

SVG = Path('icons/echo-stitch.svg').resolve()

async def render(size):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chrome')
        p = await b.new_page(viewport={'width': size, 'height': size}, device_scale_factor=4)
        svg = SVG.read_text()
        await p.set_content(f'<style>html,body{{margin:0;background:transparent}}svg{{display:block;width:{size}px;height:{size}px}}</style>' + svg)
        await p.wait_for_timeout(300)
        png = await p.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size})
        await b.close()
    return Image.open(io.BytesIO(png)).convert('RGBA').resize((size, size), Image.LANCZOS)

async def main():
    frames = {s: await render(s) for s in (16, 32, 48)}
    frames[16].save('icons/favicon-16.png', optimize=True)
    frames[32].save('icons/favicon-32.png', optimize=True)
    frames[48].save('favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)], append_images=[frames[16], frames[32]])
    for s, im in frames.items(): print(s, im.size)

asyncio.run(main())
