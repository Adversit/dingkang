"""Collect all eight travel stamps in a single anonymous mobile visit."""
import argparse
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path
from time import monotonic
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import TimeoutError as PlaywrightTimeout
from playwright.sync_api import expect, sync_playwright


APP = 'xilizhuang-koutou'
GAMES = ('pool', 'ridge', 'guardian', 'cards', 'indigo', 'echo', 'ferry')
SANDBOX = f'https://dingkang.vercel.app/?app={APP}&map=sandbox'


def load_games(report):
    modules = {}
    for key in GAMES:
        path = Path(__file__).with_name(f'verify-trip-{key}.py')
        spec = importlib.util.spec_from_file_location('trip_' + key, path)
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
        modules[key] = module.earn
        report['drivers'][key] = hashlib.sha256(path.read_bytes()).hexdigest()
    return modules


def fly(table, out):
    table.locator('[data-cr=solo]').tap()
    expect(table.locator('[data-pilot="1"]')).to_be_hidden()
    cue = table.locator('.cr-live span')
    live = table.locator('.cr-live b')
    step = table.locator('[data-cr=toggle]')
    expect(live).to_have_text('0 分 · 0/20')
    scores = []
    for i in range(20):
        target = re.fullmatch(r'(?:合印 )?蓝 ([左中右])', cue.inner_text())
        assert target, cue.inner_text()
        lane = table.get_by_role('button', name='蓝鸢向' + target[1])
        lane.tap()
        expect(lane).to_have_attribute('aria-pressed', 'true')
        if i == 4:
            table.page.screenshot(path=out/'kite-flight.png')
        step.tap()
        expect(live).to_contain_text(f'· {i+1}/20')
        scores.append(live.inner_text())
    step.tap()
    result = table.locator('.cr-result')
    expect(result).to_be_visible()
    expect(result.locator('strong')).to_have_text('3490 分')
    expect(result.locator('p')).to_have_text('穿过 20 组风圈 · 最长 20 连穿')
    seals = result.locator('.cr-seals em')
    expect(seals).to_have_text(['花布', '枣花', '山风', '乡音'])
    table.page.screenshot(path=out/'kite-finish.png')
    result.locator('[data-cr=challenge]').tap()
    return {'scores': scores, 'seals': seals.all_text_contents()}


def save_card(table, out, studio, stem="passport"):
    table.locator('.cr-games .cr-awards').tap()
    panel = table.locator('.cr-album[open]')
    expect(panel.locator('h2')).to_have_text('乡路纪念卡')
    preview = panel.locator('img')
    expect(preview).to_be_visible(timeout=20000)
    preview.evaluate('el=>el.decode()')
    expect(panel.locator('p')).to_contain_text('长按')
    link = panel.locator('a[download]')
    expect(link).to_be_in_viewport()
    src = preview.get_attribute('src')
    assert src.startswith('blob:') and link.get_attribute('href') == src
    page = table.page
    page.screenshot(path=out/('preview.png' if stem=='passport' else stem+'-preview.png'))
    with page.expect_download(timeout=20000) as download:
        link.tap()
    filename = out/(stem+'.png')
    download.value.save_as(filename)
    data = filename.read_bytes()
    assert data.startswith(b'\x89PNG\r\n\x1a\n')
    art = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    assert art.shape[:2] == (1440, 1080)
    assert preview.evaluate('el=>[el.naturalWidth,el.naturalHeight]') == [1080, 1440]
    # Check actual red ink on the two rows, separately from the menu count.
    coverage = []
    for i, y in enumerate((994, 1024, 1033, 1009, 1220, 1234, 1243, 1226)):
        x = 119 + (i % 4) * 170
        b, g, r = cv2.split(art[y-45:y+45, x-45:x+45])
        coverage.append(round(float(np.mean((r > 145) & (g < 105) & (b < 90))), 4))
    assert min(coverage) > .2, coverage
    decoded = {reader.__name__: reader().detectAndDecode(art)[0]
               for reader in (cv2.QRCodeDetector, cv2.QRCodeDetectorAruco)}
    assert set(decoded.values()) == {SANDBOX}, decoded
    if studio:
        from trip_studio_check import edit_souvenir
        card_film=edit_souvenir(table,out,'earned',True,video=True)
        (out/'earned-proof.json').write_text(json.dumps(card_film,ensure_ascii=False,indent=2),encoding='utf8')
    panel.locator('[data-cr=close]').tap()
    expect(panel).to_have_count(0)
    return {'size': [1080, 1440], 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'inkFractions': coverage, 'qr': SANDBOX, 'decoders': list(decoded)}


def play(browser, args, report):
    drivers = load_games(report)
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1,
                                  is_mobile=True, has_touch=True, reduced_motion='reduce',
                                  accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(20000)
    page.on('pageerror', lambda err: report['errors'].append(str(err)[:220]))

    def response(reply):
        path = urlsplit(reply.url).path
        if reply.status >= 400 and f'/apps/{APP}/' in path:
            report['errors'].append([reply.status, path])

    page.on('response', response)
    frame = page.frame_locator(f'iframe[data-module="{APP}"]')
    table = frame.locator('.cr-table')
    menu = table.locator('.cr-games[open]')
    rows = menu.locator('.cr-list [data-visit]')
    started = monotonic()

    def ready(place):
        expect(page).to_have_url(re.compile(r'[?&]map=' + place + r'(?:[&#]|$)'), timeout=30000)
        expect(table).to_have_attribute('data-mode', place, timeout=45000)
        expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=45000)
        expect(table.locator('.cr-land')).to_be_visible()
        expect(table).to_have_attribute('data-houses', re.compile('[1-9][0-9]*'))
        expect(table.locator('.cr-alert')).to_be_hidden()

    def same_visit():
        assert len(context.pages) == 1
        assert all(ref.evaluate('d=>d===document') for ref in documents), 'Document changed'
        assert not report['errors'], report['errors']
        report['documentChecks'] += 1

    def check_list(earned):
        same_visit()
        expect(menu).to_be_visible()
        expect(menu.locator('.cr-awards span')).to_have_text(f'{earned+1} / 8 枚印')
        assert rows.evaluate_all('rs=>rs.map(r=>r.dataset.visit)') == list(GAMES)
        stamped = rows.locator('em')
        expect(stamped).to_have_count(earned)
        assert stamped.all_inner_texts() == ['已盖印'] * earned
        assert stamped.evaluate_all('es=>es.map(e=>e.closest("button").dataset.visit)') == list(GAMES[:earned])
        if earned:
            latest = stamped.last
            latest.scroll_into_view_if_needed()
            expect(latest).to_be_in_viewport()

    def record(key, result):
        count = len(report['stops']) + 1
        check_list(count-1)
        inputs = events.json_value()
        previous = report['stops'][-1]['inputs']['touch'] if count > 1 else 0
        assert inputs['touch'] > previous and inputs['keys'] == inputs['mouse'] == 0, inputs
        page.screenshot(path=args.out/f'{count}-{key}-stamps.png')
        elapsed = round(monotonic()-started, 2)
        report['stops'].append(dict(game=key, result=result, count=count,
                                     marked=list(GAMES[:count-1]), elapsed=elapsed, inputs=inputs))
        print(f'{count}/8', key, f'{elapsed}s', inputs, flush=True)

    def challenge(key):
        folder = args.out/key
        folder.mkdir(exist_ok=True)
        kwargs = {}
        if key in ('pool', 'echo'):
            kwargs['out'] = folder
        if key in ('cards', 'indigo', 'ferry'):
            kwargs['snap'] = lambda name: page.screenshot(path=folder/f'{name}.png')
        for attempt in range(1, 4):
            menu.locator(f'.cr-list [data-visit="{key}"]').tap()
            expect(page).to_have_url(re.compile(r'[?&]map=' + key + r'(?:[&#]|$)'), timeout=30000)
            try:
                return drivers[key](page, **kwargs)
            except (PlaywrightTimeout, AssertionError) as exc:
                # A missed jump or counter may end a live run. Only replay on the
                # active game screen. Never retry a broken stamp or a navigation.
                game = frame.locator('.xt-'+key)
                if key not in ('ridge', 'guardian') or attempt == 3 or not game.is_visible():
                    raise
                same_visit()
                page.screenshot(path=folder/f'attempt-{attempt}.png')
                report['retries'].append(dict(game=key, attempt=attempt, error=str(exc)[:300]))
                print('Re-entering through map', key, attempt, flush=True)
                if key == 'guardian':
                    game.locator('[data-key=exit]').tap()
                else:
                    game.locator('.leave' if game.locator('.veil').is_visible() else '.back').tap()
                ready('sandbox')
                table.locator('[data-cr=games]').tap()
                check_list(GAMES.index(key))

    try:
        page.goto(report['start'], wait_until='domcontentloaded', timeout=60000)
        ready('kite')
        documents = [page.evaluate_handle('document'), frame.locator('html').evaluate_handle('e=>e.ownerDocument')]
        # Count only trusted physical input types, with no key values or positions.
        events = documents[1].evaluate_handle("""d=>{
          const counts={touch:0,mouse:0,keys:0}
          d.addEventListener('pointerdown',e=>{
            if(e.isTrusted) counts[e.pointerType]++
          },{passive:true,capture:true})
          d.addEventListener('keydown',e=>{if(e.isTrusted) counts.keys++},{passive:true,capture:true})
          return counts
        }""")
        report['active'] = 'kite'
        record('kite', fly(table, args.out))
        for key in GAMES:
            report['active'] = key
            result = challenge(key)
            ready('sandbox')
            table.locator('[data-cr=games]').tap()
            record(key, result)
        report['active'] = 'download'
        report['card'] = save_card(table, args.out, args.studio and not args.lantern)
        check_list(7)
        if args.lantern:
            from runpy import run_path
            module = Path(__file__).with_name('verify-trip-touhu.py')
            earn = run_path(str(module))['earn']
            report['drivers']['touhu'] = hashlib.sha256(module.read_bytes()).hexdigest()
            report['active'] = 'touhu'
            menu.locator('.cr-night').tap()
            report['night'] = earn(page, snap=lambda stage: page.screenshot(path=args.out/f'touhu-{stage}.png'))
            ready('sandbox')
            table.locator('[data-cr=games]').tap()
            check_list(7)
            expect(menu.locator('.cr-night span')).to_have_text('已点灯')
            report['lantern'] = save_card(table, args.out, args.studio, 'lantern')
            images = [cv2.imdecode(np.frombuffer((args.out/f'{name}.png').read_bytes(), np.uint8),cv2.IMREAD_COLOR)
                      for name in ('passport', 'lantern')]
            difference = cv2.absdiff(*images)
            assert not np.any(difference[370:]) and not np.any(difference[:,:700])
            assert np.sum(np.any(difference[:370,700:]>30, axis=2))>9500
            report['changedPixels'] = int(np.sum(np.any(difference>0,axis=2)))
            check_list(7)
        menu.locator('[data-cr=close]').tap()
        ready('sandbox')
        expect(table.locator('[data-cr=games]')).to_be_enabled()
        same_visit()
        report.update(active='done', passed=True)
        print('PASS', report['card'], flush=True)
    except Exception:
        if not page.is_closed():
            page.screenshot(path=args.out/'failure.png')
        raise
    finally:
        report['elapsed'] = round(monotonic()-started, 2)
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/passport'))
    parser.add_argument('--studio', action='store_true')
    parser.add_argument('--lantern', action='store_true',help='Also win the independent lamp, without changing the stamp count')
    args = parser.parse_args()
    base = args.base.rstrip('/')
    if base not in ('http://127.0.0.1:49411', 'http://localhost:49411', 'http://127.0.0.1:49412', 'https://dingkang.vercel.app'):
        parser.error('Use the local preview or the public application origin.')
    args.out.mkdir(exist_ok=True, parents=True)
    report = dict(start=f'{base}/?app={APP}&map=kite', viewport=[390, 844], drivers={}, documentChecks=0,
                  stops=[], retries=[], errors=[], passed=False)
    expect.set_options(timeout=10000)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader', '--no-proxy-server'])
            report['browser'] = browser.version
            play(browser, args, report)
    except Exception as exc:
        report['failure'] = str(exc)[:900]
        raise
    finally:
        (args.out/'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    sys.dont_write_bytecode = True
    main()
