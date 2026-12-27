#!/usr/bin/env python3
"""v148: Activity redesign (#/activity), live Apple Health strip (#/bowl), Full Session Stats (#/session/<id>).
390x844 mobile Chromium. Usage: python tests/activity_redesign_v148.py [base_url] [shots_dir]"""
import asyncio, sys, os
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8351/'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
fails = []

def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg)
    if not ok: fails.append(msg)

def watch(p, errs, reqs):
    p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.on('request', lambda r: reqs.append(r.url))

def foreign(reqs):
    return [u for u in reqs if not u.startswith(BASE) and not u.startswith('data:') and not u.startswith('blob:')]

SEED = """async () => {
  const hub = await import('/js/hub.js');
  const { mkEvent } = await import('/js/data/events.js');
  const DAY = 86400000, base = new Date(2026, 11, 18, 18, 0).getTime();
  const day = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
  const evs = [mkEvent('ownedBall.created', 'b15', { name: 'Rattler Big Bite', weight: 15 }, { ts: base - 10000 })];
  const game = (sid, g, ts, kind, ballId) => {
    const shot = (f, roll, down, leave) => evs.push(mkEvent('shot.logged', sid + '-g' + g + '-f' + f + '-' + roll, { sessionId: sid, game: g, frame: f, roll, down, leave, foul: false, ballId }, { ts: ts + (f*3+roll)*60000 }));
    for (let f = 1; f <= 9; f++) { if (kind === 'X') shot(f, 1, 10, []); else { shot(f, 1, 9, [10]); shot(f, 2, 0, [10]); } }
    if (kind === 'X') { shot(10, 1, 10, []); shot(10, 2, 10, []); shot(10, 3, 10, []); } else { shot(10, 1, 9, [10]); shot(10, 2, 0, [10]); }
  };
  const nights = [[['X','O'], 'b15'], [['X','X','O'], 'b15'], [['O','O'], null], [['X','O','X'], 'b15']];
  nights.forEach(([games, ball], i) => {
    const sid = 'night-' + (i+1), ts = base + i*DAY;
    evs.push(mkEvent('session.created', sid, { date: day(ts), kind: 'tonight', startedTs: ts, endedTs: ts + 75*60000 }, { ts }));
    games.forEach((k, gi) => game(sid, gi+1, ts, k, ball));
  });
  evs.push(mkEvent('fitness.warmupCompleted', 'night-1', { steps: 5 }, { ts: base }));
  evs.push(mkEvent('fitness.warmupCompleted', 'night-4', { steps: 5 }, { ts: base + 3*DAY }));
  ['night-2','night-3','night-4'].forEach((sid, i) => evs.push(mkEvent('fitness.soreSpotLogged', sid, { spot: 'wrist', label: 'Wrist' }, { ts: base + (i+1)*DAY + 500 })));
  evs.push(mkEvent('fitness.soreSpotLogged', 'night-4', { spot: 'shoulder', label: 'Shoulder' }, { ts: base + 3*DAY + 900 }));
  const exTs = base + 5*DAY;
  evs.push(mkEvent('session.created', 'example-night', { date: day(exTs), kind: 'tonight' }, { ts: exTs, prov: { ref: 'example' } }));
  for (let f = 1; f <= 9; f++) evs.push(mkEvent('shot.logged', 'ex-f' + f, { sessionId: 'example-night', game: 1, frame: f, roll: 1, down: 10, leave: [], foul: false, ballId: 'b15' }, { ts: exTs + f*60000, prov: { ref: 'example' } }));
  for (let r = 1; r <= 3; r++) evs.push(mkEvent('shot.logged', 'ex-f10-' + r, { sessionId: 'example-night', game: 1, frame: 10, roll: r, down: 10, leave: [], foul: false, ballId: 'b15' }, { ts: exTs + (30+r)*60000, prov: { ref: 'example' } }));
  await hub.addMany(evs);
  return true;
}"""

THEME = """async (mode) => { const s = await import('/js/store.js'); s.setPrefs(mode === 'dark' ? { theme: 'dark', brand: 'wraith' } : { theme: 'light', brand: 'heritage' }); }"""

HK_MOCK = """
window.Capacitor = { Plugins: { PinWraithHealth: {
  requestPermissions: async () => ({ ok: true }),
  readSessionWindow: async () => ({ steps: 1840, heartRateAvg: 118, heartRatePeak: 141, calories: 96 }),
  writeWorkout: async () => ({ ok: true })
} } };
"""

async def shot(p, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        await p.evaluate('() => window.scrollTo(0, 0)'); await p.wait_for_timeout(250)
        await p.screenshot(path=os.path.join(SHOTS, name))

async def empty(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    p = await ctx.new_page(); errs = []; reqs = []; watch(p, errs, reqs)
    await p.goto(BASE + '#/activity'); await p.wait_for_selector('#actEmptyCard', timeout=15000)
    txt = await p.locator('#activityScreen').inner_text()
    check('Score a night and your activity shows up here' in txt, 'empty state: short card copy')
    check(await p.locator('#actScoreBtn').count() == 1 and await p.locator('#actWarmupBtn').count() == 1, 'empty state: Score a game + warm-up buttons')
    check(await p.locator('#actTracksCard').count() == 0 and 'What a session tracks' not in txt, 'empty state: no explainer wall')
    check(await p.locator('#actHero').count() == 0 and await p.locator('#actTrend').count() == 0, 'empty state: no hero/trend')
    check('\u2014' not in txt and 'bpm' not in txt and 'Apple Watch' not in txt, 'empty state: no dashes or fake Watch numbers')
    check(await p.locator('#actHealthSettings').count() == 0 and await p.locator('#actConnectBanner').count() == 0, 'web: no Health settings / connect banner (no iOS bridge)')
    await p.click('#actTracksHelp'); await p.wait_for_selector('#actTracksSheet')
    check('What a session tracks' in await p.locator('#actTracksSheet').inner_text(), '"What a session tracks" lives behind the ? bubble')
    await p.click('#actTracksSheet .sheet-close, #actTracksSheet [aria-label="Close"]') if await p.locator('#actTracksSheet [aria-label="Close"]').count() else await p.keyboard.press('Escape')
    await p.wait_for_timeout(500)
    if await p.locator('#actTracksSheet').count():
        await p.reload(); await p.wait_for_selector('#actEmptyCard')
    check(await p.locator('#actTracksSheet').count() == 0, 'help sheet closed before empty-state screenshot')
    await shot(p, 'activity-empty-light.png')
    check(not errs, f'zero console/page errors (empty): {errs}')
    check(not foreign(reqs), f'zero server calls (empty): {foreign(reqs)}')
    await ctx.close()

async def populated(b, theme):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    p = await ctx.new_page(); errs = []; reqs = []; watch(p, errs, reqs)
    await p.goto(BASE + '#/home'); await p.wait_for_selector('#homeScreen')
    await p.evaluate(SEED); await p.evaluate(THEME, theme)
    await p.goto(BASE + '#/activity'); await p.reload(); await p.wait_for_selector('#actHero', timeout=15000)
    hero = await p.locator('#actHero').inner_text()
    date = await p.locator('#actHeroDate').inner_text()
    check(',' in date and '2026-' not in date, f'hero friendly date: {date}')
    check('Lb lifted' in hero and '660' in await p.locator('#actHeroLb').inner_text(), f'hero shows lb lifted (44 deliveries x 15 lb = 660): {hero!r}')
    check('Estimate' in hero, 'hero kcal tagged Estimate when Watch not connected')
    check('Apple Watch' not in hero and 'bpm' not in hero, 'hero: no Watch chips when not connected')
    href = await p.locator('#actHero').get_attribute('href')
    check(href == '#/session/night-4', f'hero opens Full Session Stats: {href}')
    season = await p.locator('#actSeason').inner_text()
    check('Nights' in season and await p.locator('#actSeasonTiles .act-metric').count() == 4, 'season strip: 4 tiles')
    check((await p.locator('#actSeasonTiles .act-metric-v').first.inner_text()) == '4', 'season counts 4 real nights (sample excluded)')
    rng = await p.locator('#actSeasonRange').inner_text()
    check('2026-' not in rng, f'season dates friendly: {rng}')
    check(await p.locator('#actTrendBars .trend-col').count() == 4, 'trend bars: one per real night')
    v1 = await p.locator('#actTrendBars').inner_text()
    await p.click('#actTrend .seg-opt[data-v="minutes"]'); await p.wait_for_timeout(300)
    v2 = await p.locator('#actTrendBars').inner_text()
    await p.click('#actTrend .seg-opt[data-v="pounds"]'); await p.wait_for_timeout(300)
    v3 = await p.locator('#actTrendBars').inner_text()
    lv3 = await p.locator('#actTrendBars .trend-col').evaluate_all('els => els.map(e => e.getAttribute("aria-label"))')
    check(v1 != v2 and v2 != v3, 'trend bars switch deliveries / minutes / lb lifted')
    check(any('660 lb' in a for a in lv3) and any(': 0 lb' in a for a in lv3), f'lb lifted trend: weighted night 660 lb, house-ball night 0 lb (unknown weight left out): {lv3}')
    stam = await p.locator('#actStamina').inner_text()
    check('Game 1' in stam and 'Game 2' in stam and 'Game 3' in stam, 'stamina Game 1 -> 2 -> 3')
    check(await p.locator('#actStaminaWarm').count() == 0, 'warm-up comparison hidden without 3 nights per side')
    ready = await p.locator('#actReadyText').inner_text()
    check(ready == 'Warmed up 2 of 4 nights', f'readiness dots text: {ready}')
    check(await p.locator('#actReadyDots .ready-dot').count() == 4, 'readiness dots: one per night')
    sore = await p.locator('#actSoreCounts').inner_text()
    check('Wrist 3\u00d7' in sore and 'Shoulder 1\u00d7' in sore, f'sore-spot counts: {sore}')
    whole = await p.locator('#activityScreen').inner_text()
    check('Dec 23' not in whole and 'Example' not in whole, 'sample night excluded from Activity')
    check(await p.locator('#actTracksCard').count() == 0, 'no explainer card on populated view')
    ov = await p.evaluate('() => document.documentElement.scrollWidth - window.innerWidth')
    check(ov <= 0, f'no horizontal overflow at 390px ({ov})')
    await p.click('#actTrend .seg-opt[data-v="deliveries"]'); await p.wait_for_timeout(300)
    await shot(p, f'activity-populated-{theme}.png')
    await p.click('#actTrendBars .trend-col[data-sid="night-2"]'); await p.wait_for_selector('#sessFullStats', timeout=10000)
    check('#/session/night-2' in p.url, 'trend bar opens that session')
    full = await p.locator('#sessFullStats').inner_text()
    for want in ['Series total', 'Strikes', 'Spares', 'Single-pin spares', 'Split conversion', 'Leave breakdown', 'By ball', 'Lb lifted', 'Warm-up', 'Sore-spot check']:
        check(want in full, f'Full Session Stats shows {want}')
    check(await p.locator('#sessGames .bc-frames').count() >= 1, 'session shows game-by-game frame grid')
    check(await p.locator('#sessSharePng').count() == 1 and await p.locator('#sessFullCsv').count() == 1, 'quick actions: share PNG + CSV')
    check('bpm' not in full and 'Apple Health' not in full, 'Full Session Stats omits Health rows when not connected')
    async with p.expect_download(timeout=10000) as dl:
        await p.click('#sessSharePng')
    d = await dl.value
    check(open(await d.path(), 'rb').read(8) == b'\x89PNG\r\n\x1a\n', 'share PNG downloads a PNG')
    async with p.expect_download(timeout=10000) as dl:
        await p.click('#sessFullCsv')
    d = await dl.value
    check(d.suggested_filename.endswith('.csv'), f'CSV export downloads {d.suggested_filename}')
    if theme == 'light': await shot(p, 'session-stats-light.png')
    await p.goto(BASE + '#/results'); await p.wait_for_selector('#nightList a[href="#/session/night-1"]', timeout=10000)
    await p.click('#nightList a[href="#/session/night-1"]'); await p.wait_for_selector('#sessFullStats')
    check(True, 'Log book night opens Full Session Stats')
    check(not errs, f'zero console/page errors (populated {theme}): {errs}')
    check(not foreign(reqs), f'zero server calls (populated {theme}): {foreign(reqs)}')
    await ctx.close()

async def live_strip(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    p = await ctx.new_page(); errs = []; reqs = []; watch(p, errs, reqs)
    await p.goto(BASE + '#/bowl'); await p.wait_for_selector('#qlPad', timeout=15000)
    await p.click('#qlStrike'); await p.wait_for_timeout(700)
    check(await p.locator('#bowlLiveStrip:not([hidden])').count() == 0, 'web / disconnected: live strip hidden')
    await ctx.close()

    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    await ctx.add_init_script(HK_MOCK)
    p = await ctx.new_page(); errs = []; reqs = []; watch(p, errs, reqs)
    await p.goto(BASE + '#/bowl'); await p.wait_for_selector('#qlPad', timeout=15000)
    await p.evaluate("async () => { const s = await import('/js/store.js'); s.setPrefs({ appleHealth: { enabled: true } }); }")
    await p.wait_for_timeout(600)   # let the prefs redraw settle (a redraw between pointerdown and click swallows the click)
    await p.click('#qlStrike'); await p.wait_for_selector('#bowlLiveStrip:not([hidden])', timeout=8000)
    txt = await p.locator('#bowlLiveStrip').inner_text()
    check('1,840 steps' in txt and '118 bpm' in txt, f'live strip shows mocked steps + BPM: {txt!r}')
    hgt = await p.locator('#bowlLiveStrip').evaluate("e => Math.round(e.getBoundingClientRect().height)")
    check(hgt and hgt < 44, f'live strip is one compact line ({hgt}px tall)')
    ov = await p.evaluate('() => document.documentElement.scrollWidth - window.innerWidth')
    check(ov <= 0, f'live strip: no horizontal overflow ({ov})')
    pad = await p.locator('#qlPins').bounding_box()
    check(pad and pad['y'] + pad['height'] <= 844, f'pin deck still within 844px viewport (bottom {pad and round(pad["y"]+pad["height"])})')
    await shot(p, 'bowl-live-strip-light.png')
    await p.set_viewport_size({'width': 360, 'height': 780}); await p.wait_for_timeout(300)
    wrap = await p.locator('#bowlLiveStrip').evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    check(wrap, 'live strip does not overflow at 360px')
    await p.set_viewport_size({'width': 390, 'height': 844})
    await p.evaluate(SEED)
    await p.goto(BASE + '#/activity'); await p.wait_for_selector('#actHero', timeout=15000)
    await p.wait_for_selector('#actHeroSteps', timeout=8000)
    check('Apple Watch' in await p.locator('#actHeroSteps').inner_text(), 'hero steps chip from mocked Apple Health')
    check('Apple Watch' in await p.locator('#actHeroKcalTag').inner_text(), 'hero kcal tagged Apple Watch when connected')
    hs = p.locator('#actHealthSettings')
    check(await hs.count() == 1 and not await hs.evaluate('e => e.open'), 'Health settings row present and collapsed')
    check(not errs, f'zero console/page errors (live strip): {errs}')
    check(not foreign(reqs), f'zero server calls (live strip): {foreign(reqs)}')
    await ctx.close()

    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    await ctx.add_init_script(HK_MOCK)
    p = await ctx.new_page(); errs = []; reqs = []; watch(p, errs, reqs)
    await p.goto(BASE + '#/activity'); await p.wait_for_selector('#actConnectBanner', timeout=15000)
    bb = await p.locator('#actConnectBtn').bounding_box()
    check(bb and bb['height'] >= 44, f'connect banner button >= 44px ({bb and round(bb["height"])})')
    await p.goto(BASE + '#/bowl'); await p.wait_for_selector('#qlPad')
    await p.click('#qlStrike'); await p.wait_for_timeout(800)
    check(await p.locator('#bowlLiveStrip:not([hidden])').count() == 0, 'bridge present but sync off: live strip hidden')
    check(not errs, f'zero console/page errors (disconnected iOS): {errs}')
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        await empty(b)
        await populated(b, 'light')
        await populated(b, 'dark')
        await live_strip(b)
        await b.close()
    print(f'{len(fails)} failures')
    sys.exit(1 if fails else 0)

asyncio.run(main())
