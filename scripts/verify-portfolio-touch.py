"""Chrome touch, audio and recipe regressions for the local portfolio.

Start the local development server. Run
python -X utf8 scripts/verify-portfolio-touch.py --base http://127.0.0.1:5176
"""

from argparse import ArgumentParser
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json

from playwright.sync_api import expect, sync_playwright

THEMES = ('night-harbor', 'classic', 'cozy', 'kinetic')
PROBE = """
(() => {
  const state = window.padTest = {events:[], oscillators:[], monitors:[]};
  for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture','click']) {
    document.addEventListener(name,e=>{
      if (e.target.closest?.('[data-work-preview=astra] button')) {
        state.events.push([name, e.pointerId, e.pointerType, e.detail, Math.round(e.clientX), Math.round(e.clientY)]);
      }
    },true);
  }
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(target,...args){
    const result=connect.call(this,target,...args);
    if(target===this.context.destination && this instanceof GainNode) {
      const monitor=this.context.createAnalyser();
      state.monitors.push(monitor);
      connect.call(this,monitor);
    }
    return result;
  };
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
    state.oscillators.push(this.frequency.value);
    return start.call(this,...args);
  };
  state.peak=()=>{
    const monitor=state.monitors.at(-1);
    if(!monitor || monitor.context.state!=='running')return 0;
    const values=new Float32Array(monitor.fftSize);
    monitor.getFloatTimeDomainData(values);
    return Math.max(...values.map(Math.abs));
  };
})();
"""


def visitor(route, host, errors):
    req = route.request
    u = urlsplit(req.url)
    if req.method not in ('GET', 'HEAD') or u.netloc != host:
        errors.append(('unexpected request', req.method, u.path))
        return route.abort()
    if u.path == '/api/hub/session':
        return route.fulfill(json={'authenticated': False, 'userId': None})
    if u.path.startswith('/api/'):
        errors.append(('unexpected API', u.path))
        return route.abort()
    return route.continue_()


@contextmanager
def visit(browser, args, width, height, theme='night-harbor', reduced=False, shared=True):
    mobile = width < 1000
    ctx = browser.new_context(
        viewport={'width': width, 'height': height},
        has_touch=mobile,
        is_mobile=mobile,
        device_scale_factor=2 if mobile else 1,
        reduced_motion='reduce' if reduced else 'no-preference',
        locale='zh-CN',
        service_workers='block',
    )
    errors = []
    ctx.route('**/*', lambda r: visitor(r, urlsplit(args.base).netloc, errors))
    ctx.add_init_script(PROBE)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)[:200]))
    page.set_default_timeout(16000)
    try:
        mode = '&view=show' if shared else ''
        page.goto(
            args.base + '/?space=portfolio' + mode + '&work=astra&style=' + theme,
            wait_until='domcontentloaded',
            timeout=50000,
        )
        display = page.locator('.work-gallery:not([inert]) [data-work-preview=astra]')
        display.locator('canvas[data-ready=true]').wait_for(timeout=30000)
        pad = display.get_by_role('button', name='轻点或横向拨动镜面试听，方向键换音')
        expect(pad).to_be_enabled()
        expect(pad).to_contain_text('轻点或横向拨动镜面试听')
        assert pad.locator('span').evaluate(
            """hint=>{
              const a=hint.getBoundingClientRect(),b=hint.parentElement.getBoundingClientRect();
              return a.left>=b.left&&a.right<=b.right;
            }"""
        )
        yield page, pad, ctx.new_cdp_session(page)
        assert not errors, errors
    except Exception:
        page.screenshot(path=args.out / f'failure-{theme}-{width}.png', scale='css')
        print('Failure', theme, width, errors, flush=True)
        raise
    finally:
        ctx.close()


def state(page):
    return page.evaluate(
        """() => {
      const area=document.querySelector('.work-gallery:not([inert]) [data-work-preview=astra]');
      const link=area.querySelector('a[href*="porcelain"]');
      const rect=area.querySelector('button').getBoundingClientRect();
      return {
        lens:new URL(link.href).searchParams.get('lens'), label:area.querySelector('button').innerText,
        y:scrollY,tones:padTest.oscillators.length,monitors:padTest.monitors.length,
        peak:padTest.peak(),events:padTest.events.slice(-10),width:rect.width
      };
    }"""
    )


def touch(client, event, *points):
    client.send(
        'Input.dispatchTouchEvent',
        {
            'type': 'touch' + event,
            'touchPoints': [{'x': x, 'y': y, 'id': n + 1} for n, (x, y) in enumerate(points)],
        },
    )


def swipe(p, client, x, y):
    for i in range(10):
        touch(client, 'Start' if i == 0 else 'Move', (x, y - round(158 * i / 9)))
        p.wait_for_timeout(31)
    touch(client, 'End')
    p.wait_for_timeout(450)


def unchanged(before, after):
    for key in ('lens', 'label', 'tones', 'monitors'):
        assert before[key] == after[key], (key, before, after)


def save_json(path, rows):
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def swipes(browser, args):
    rows = []
    for width, height in ((320, 568), (360, 640), (375, 667)):
        with visit(browser, args, width, height) as (p, pad, client):
            before = state(p)
            box = pad.bounding_box()
            assert box['y'] < 402 < box['y'] + box['height']
            p.screenshot(path=args.out / f'{width}-start.png', scale='css')
            swipe(p, client, round(width * 0.5), 402)
            after = state(p)
            rows.append({'width': width, 'height': height, 'before': before, 'after': after})
            p.screenshot(path=args.out / f'{width}-swipe.png', scale='css')
            print(width, before['lens'], after['lens'], after['y'], 'scroll', after['tones'], 'tones', flush=True)
    save_json(args.out / 'swipes.json', rows)
    for row in rows:
        before, after = row['before'], row['after']
        assert after['y'] > before['y'] and any(e[0] == 'pointercancel' for e in after['events']), row
        unchanged(before, after)


def point(pad, x, y):
    box = pad.bounding_box()
    return round(box['x'] + box['width'] * x), round(box['y'] + box['height'] * y)


def has_sound(p):
    p.wait_for_function('padTest.peak()>.0001', timeout=1500)


def play_swipe(p, pad, client):
    before = state(p)
    touch(client, 'Start', point(pad, 0.08, 0.50))
    p.wait_for_timeout(24)
    unchanged(before, state(p))
    for i in range(1, 13):
        touch(client, 'Move', point(pad, 0.08 + i * 0.066, 0.50 - min(4, i) * 0.022))
        p.wait_for_timeout(47)
    playing = state(p)
    touch(client, 'End')
    has_sound(p)
    after = state(p)
    assert playing['lens'] == after['lens'] and playing['tones'] == after['tones']
    assert after['tones'] > before['tones'] + 5 and after['peak'] > 0
    old = before['lens'].split('.')[-1]
    new = after['lens'].split('.')[-1]
    assert sum(a != b for a, b in zip(old, new)) >= 4, (old, new)
    assert after['y'] == before['y'] and not any(e[0] == 'pointercancel' for e in after['events'])
    return after


def play(browser, args):
    rows = []
    for theme in THEMES:
        with visit(browser, args, 390, 844, theme, theme == 'classic') as (p, pad, client):
            # Start with a horizontal stroke before any other user activation.
            if theme == 'night-harbor':
                first = play_swipe(p, pad, client)
                print('  first drag', first['lens'], first['peak'], flush=True)
            p.wait_for_timeout(110)
            before = state(p)
            tap = point(pad, 0.32, 0.78)
            touch(client, 'Start', tap)
            touch(client, 'Move', (tap[0] + 2, tap[1] - 2))
            p.wait_for_timeout(50)
            unchanged(before, state(p))
            touch(client, 'End')
            has_sound(p)
            after = state(p)
            assert after['tones'] == before['tones'] + 4, (theme, before, after)
            assert after['lens'].split('.')[-1][2] == '2' and '第 3 拍' in after['label']
            assert after['y'] == before['y']
            drag = play_swipe(p, pad, client) if theme != 'night-harbor' else first
            p.screenshot(path=args.out / f'{theme}-played.png', scale='css')
            rows.append({'theme': theme, 'tap': after, 'drag': drag})
            final_lens = state(p)['lens']
            print(' ', theme, 'tap + drag', final_lens, flush=True)
            if theme == 'night-harbor':
                with p.expect_popup() as target:
                    p.locator('a[href*="porcelain"]').tap()
                q = target.value
                q.get_by_role('region',name='音乐瓷',exact=True).wait_for(timeout=30000)
                assert parse_qs(urlsplit(q.url).query)['lens'] == [final_lens]
                q.close()
                p.bring_to_front()
                p.get_by_role('button', name='打开万花琴', exact=True).tap()
                p.get_by_role('button', name='返回', exact=True).wait_for()
                assert parse_qs(urlsplit(p.url).query)['lens'] == [final_lens]
    save_json(args.out / 'play.json', rows)


def workspace(browser, args):
    # The same preview is embedded in the normal workbench. Check a fast
    # stroke without introducing gaps between the touch events.
    with visit(browser, args, 360, 640, shared=False) as (p, pad, client):
        before = state(p)
        x, y = point(pad, 0.5, 0.62)
        assert y < 640
        swipe(p, client, x, y)
        after = state(p)
        unchanged(before, after)
        assert after['y'] > before['y']
        touch(client, 'Start', point(pad, 0.085, 0.55))
        for i in range(1, 15):
            touch(client, 'Move', point(pad, 0.085 + i * 0.06, 0.55))
        touch(client, 'End')
        has_sound(p)
        fast = state(p)
        notes = fast['lens'].split('.')[-1]
        assert notes[-1] == '3' and notes.count('3') >= 5, fast
        assert fast['y'] == after['y']
        save_json(args.out / 'workspace.json', {'before': before, 'after': after, 'fast': fast})
        print('  workspace scroll, then fast eight-beat stroke', fast['lens'], flush=True)


def interruptions(browser, args):
    rows = []
    with visit(browser, args, 320, 568) as (p, pad, client):
        x, y = point(pad, 0.28, 0.5)
        before = state(p)
        for kind in ('cancel', 'hold', 'lost', 'hidden', 'multi', 'outside'):
            p.evaluate('padTest.events=[]')
            touch(client, 'Start', (x, y))
            if kind == 'cancel':
                touch(client, 'Cancel')
            else:
                if kind == 'hold':
                    p.wait_for_timeout(665)
                if kind == 'lost':
                    touch(client, 'Move', (x + 3, y))
                    p.wait_for_timeout(32)
                    pad.evaluate('e=>e.releasePointerCapture(padTest.events[0][1])')
                    touch(client, 'Move', (x + 4, y))
                if kind == 'hidden':
                    p.evaluate(
                        """() => {
                      Object.defineProperty(document,'hidden',{configurable:true,value:true});
                      document.dispatchEvent(new Event('visibilitychange'));
                      delete document.hidden;
                      document.dispatchEvent(new Event('visibilitychange'));
                    }"""
                    )
                if kind == 'multi':
                    touch(client, 'Start', (x, y), (x + 40, y + 10))
                if kind == 'outside':
                    # The second finger can land on the label while starting a pinch.
                    touch(client, 'Start', (x, y), (60, 170))
                touch(client, 'End')
            p.wait_for_timeout(60)
            after = state(p)
            unchanged(before, after)
            if kind == 'lost':
                assert any(e[0] == 'lostpointercapture' for e in after['events'])
            if kind == 'multi':
                assert sum(e[0] == 'pointerdown' for e in after['events']) == 2
            rows.append([kind, after])
            print(' ', kind, after['lens'], after['tones'], flush=True)
        p.touchscreen.tap(x, y)
        has_sound(p)
        final = state(p)
        assert final['tones'] == 4 and final['lens'] != before['lens']
        swipe(p, client, 160, 402)
        unchanged(final, state(p))
        assert state(p)['y'] > 0
        rows.append(['restored tap followed by scroll', state(p)])
    save_json(args.out / 'cancel.json', rows)


def desktop(browser, args):
    with visit(browser, args, 1366, 820) as (p, pad, client):
        rows = []
        p.mouse.move(*point(pad, 0.3, 0.65))
        assert state(p)['tones'] == 0
        p.mouse.down()
        has_sound(p)
        first = state(p)
        assert first['tones'] == 4 and '第 3 拍' in first['label']
        p.wait_for_timeout(80)
        p.mouse.move(*point(pad, 0.75, 0.52), steps=9)
        p.mouse.up()
        after = state(p)
        assert first['lens'] != after['lens'] and first['tones'] < after['tones'],(first,after)
        rows.extend([first, after])
        pad.focus()
        for key in ('ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'Enter', 'Space'):
            p.wait_for_timeout(90)
            pad.press(key)
            nxt = state(p)
            assert nxt['lens'] != after['lens'] and 4 <= nxt['tones'] - after['tones'] <= 5, (key, after, nxt)
            rows.append(nxt)
            after = nxt
        p.wait_for_timeout(90)
        pad.evaluate('button=>button.click()')
        assistive = state(p)
        assert assistive['lens'] != after['lens'] and 4 <= assistive['tones'] - after['tones'] <= 5
        rows.append(assistive)
        p.screenshot(path=args.out / 'desktop.png', scale='css')
        print('  primary mouse press, drag, arrows, Enter, Space, click activation', flush=True)
        save_json(args.out / 'desktop.json', rows)


def main():
    groups = {
        'swipes': swipes,
        'play': play,
        'workspace': workspace,
        'interruptions': interruptions,
        'desktop': desktop,
    }
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5176')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/portfolio-touch'))
    parser.add_argument('--groups', choices=list(groups), nargs='+', default=list(groups))
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    if urlsplit(args.base).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Use a local development origin only.')
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print('Chrome', browser.version, flush=True)
        try:
            for group in args.groups:
                groups[group](browser, args)
                print('PASS', group, flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
