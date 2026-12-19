"""Compare the streamed HTML with the visible studio following hydration on a production build."""
from argparse import ArgumentParser
from html.parser import HTMLParser
from playwright.sync_api import sync_playwright, expect


class Studios(HTMLParser):
    def __init__(self, label):
        super().__init__()
        self.label = label
        self.matches = []

    def handle_starttag(self, tag, attrs):
        if tag == 'section' and dict(attrs).get('aria-label') == self.label:
            self.matches.append(dict(attrs))


def check(browser, base, path, label, values):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    response = page.goto(base + '/?space=play&demo=' + path, wait_until='domcontentloaded')
    assert response.ok, response.status
    html = Studios(label)
    html.feed(response.text())
    assert len(html.matches) == 1, html.matches
    studio = page.get_by_role('region', name=label, exact=True)
    canvas = studio.locator('canvas')
    if 'data-source' in values:
        expect(canvas).to_have_attribute('data-state', 'ready', timeout=30000)
    else:
        expect(canvas).to_have_attribute('data-light', 'studio', timeout=30000)
        expect(studio.get_by_role('button', name='带走作品')).to_be_enabled()
    expect(studio).to_have_count(1)
    for attr, value in values.items():
        assert html.matches[0][attr] == value, (attr, html.matches[0][attr], value)
        expect(studio).to_have_attribute(attr, value)
    assert not errors, errors
    print('PASS', path, values, flush=True)
    page.close()


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('base')
    args = parser.parse_args()
    cases = [
        ('astra&indigo=18911', 'Astra 万花琴', {'data-source': 'indigo'}),
        ('astra&lens=1.2.15.21.116.01234567', 'Astra 万花琴', {'data-source': 'film', 'data-film': '2'}),
        ('porcelain&shape=pear&glaze=jade', '音乐瓷', {'data-shape': 'pear', 'data-glaze': 'jade'}),
        ('porcelain&shape=pear&shape=bowl', '音乐瓷', {'data-shape': 'plum', 'data-glaze': 'midnight'}),
    ]
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        for case in cases:
            check(chrome, args.base.rstrip('/'), *case)
        chrome.close()
