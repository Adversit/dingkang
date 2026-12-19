"""Chrome checks for the native Agent lab and its embedded host.

Run against a local development or preview server. API requests are intercepted
and the only test files and notes are generated in this script.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


APP = 'agent-architecture-journey'
MODULE = '/apps/' + APP + '/index.html'
OUT = Path('work/v7/agent-traces')
MARKER = 'LOCAL_T55_PRIVATE'
STAMP = 1730027100100080823
TRACE = 'ac4b9018a3530b2d800c009700031dbe'
ATTACK = '<img onerror="alert(123)" src="https://example.invalid/' + MARKER + '">'
KEY = 'dk_agent_lab_v3_state'


def span(n, total, alt=False, trace_id=TRACE):
    end = 180000000 if alt else 370000000
    item = dict(
        spanId=f'{n:016x}', traceId=trace_id, name='调用' + str(n) if n != 2 else ATTACK,
        startTimeUnixNano=STAMP + (n - 1) * 1000,
        endTimeUnixNano=STAMP + (end if n == 1 else n * 1000),
        status={'code': 1, 'message': ATTACK},
    )
    if n > 1:
        item.update(parentSpanId='0000000000000001')
    if n == 2:
        item.update(attributes=[
            {'key': 'gen_ai.operation.name', 'value': {'stringValue': 'execute_tool'}},
            {'key': 'http.response.status_code', 'value': {'intValue': '200' if alt else '503'}},
            {'key': 'gen_ai.usage.input_tokens', 'value': {'intValue': '251'}},
            {'key': 'gen_ai.usage.output_tokens', 'value': {'intValue': 0}},
            {'key': 'gen_ai.input.messages', 'value': {'stringValue': ATTACK}},
        ])
        if not alt:
            item.update(status={'code': 2}, events=[{'name': 'exception', 'attributes': [
                {'key': 'exception.message', 'value': {'stringValue': ATTACK}}]}])
    if n == total and not alt:
        item.update(status={}, events=[{'name': 'exception'}])
    return item


def payload(total=5, alt=False, trace_id=TRACE):
    attrs = [{'key': 'service.name', 'value': {'stringValue': MARKER + '-SERVICE'}}]
    spans = [span(i + 1, total, alt, trace_id) for i in range(total)]
    return json.dumps({'resourceSpans': [{'resource': {'attributes': attrs}, 'scopeSpans': [{'spans': spans}]}]},
                      ensure_ascii=False, separators=(',', ':')).encode()


def file(data, ext='json'):
    return {'name': MARKER + '.' + ext, 'mimeType': 'application/octet-stream', 'buffer': data}


class Lab:
    def __init__(self, browser, url, width, embed=False, owner=False):
        self.events, self.errors, self.calls, self.writes = [], [], [], []
        self.url, self.owner = url, owner
        self.context = browser.new_context(
            viewport={'width': width, 'height': {320: 680, 390: 844, 1320: 900}[width]},
            has_touch=width < 600, is_mobile=width < 600, reduced_motion='reduce',
            accept_downloads=True, service_workers='block')
        self.context.route('**/*', self.route)
        self.page = self.context.new_page()
        self.page.set_default_timeout(6500)
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda dialog: self.errors.append(dialog.type) or dialog.dismiss())
        self.page.on('console', lambda message: self.events.append(message.text))
        self.page.goto(url + ('/?app=' + APP + '&style=classic' if embed else MODULE), wait_until='domcontentloaded')
        self.root = self.page.frame_locator('.hub-frame-wrap iframe') if embed else self.page
        expect(self.loc('#module-note-input')).to_be_enabled()
        self.touch = width < 600

    def route(self, route):
        req = route.request
        target = urlsplit(req.url)
        body = req.post_data or ''
        self.calls.append((req.method, req.url, body))
        if target.netloc != urlsplit(self.url).netloc or MARKER in req.url + body:
            self.errors.append('Unexpected data transfer or origin')
            return route.abort()
        if target.path == '/api/hub/session' and req.method == 'GET':
            return route.fulfill(json={'authenticated': self.owner, 'userId': 'lab-fixture' if self.owner else None})
        if target.path == '/api/hub/state/' + APP and self.owner:
            if req.method == 'GET':
                return route.fulfill(json={'revision': 4, 'values': {}})
            if req.method == 'PUT':
                self.writes.append(req.post_data_json)
                return route.fulfill(json={'revision': 5, 'values': req.post_data_json['values']})
        if target.path.startswith('/api/') or req.method not in ['GET', 'HEAD']:
            self.errors.append('Unexpected request ' + target.path)
            return route.abort()
        return route.continue_()

    def loc(self, selector):
        return self.root.locator(selector)

    def activate(self, selector):
        control = self.loc(selector)
        control.tap() if self.touch else control.click()

    def choose(self, files, append=False):
        with self.page.expect_file_chooser() as pending:
            self.activate('#tr-add' if append else '#tr-load')
        chooser = pending.value
        assert chooser.is_multiple() == (not append)
        chooser.set_files(files)
        expect(self.loc('#tr-cancel')).to_be_hidden()
        assert self.loc('#tr-files').evaluate("input => input.files.length") == 0

    def capture(self, label):
        width, body = self.loc('body').evaluate('b => [b.ownerDocument.documentElement.scrollWidth,b.clientWidth]')
        assert width <= body + 1, (label, width, body)
        self.page.screenshot(path=OUT / (label + '.png'), animations='disabled', full_page=True)

    def download(self, selector, name):
        with self.page.expect_download() as pending:
            self.activate(selector)
        item = pending.value
        assert MARKER not in item.suggested_filename
        destination = OUT / name
        item.save_as(destination)
        return destination.read_text(encoding='utf-8')

    def close(self):
        state = self.loc('body').evaluate("""b => {
          const w=b.ownerDocument.defaultView;
          const read=store=>Array.from({length:store.length},(_,i)=>store.getItem(store.key(i)));
          return JSON.stringify([w.location.href,read(w.localStorage),read(w.sessionStorage)]);
        }""")
        snapshots = json.dumps(self.context.storage_state(indexed_db=True), ensure_ascii=False)
        assert MARKER not in state + snapshots + ''.join(self.events) + str(self.calls)
        assert not self.errors, self.errors
        self.context.close()


def simulation(lab):
    for scenario, correct in [('bugfix', 1), ('research', 0), ('speckit', 2)]:
        lab.loc('#scenario-select').select_option(scenario)
        lab.activate('#fault-toggle')
        lab.activate('#next-step-btn')
        expect(lab.loc('#flow-status')).to_have_text('已拦下')
        lab.loc('#choices button').nth(correct).click()
        lab.activate('#repair')
        expect(lab.loc('#flow-status')).to_have_text('已通过')
    lab.activate('[data-flow-node="0"]')
    lab.loc('#module-note-input').fill('T55 教学笔记')
    original = lab.download('#export-run', 'lesson.md')
    assert 'T55 教学笔记' in original
    handout = lab.download('#download-handout', 'handout.html')
    assert 'T55 教学笔记' not in handout
    lab.activate('#auto-play-btn')
    lab.loc('#tr-review').focus()
    lab.page.keyboard.press('Enter')
    expect(lab.loc('#auto-play-btn')).to_have_attribute('aria-pressed', 'false')
    lab.activate('#tr-teach')
    lab.activate('[data-flow-node="0"]')
    expect(lab.loc('#module-note-input')).to_have_value('T55 教学笔记')
    lab.activate('#tr-review')
    lab.choose([file(original.encode(), 'md')])
    expect(lab.loc('#tr-origin')).to_contain_text('无计时')
    expect(lab.loc('#tr-rows button')).to_have_count(5)
    expect(lab.loc('#tr-panel')).not_to_contain_text('T55 教学笔记')
    lab.activate('#tr-exports summary')
    lesson = lab.download('#tr-md', 'lesson-review.md')
    assert 'T55 教学笔记' not in lesson and '无计时' in lesson and ' ms' not in lesson
    lab.choose([file(payload())], append=True)
    expect(lab.loc('#tr-status')).to_contain_text('模拟步骤不能')
    expect(lab.loc('#tr-origin')).to_contain_text('无计时')
    lab.activate('#tr-clear')
    lab.activate('#tr-demo')


def compare(lab, width):
    lab.activate('#tr-review')
    expect(lab.loc('#tr-origin')).to_contain_text('合成示例')
    expect(lab.loc('#tr-delta')).to_contain_text('−580 ms')
    expect(lab.loc('#tr-detail')).to_contain_text('HTTP 503')
    assert lab.loc('body').evaluate('b=>b.ownerDocument.defaultView.scrollY') == 0
    expect(lab.loc('#toast')).to_be_hidden()
    lab.capture('sample-' + str(width))
    if width == 1320:
        lab.activate('#tr-exports summary')
        sample = lab.download('#tr-html', 'example-review.html')
        assert '合成示例' in sample and '−580 ms' in sample and 'HTTP 503' in sample
    lab.activate('#tr-filter')
    expect(lab.loc('#tr-rows button')).to_have_count(2)
    lab.activate('#tr-detail button')
    expect(lab.loc('#tr-detail h3')).to_contain_text('#1')
    expect(lab.loc('#tr-rows button')).to_have_count(7)
    lab.activate('#tr-side-b')
    lab.activate('#tr-filter')
    expect(lab.loc('#tr-rows button')).to_have_count(0)
    lab.activate('#tr-filter')
    lab.choose([file(payload())])
    expect(lab.loc('#tr-origin')).to_contain_text('本机导入')
    expect(lab.loc('#tr-side-b')).to_be_hidden()
    expect(lab.loc('#tr-detail')).to_contain_text('HTTP 503')
    expect(lab.loc('#tr-detail')).to_contain_text('251 / 0')
    expect(lab.loc('#tr-detail')).to_contain_text('1 μs → 2 μs')
    expect(lab.loc('#tr-side-a')).to_contain_text('1 失败 · 2 线索')
    lab.choose([file(payload(alt=True), 'jsonl')], append=True)
    expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
    expect(lab.loc('#tr-changes tr')).to_have_count(5)
    assert MARKER not in lab.loc('#tr-panel').evaluate("node => node.outerHTML")
    assert lab.loc('body').evaluate('b=>b.ownerDocument.defaultView.scrollY') == 0
    lab.capture('local-' + str(width))
    if width == 390:
        lab.page.locator('.hub-module-launcher').click()
        lab.page.locator('.hub-module-controls button').first.click()
        for n, theme in enumerate(['classic', 'night-harbor', 'kinetic', 'cozy']):
            lab.page.locator('.hub-theme-option button').nth(n).click()
            expect(lab.page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
            expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
            expect(lab.loc('#tr-detail')).to_contain_text('HTTP 503')
        lab.page.get_by_role('button', name='关闭外观设置', exact=True).click()
        if lab.page.locator('.hub-module-return').is_visible():
            lab.page.locator('#hub-module-tools .hub-module-tools-heading button').click()
    lab.activate('#tr-changes tr:nth-child(2) td:nth-child(3) button')
    expect(lab.loc('#tr-side-b')).to_have_attribute('aria-pressed', 'true')
    expect(lab.loc('#tr-detail')).to_contain_text('HTTP 200')
    lab.activate('#tr-changes tr:nth-child(2) td:nth-child(2) button')
    expect(lab.loc('#tr-detail')).to_contain_text('HTTP 503')
    lab.activate('#tr-names')
    expect(lab.loc('#tr-detail h3')).to_contain_text(MARKER)
    expect(lab.loc('#tr-panel img, #tr-panel script')).to_have_count(0)
    if width == 1320:
        for ext in ['md', 'html']:
            lab.activate('#tr-exports summary')
            report = lab.download('#tr-' + ext, 'team-review.' + ext)
            for hidden in [MARKER, TRACE, '0000000000000001', str(STAMP), '<img', '<script',
                           'https://', 'T55 教学笔记', 'example.invalid', '调用3']:
                assert hidden not in report, hidden
            for expected in ['本机导入', '−190 ms', 'HTTP 503', '251 / 0', '失败', '采样', '子项未覆盖']:
                assert expected in report, expected
    lab.activate('#tr-teach')
    assert MARKER not in lab.loc('#tr-panel').evaluate("node => node.outerHTML")
    lab.activate('#tr-review')
    expect(lab.loc('#tr-names')).not_to_be_checked()
    expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
    lab.activate('#tr-b')
    lab.loc('#tr-b').select_option('')
    expect(lab.loc('#tr-diff')).to_be_hidden()
    lab.choose([file(payload() + b'\n' + payload(alt=True, trace_id='9' * 32), 'ndjson')])
    expect(lab.loc('#tr-b option')).to_have_count(2)
    lab.loc('#tr-b').select_option('1')
    expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
    lab.loc('#tr-a').select_option('1')
    expect(lab.loc('#tr-side-b')).to_be_hidden()
    lab.loc('#tr-b').select_option('0')
    expect(lab.loc('#tr-delta')).to_contain_text('+190 ms')
    lab.activate('#tr-clear')
    expect(lab.loc('#tr-results')).to_be_hidden()
    assert MARKER not in lab.loc('#tr-panel').evaluate("node => node.outerHTML")
    lab.activate('#tr-demo')
    expect(lab.loc('#tr-origin')).to_contain_text('合成示例')
    assert not lab.writes


def faults(lab):
    lab.activate('#tr-review')
    lab.choose([file(payload()), file(payload(alt=True))])
    expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
    for files, error in [
        ([file(b'')], '空的'), ([file(b'\xff\xfe')], 'UTF-8'),
        ([file(b'[' * 64)], '结构过深'), ([file(b'{}')], 'resourceSpans'),
        ([file(payload()), file(b'bad')], '文件 2'),
        ([file(b'x' * (4194304 + 1))], '4 MiB'), ([file(payload(5001))], '5,000'),
        ([file(payload()), file(payload()), file(payload())], '最多选择 2'),
    ]:
        lab.choose(files)
        expect(lab.loc('#tr-status')).to_contain_text(error)
        expect(lab.loc('#tr-delta')).to_contain_text('−190 ms')
        assert MARKER not in lab.loc('#tr-status').inner_text()
    lab.choose([file(payload(5000)), file(payload(5000, True))])
    expect(lab.loc('#tr-rows button')).to_have_count(24)
    expect(lab.loc('#tr-changes tr')).to_have_count(24)
    lab.activate('#tr-pages button:last-of-type')
    expect(lab.loc('#tr-rows button').first).to_contain_text('#25')
    lab.activate('#tr-more button:last-of-type')
    expect(lab.loc('#tr-more')).to_contain_text('2 / 209')
    lab.activate('#tr-filter')
    expect(lab.loc('#tr-rows button')).to_have_count(2)
    expect(lab.loc('#tr-rows button').last).to_contain_text('#5000')
    lab.capture('large')
    lab.activate('#tr-clear')
    # Deliberately hold a real Worker script request for cancellation and replacement.
    waiting = []
    def hold(route):
        waiting.append(route)
    lab.context.route('**/trace-worker.js', hold)
    with lab.page.expect_file_chooser() as prompt:
        lab.activate('#tr-load')
    prompt.value.set_files([file(payload())])
    expect(lab.loc('#tr-cancel')).to_be_visible()
    lab.activate('#tr-cancel')
    expect(lab.loc('#tr-status')).to_contain_text('已取消')
    lab.context.unroute('**/trace-worker.js', hold)
    for paused in waiting:
        paused.abort()
    lab.choose([file(payload(alt=True))])
    expect(lab.loc('#tr-side-a')).to_contain_text('180 ms')
    lab.page.evaluate("() => { window.__worker = Worker; window.Worker = class {constructor(){throw Error('disabled')}} }")
    lab.choose([file(payload())])
    expect(lab.loc('#tr-status')).to_contain_text('Worker')
    expect(lab.loc('#tr-side-a')).to_contain_text('180 ms')
    lab.page.evaluate('() => { window.Worker = window.__worker }')
    lab.choose([file(payload())])
    expect(lab.loc('#tr-side-a')).to_contain_text('370 ms')
    lab.activate('#tr-names')
    lab.page.evaluate("dispatchEvent(new PageTransitionEvent('pagehide'))")
    expect(lab.loc('#tr-results')).to_be_hidden()
    assert MARKER not in lab.loc('#tr-panel').evaluate("node => node.outerHTML")


def saved_notes(lab):
    lab.activate('#tr-review')
    lab.choose([file(payload())])
    lab.activate('#tr-names')
    lab.activate('#tr-teach')
    lab.loc('#module-note-input').fill('T55 原有账号笔记')
    lab.activate('#save-note-btn')
    expect(lab.loc('#toast')).to_contain_text('同步')
    assert len(lab.writes) == 1 and lab.writes[0]['expectedRevision'] == 4
    values = lab.writes[0]['values']
    assert list(values) == [KEY]
    state = json.loads(values[KEY])
    assert set(state) == {'activeModuleId', 'traceIndex', 'mastered', 'scenario', 'notes'}
    assert 'T55 原有账号笔记' in state['notes'].values()
    assert MARKER not in str(lab.writes)
    lab.activate('#tr-review')
    expect(lab.loc('#tr-side-a')).to_contain_text('370 ms')
    expect(lab.loc('#tr-names')).not_to_be_checked()


def offline(browser):
    ctx = browser.new_context(viewport={'width': 1270, 'height': 820}, offline=True)
    requests = []
    ctx.on('request', lambda req: requests.append(req.url))
    page = ctx.new_page()
    page.goto((OUT / 'team-review.html').resolve().as_uri())
    expect(page.locator('h1')).to_have_text('Agent 运行复盘')
    expect(page.locator('table')).to_have_count(3)
    expect(page.locator('figure')).to_have_count(2)
    expect(page.locator('figure b')).to_have_count(10)
    expect(page.locator('figure [data-failed]')).to_have_count(1)
    bar_a = page.locator('figure').first.locator('b').first.bounding_box()['width']
    bar_b = page.locator('figure').last.locator('b').first.bounding_box()['width']
    assert bar_a > 100 and abs(bar_b / bar_a - 180 / 370) < .002
    expect(page.locator('script,iframe,img,form,a')).to_have_count(0)
    page.screenshot(path=OUT / 'offline-report.png', full_page=True)
    page.set_viewport_size({'width': 320, 'height': 680})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size({'width': 1100, 'height': 780})
    page.emulate_media(media='print')
    assert page.locator('header').evaluate('el=>getComputedStyle(el).backgroundColor') == 'rgb(255, 255, 255)'
    assert page.locator('h1').evaluate('el=>getComputedStyle(el).color') == 'rgb(0, 0, 0)'
    page.screenshot(path=OUT / 'print-style.png')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert all(path.startswith('file:') for path in requests), requests
    ctx.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('url', nargs='?', default='http://127.0.0.1:5173')
    args = parser.parse_args()
    assert urlsplit(args.url).hostname in ['localhost', '127.0.0.1', '::1'], 'Local test server required'
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--no-proxy-server'])
        print('Chrome', browser.version)
        for width in [1320, 390, 320]:
            lab = Lab(browser, args.url.rstrip('/'), width, embed=True)
            if width == 1320:
                simulation(lab)
            compare(lab, width)
            lab.close()
            print('PASS host', width, flush=True)
        for check in [faults, saved_notes]:
            lab = Lab(browser, args.url.rstrip('/'), 1320, owner=check == saved_notes)
            check(lab)
            lab.close()
            print('PASS', check.__name__, flush=True)
        offline(browser)
        browser.close()
        print('PASS offline report, outputs:', OUT)


if __name__ == '__main__':
    main()
