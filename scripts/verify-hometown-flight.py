"""Check the actual flight controls and music graph as an anonymous visitor."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

PROBE = """(() => {
  const probe = { starts: [], stops: [], contexts: [], refuse: false };
  window.travelProbe = probe;
  const resume = AudioContext.prototype.resume;
  AudioContext.prototype.resume = function() {
    if (probe.refuse) return Promise.reject(new Error('Test sound refusal'));
    if (!probe.contexts.includes(this)) probe.contexts.push(this);
    return resume.call(this);
  };
  const start = AudioBufferSourceNode.prototype.start;
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function(...args) {
    if (this.buffer?.duration > 50) {
      const scrub=document.querySelector('#geo [data-geo=scrub]');
      probe.starts.push({seconds: this.buffer.duration, offset: args[1], metre: +scrub.value});
    }
    return start.apply(this,args);
  };
  AudioBufferSourceNode.prototype.stop = function(...args) {
    if (this.buffer?.duration > 50) probe.stops.push(args[0]);
    return stop.apply(this,args);
  };
})();"""


def flight(browser, base, out, flat):
    size = (320, 568) if flat else (390, 844)
    context = browser.new_context(is_mobile=True, has_touch=True,
                                  viewport={'width': size[0], 'height': size[1]})
    page = context.new_page()
    page.add_init_script(PROBE)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(base + '/?app=xilizhuang-koutou&map=route&style=cozy', wait_until='domcontentloaded')
    expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'false', timeout=35000)
    app = page.locator('iframe[src*="xilizhuang-koutou"]').element_handle().content_frame()
    root = app.locator('#geo')
    mode = 'flat' if flat else 'three'
    expect(root).to_have_attribute('data-view', mode, timeout=30000)
    page.wait_for_timeout(350)
    page.screenshot(path=out / (mode+'-arrival.jpg'), quality=94)
    music, play, bar = (root.locator('[data-geo='+key+']') for key in ('music', 'play', 'scrub'))
    assert app.evaluate('travelProbe.contexts.length') == 0
    expect(music).to_have_attribute('aria-pressed', 'false')
    app.evaluate('travelProbe.refuse = true')
    music.tap()
    expect(music).to_be_enabled()
    expect(music).to_have_attribute('aria-pressed', 'false')
    expect(root.locator('.geo-status')).to_contain_text('配乐未开启')
    app.evaluate('travelProbe.refuse = false')
    music.tap()
    expect(music).to_have_attribute('aria-pressed', 'true', timeout=12000)
    assert app.evaluate('travelProbe.starts.length') == 0
    play.tap()
    app.wait_for_function('travelProbe.starts.length === 1')
    app.wait_for_function("document.querySelector('#geo [data-geo=scrub]').value > 110")
    play.tap()
    expect(play).to_have_attribute('aria-pressed', 'false')
    assert app.evaluate('travelProbe.stops.length') == 1
    bar.evaluate("e=>{e.value=2500;e.dispatchEvent(new Event('input'))}")
    play.tap()
    app.wait_for_function("travelProbe.starts.length === 2")
    page.wait_for_timeout(450)
    page.screenshot(path=out / (mode+'-music.jpg'), quality=94)
    root.locator('[data-geo=photo]').tap()
    expect(root.locator('.geo-post[open] img')).to_be_visible(timeout=15000)
    expect(play).to_have_attribute('aria-pressed', 'false')
    assert app.evaluate('travelProbe.stops.length') == 2
    root.locator('.geo-post [data-geo=dismiss]').tap()
    play.tap()
    app.wait_for_function("travelProbe.starts.length === 3")
    app.evaluate("window.dispatchEvent(new Event('blur'))")
    expect(play).to_have_attribute('aria-pressed', 'false')
    assert app.evaluate('travelProbe.stops.length') == 3
    music.tap()
    expect(music).to_have_attribute('aria-pressed', 'false')
    play.tap()
    page.wait_for_timeout(340)
    assert app.evaluate('travelProbe.starts.length') == 3
    music.tap()
    expect(music).to_have_attribute('aria-pressed', 'true')
    app.wait_for_function('travelProbe.starts.length === 4')
    root.locator('[data-geo=exit]').tap()
    app.wait_for_function("travelProbe.contexts.length===1 && travelProbe.contexts[0].state==='closed'")
    starts = app.evaluate('travelProbe.starts')
    assert not errors, errors
    assert all(abs(item['seconds'] - 56.62) < .02 for item in starts), starts
    assert all(abs(item['offset'] * 94 - item['metre']) < 1 for item in starts), starts
    assert starts[1]['metre'] == 2500
    (out / (mode+'.json')).write_text(json.dumps(starts), encoding='utf8')
    print(mode, 'starts', [s['metre'] for s in starts], 'closed')
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/hometown-flight'))
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        for fallback in [False, True]:
            flags = ['--disable-webgl'] if fallback else ['--enable-unsafe-swiftshader']
            chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server', *flags])
            flight(chrome, options.base.rstrip('/'), options.out, fallback)
            chrome.close()
