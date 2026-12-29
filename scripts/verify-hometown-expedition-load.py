"""Compare source and bundled journeys with cold, throttled mobile Chrome."""
from argparse import ArgumentParser
import json
from pathlib import Path
from statistics import median
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

SHELL = '/apps/xilizhuang-koutou/'
READY = '#bell[data-view=three] .bell-do'
GUEST = {'authenticated': False, 'userId': None}


def launch(browser, args, name, sequence, pause=False):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    session = ctx.new_cdp_session(page)
    session.send('Network.enable')
    session.send('Network.setCacheDisabled', {'cacheDisabled': True})
    session.send('Network.emulateNetworkConditions', dict(
        offline=False, latency=args.latency, downloadThroughput=2_500_000,
        uploadThroughput=1_250_000, connectionType='cellular4g'))
    failures, held, writes = [], [], []
    page.on('pageerror', lambda exc: failures.append(str(exc)))
    page.on('response', lambda r: failures.append(r.url) if r.status >= 400 else None)
    page.on('request', lambda r: writes.append(r.url) if r.method != 'GET' else None)
    page.route('**/api/hub/session', lambda r: held.append(r) if pause else r.fulfill(json=GUEST))
    page.goto(args.base.rstrip('/') + SHELL + name + '.html', wait_until='commit')
    if pause:
        page.wait_for_function("""() => performance.getEntriesByType('resource')
          .filter(r=>r.name.endsWith('.glb')||r.name.endsWith('roads.json')).length===3""")
        assert len(held) == 1 and not writes
        assert not page.locator('html[data-game-ready]').count()
        assert not page.locator(READY).is_visible()
        held[0].fulfill(json=GUEST)

    expect(page.locator('html')).to_have_attribute('data-game-ready', 'true', timeout=30000)
    ready = round(page.evaluate('performance.now()'))
    expect(page.locator(READY)).to_be_visible(timeout=30000)
    expect(page.locator(READY)).not_to_be_empty()
    elapsed = round(page.evaluate("""() => new Promise(done => requestAnimationFrame(() =>
        requestAnimationFrame(() => done(performance.now()))))"""))
    page.wait_for_function("""() => performance.getEntriesByType('resource')
        .filter(r=>r.name.endsWith('.glb')).length>=2""")
    resources = page.evaluate("""() => performance.getEntriesByType('resource').map(i=>({
        file: new URL(i.name).pathname, start: Math.round(i.startTime),
        end: Math.round(i.responseEnd), size: i.transferSize, via: i.initiatorType
    }))""")

    names = [r['file'].split('/')[-1] for r in resources]
    data = dict(browser=browser.version, first=elapsed, ready=ready, latency=args.latency, paused=pause,
                requests=len(names), resources=resources, failures=failures, writes=writes)
    (args.out / f'{name}-{sequence}.json').write_text(json.dumps(data, indent=2), encoding='utf8')
    print(name, sequence, elapsed, 'ms', len(names), 'requests', flush=True)
    assert not writes and not failures, (failures, writes)
    assert names.count('roads.json') == names.count('session') == 1
    assert sorted(n for n in names if n.endswith('.glb')) == ['Donkey.glb', 'ShibaInu.glb']
    assert not set(names).intersection(('cover.png', 'clearance.bin', 'footprints.json', 'terrain.bin'))
    if name == 'bell':
        assert 'game.mjs' not in names and len(names) <= 18, names
    else:
        assert names.count('game.mjs') == 1
    ctx.close()
    return elapsed


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--latency', type=int, default=120)
    parser.add_argument('--rounds', type=int, default=3)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('requires a static local server with public as document root')
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server', '--enable-unsafe-swiftshader'])
        launch(browser, args, 'bell', 'identity', pause=True)
        results = {'index': [], 'bell': []}
        for i in range(args.rounds):
            for name in (('index', 'bell') if i % 2 == 0 else ('bell', 'index')):
                results[name].append(launch(browser, args, name, i))
        browser.close()
        print('median ms', {key: median(times) for key, times in results.items()})
