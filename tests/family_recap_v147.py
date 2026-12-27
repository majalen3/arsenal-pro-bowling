#!/usr/bin/env python3
"""v147: Family & Friends night on one phone + shareable PNG night recap card.
Fresh zero-ball profile, 390x844 mobile Chromium. Usage: python tests/family_recap_v147.py [base_url] [shots_dir]"""
import asyncio, base64, struct, sys, os
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8350/'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
fails = []

def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg)
    if not ok: fails.append(msg)

def watch(p, errs):
    p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))

async def strike_until_done(p, limit=40):
    n = 0
    while await p.locator('#qlStrike').count() and n < limit:
        await p.click('#qlStrike'); await p.wait_for_timeout(650); n += 1
    return n

async def family(b, theme):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True, device_scale_factor=2)
    p = await ctx.new_page(); errs = []; watch(p, errs)
    await p.goto(BASE + '#/home'); await p.wait_for_selector('#homeFamilyLink')
    check(await p.locator('.home-tile').count() == 8, 'Home keeps 8 tiles')
    await p.click('#homeFamilyLink'); await p.wait_for_selector('#ffSetup')
    check(p.url.endswith('#/family'), 'Home link opens #/family in 1 tap')
    await p.click('#ffSetup .seg-opt[data-v="3"]'); await p.wait_for_timeout(500)
    check(await p.locator('#ffNames input').count() == 3, 'picking 3 bowlers shows 3 name fields')
    await p.reload(); await p.wait_for_selector('#ffSetup')
    check(await p.locator('#ffNames input').count() == 3, 'bowler count survives a reload (setup redraw)')
    await p.click('#ffSetup .seg-opt[data-v="2"]'); await p.wait_for_timeout(500)
    await p.fill('#ffName1', 'Ann'); await p.fill('#ffName2', 'Ben')
    await p.click('#ffStart'); await p.wait_for_selector('#ffUp')
    if theme == 'light':
        await p.evaluate("() => { const b = document.querySelector('#tnWraith'); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); }")
    else:
        await p.evaluate("() => { const b = document.querySelector('#tnWraith'); if (b && b.getAttribute('aria-pressed') === 'false') b.click(); }")
    await p.wait_for_timeout(400)
    order = []
    for i in range(4):
        order.append(await p.locator('#ffUpName').inner_text())
        await p.click('#qlStrike'); await p.wait_for_timeout(650)
    check(order == ['Ann', 'Ben', 'Ann', 'Ben'], f'frame-by-frame turns in lineup order: {order}')
    txt = (await p.locator('#tonight').inner_text()).lower()
    bad = [w for w in ['handicap', 'hdcp', 'league', 'usbc', 'sanction', 'baker', 'vacancy', 'absentee', 'scratch'] if w in txt]
    check(not bad, f'no league/handicap jargon on the family screen {bad}')
    check(await p.locator('#qlBoard').count() == 0, 'no league team board')
    if SHOTS:
        await p.evaluate('() => window.scrollTo(0, 0)'); await p.wait_for_timeout(200)
        await p.screenshot(path=os.path.join(SHOTS, f'family-{theme}.png'))
    await strike_until_done(p)
    check(await p.locator('#ffEnd').count() == 1, 'game finished: end night offered')
    st = await p.locator('#ffStandings').inner_text()
    check('Ann' in st and 'Ben' in st and '300' in st, 'standings list both bowlers with scores')
    await p.click('#ffEnd'); await p.wait_for_selector('#ffShare')
    check('Final standings' in await p.locator('#tonight').inner_text(), 'final standings after End night')
    async with p.expect_download(timeout=10000) as dl:
        await p.click('#ffShare')
    d = await dl.value
    path = await d.path()
    data = open(path, 'rb').read()
    check(data[:8] == b'\x89PNG\r\n\x1a\n' and len(data) > 5000, f'family recap is a non-empty PNG ({len(data)} bytes)')
    w, h = struct.unpack('>II', data[16:24])
    check((w, h) == (1080, 1350), f'recap card size {w}x{h}')
    proj = await p.evaluate("async () => { const hub = await import('/js/hub.js'); const P = hub.proj(); return { shots: P.shots.length, team: (P.teamShots || []).length }; }")
    check(proj['shots'] == 0 and proj['team'] > 0, f'family throws never enter the owner\'s own shots: {proj}')
    check(not errs, f'zero console/page errors (family {theme}): {errs}')
    await ctx.close()

async def solo_share(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    p = await ctx.new_page(); errs = []; watch(p, errs)
    await p.add_init_script("try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch (e) {}")
    await p.goto(BASE + '#/bowl'); await p.wait_for_selector('#qlPad', timeout=15000)
    check(await p.locator('#tnFamilyLink').count() == 1, 'zero-ball #/bowl offers Family & Friends before the first ball')
    await strike_until_done(p)
    await p.click('#qlEnd'); await p.wait_for_selector('#tnNightDone', timeout=10000)
    check(await p.locator('#tnShareNight').count() == 1, 'Share this night offered even without navigator.share')
    async with p.expect_download(timeout=10000) as dl:
        await p.click('#tnShareNight')
    d = await dl.value
    data = open(await d.path(), 'rb').read()
    check(data[:8] == b'\x89PNG\r\n\x1a\n' and len(data) > 5000, f'solo night recap PNG downloaded ({len(data)} bytes)')
    # drawNightRecap directly: data URL is a valid PNG and pinwraith.com is drawn in the footer
    res = await p.evaluate("""async () => {
      const K = await import('/js/screens/cards.js');
      const drawn = [];
      const orig = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { drawn.push(String(t)); return orig.call(this, t, ...a); };
      const cv = K.drawNightRecap({ kind: 'solo', date: '2026-12-26', center: 'Bowlero', scores: [180, 201, 165], highlights: ['12 strikes'] });
      CanvasRenderingContext2D.prototype.fillText = orig;
      const url = cv.toDataURL('image/png');
      return { url: url.slice(0, 22), len: url.length, site: drawn.includes('pinwraith.com'), drawn };
    }""")
    check(res['url'] == 'data:image/png;base64,' and res['len'] > 5000, 'drawNightRecap returns a PNG data URL')
    check(res['site'], 'pinwraith.com rendered on the card')
    check(not errs, f'zero console/page errors (solo share): {errs}')
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        await family(b, 'light')
        await family(b, 'dark')
        await solo_share(b)
        await b.close()
    print(f'{len(fails)} failures')
    sys.exit(1 if fails else 0)

asyncio.run(main())
