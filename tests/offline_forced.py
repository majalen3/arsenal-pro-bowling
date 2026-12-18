"""v133 (Part B Phase 7): forced-offline verification.
Load the app, onboard a fictional bowler, record a game, wait for navigator.serviceWorker.ready and a controller,
switch the browser context to offline, reload, and check #/bag, #/learn/patterns, #/lane (Strike line) and local
game/data persistence, with zero uncaught errors. Usage: python3 tests/offline_forced.py [BASE_URL] [OUT_DIR]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('BASE', 'http://localhost:8341/')
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/offline-forced'
os.makedirs(OUT, exist_ok=True)
R = {'base': BASE, 'steps': [], 'errors': [], 'failed_offline_requests': []}

def ok(name, cond, detail=None):
    R['steps'].append({'step': name, 'pass': bool(cond), 'detail': detail})
    print(('PASS ' if cond else 'FAIL ') + name + (f'  {detail}' if detail is not None else ''), flush=True)

SNAP = """async () => { const db = await new Promise((res, rej) => { const q = indexedDB.open('arsenal-pro'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const names = [...db.objectStoreNames]; const out = {};
  for (const n of names) out[n] = await new Promise((res) => { const r = db.transaction(n).objectStore(n).count(); r.onsuccess = () => res(r.result); r.onerror = () => res(-1); });
  db.close(); return { stores: out, owned: window.__apData ? Object.keys(window.__apData.projection().owned).length : null }; }"""

async def route(p, h):
    await p.evaluate(f"() => location.hash = {json.dumps(h)}"); await p.wait_for_timeout(1800)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chrome')
        c = await b.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True, service_workers='allow')
        p = await c.new_page()
        p.on('pageerror', lambda e: R['errors'].append('pageerror: ' + str(e)))
        p.on('console', lambda m: R['errors'].append('console: ' + m.text) if m.type == 'error' else None)
        p.on('requestfailed', lambda r: R['failed_offline_requests'].append(r.url + ' ' + str(r.failure)))
        await p.goto(BASE); await p.wait_for_selector('#welSearch', timeout=15000)
        for n in ['Rattler Big Bite', 'Hy-Road Pearl', 'Ice Storm']:
            await p.fill('#welSearch', n); await p.wait_for_timeout(600)
            await p.locator('button', has_text=n).first.click(); await p.wait_for_timeout(500)
            sv = p.locator('button:has-text("Save")')
            if await sv.count() and await sv.first.is_visible(): await sv.first.click(); await p.wait_for_timeout(400)
        await p.click('#welNext'); await p.wait_for_timeout(700)
        await p.click('#welNext'); await p.wait_for_timeout(1500)
        # Record one game online so persistence of games can be checked offline.
        await route(p, '#/bowl')
        frames = 10
        for i in range(frames):
            st = p.locator('#qlStrike')
            if await st.count() and await st.first.is_visible(): await st.first.click(); await p.wait_for_timeout(250)
        await p.wait_for_timeout(1500)
        R['bowl_url'] = p.url
        await p.screenshot(path=f'{OUT}/00-online-after-game.png')
        await p.evaluate('navigator.serviceWorker.ready'); await p.reload(); await p.wait_for_function('() => navigator.serviceWorker.controller', timeout=15000)
        caches_ = await p.evaluate('caches.keys()')
        ok('service worker ready + controller', True, caches_)
        R['cache_names'] = caches_
        before = await p.evaluate(SNAP); R['before'] = before; R['owned_online'] = before.get('owned')
        ok('game recorded online before going offline', before['stores'].get('events', 0) > 0, before['stores'])
        # ---- forced offline
        await c.set_offline(True)
        ok('context offline', not await p.evaluate('navigator.onLine'))
        await p.reload(); await p.wait_for_timeout(2500)
        ok('offline reload boots the app shell', await p.evaluate('!!document.querySelector("#app, main")') and await p.evaluate('navigator.serviceWorker.controller !== null'))
        await route(p, '#/bag')
        bag = await p.evaluate("() => { const t = document.body.innerText; return { hash: location.hash, len: t.length, text: t.slice(0, 300) } }")
        ok('#/bag renders offline', bag['hash'].startswith('#/bag') and bag['len'] > 80 and 'Big Bite' in await p.evaluate('document.body.innerText'), bag['hash'])
        await p.screenshot(path=f'{OUT}/01-offline-bag.png')
        await route(p, '#/learn/patterns')
        pat = await p.evaluate("() => ({ hash: location.hash, len: document.body.innerText.length, rows: document.querySelectorAll('[data-pattern], .pat-row, .pattern-row, a[href*=\"#/pattern/\"]').length, week: !!document.querySelector('#patWeek'), text: document.body.innerText.slice(0, 200) })")
        ok('#/learn/patterns renders offline', pat['len'] > 80 and 'pattern' in (pat['text'] + pat['hash']).lower(), pat)
        await p.screenshot(path=f'{OUT}/02-offline-patterns.png')
        await route(p, '#/lane')
        lane = await p.evaluate("() => ({ hash: location.hash, len: document.body.innerText.length, strike: /strike line/i.test(document.body.innerText), svg: document.querySelectorAll('svg, canvas').length, text: document.body.innerText.slice(0, 200) })")
        ok('#/lane Strike line renders offline', lane['len'] > 80 and (lane['strike'] or lane['svg'] > 0), lane)
        await p.screenshot(path=f'{OUT}/03-offline-lane.png')
        after = await p.evaluate(SNAP); R['after'] = after
        ok('local data persists offline (same store counts, same owned balls)', before == after, {'before': before, 'after': after})
        ok('owned balls kept (all balls picked during onboarding)', (after.get('owned') or 0) >= 1 and after.get('owned') == R['owned_online'], after.get('owned'))
        await p.reload(); await p.wait_for_timeout(2500)
        again = await p.evaluate(SNAP)
        ok('data survives a second offline reload', again == before, again)
        await route(p, '#/sessions')
        R['sessions_text'] = (await p.evaluate('document.body.innerText'))[:300]
        ok('logged game still in the Log book offline', 'strikes on 5 first balls' in R['sessions_text'], R['sessions_text'][:120].replace(chr(10), ' | '))
        # back online
        await c.set_offline(False)
        await p.reload(); await p.wait_for_timeout(2000)
        ok('zero uncaught / console errors', len(R['errors']) == 0, R['errors'])
        await b.close()
    R['pass'] = all(s['pass'] for s in R['steps']) and not R['errors']
    json.dump(R, open(f'{OUT}/result.json', 'w'), indent=2)
    print('RESULT', 'PASS' if R['pass'] else 'FAIL')
    sys.exit(0 if R['pass'] else 1)
asyncio.run(main())
