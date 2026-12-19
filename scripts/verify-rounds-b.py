"""Play two curated short rounds with touch or --desktop mouse input and check Web Audio."""
import argparse
import re

from playwright.sync_api import expect, sync_playwright


# Observe the normal audio graph. The analyser is a second output from each game
# gain and is never routed to speakers. No browser audio permissions are needed.
AUDIO = """
window.sound = {contexts: [], accents: 0, backing: 0, bass: 0};
const start = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function (...args) {
  start.apply(this,args);
  if (this.type === 'triangle' && this.frequency.value < 240) sound.bass++;
};
const connect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (target, ...args) {
  const result = connect.call(this, target, ...args);
  if (target === this.context.destination && this instanceof GainNode) {
    let monitor = sound.contexts.find(m => m.context === this.context);
    if (!monitor) {
      monitor = this.context.createAnalyser();
      sound.contexts.push(monitor);
    }
    connect.call(this, monitor);
  }
  return result;
};
const ramp = AudioParam.prototype.linearRampToValueAtTime;
AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
  if (value === .095) sound.accents++;
  if (value === .04 || value === .045) sound.backing++;
  return ramp.call(this, value, time);
};
window.inspectAudio = () => {
  const analyser = sound.contexts.at(-1);
  if (!analyser || analyser.context.state !== 'running') return false;
  const buffer = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buffer);
  const peak = Math.max(...buffer.map(Math.abs));
  return peak > .0001 && {peak, chime: sound.accents, music: sound.backing, bass:sound.bass};
};
"""


class Screen:
    def __init__(self, page, module, desktop):
        self.page = page
        self.cdp = None if desktop else page.context.new_cdp_session(page)
        self.game = page.locator(f'[data-short-game="{module}"]')
        self.canvas = self.game.locator('canvas[tabindex]')
        self.status = self.game.locator('header strong')
        self.score = self.game.locator('header b')
        self.retry = self.game.get_by_role('button', name='再玩一次')

    def pointer(self, kind, point=None):
        points = []
        if point:
            x, y = point
            box = self.canvas.bounding_box()
            points.append({'x': box['x'] + x * box['width'] / 360,
                           'y': box['y'] + y * box['height'] / 420})
        if self.cdp:
            event = {'down': 'touchStart', 'move': 'touchMove', 'up': 'touchEnd'}[kind]
            self.cdp.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})
        else:
            if points:
                self.page.mouse.move(**points[0])
            if kind == 'down':
                self.page.mouse.down()
            elif kind == 'up':
                self.page.mouse.up()

    def gesture(self, start, *path):
        self.pointer('down', start)
        for point in path:
            self.pointer('move', point)
        self.pointer('up')

    def replay(self):
        if not self.cdp:
            self.retry.click()
            return
        button = self.retry.bounding_box()
        center = {'x': button['x'] + button['width']/2, 'y': button['y'] + button['height']/2}
        self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [center]})
        self.page.wait_for_timeout(85)
        self.pointer('up')


def starfall(s, retry):
    # The highlighted four-cell loop is guaranteed in the opening board.
    s.gesture((99, 162), (153, 162), (153, 216), (99, 216), (99, 162))
    expect(s.status).to_contain_text('围圈救出')
    if retry:
        return
    for _ in range(8):
        if s.retry.is_visible():
            break
        # Classify cells by visible tile colour, excluding the creature art.
        board = s.canvas.evaluate("""canvas => {
          const ctx = canvas.getContext('2d');
          const {width: w, height: h} = canvas;
          const pixels = new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer);
          const colors = [0xffacefc7, 0xffc2dbff, 0xffffefb4, 0xffffd8e3];
          return Array.from({length:36}, (_,i) => {
            const counts = colors.map(() => 0);
            for(let y=0;y<44;y+=2) for(let x=0;x<44;x+=2) {
              const row = Math.floor((86+54*Math.floor(i/6)+y)*h/420);
              const col = Math.floor((23+54*(i%6)+x)*w/360);
              const color = colors.indexOf(pixels[row*w+col]);
              if(color!==-1) counts[color]++;
            }
            const best = Math.max(...counts);
            return best ? counts.indexOf(best) : -1;
          });
        }""")
        assert -1 not in board, board
        remaining = set(range(36))
        groups = []
        while remaining:
            group = [remaining.pop()]
            for cell in group:
                for adj in [cell - 6, cell + 6, cell - 1, cell + 1]:
                    if adj in remaining and abs(adj % 6 - cell % 6) <= 1 and board[adj] == board[cell]:
                        remaining.remove(adj)
                        group.append(adj)
            groups.append(group)
        best = max(groups, key=len)
        assert len(best) >= 3, board
        # Prefer a visible loop if it rescues more than the largest single tap.
        path = [best[0]]
        saved = len(best)
        for start in range(29):
            if start % 6 == 5:
                continue
            loop = [start,start+1,start+7,start+6,start]
            kind = board[start]
            if all(board[cell] == kind for cell in loop) and board.count(kind)>saved:
                path = loop
                saved = board.count(kind)
        s.gesture(*[(45+54*(i%6),108+54*(i//6)) for i in path])
    expect(s.status).to_have_text(re.compile(r'营救 (?:[4-9]\d|\d{3})/40'))


def letters(s, retry):
    if retry:
        s.gesture((60, 350), (60, 210))
        expect(s.status).to_contain_text('船体 2/3')
        return
    routes = [
        [(60, 350), (60, 280), (120, 280), (120, 140), (300, 140), (300, 70)],
        [(300, 70), (300, 140), (60, 140), (60, 70)],
        [(60, 70), (60, 140), (120, 140), (120, 280), (300, 280), (300, 350)],
    ]
    for i, route in enumerate(routes, 1):
        s.gesture(*route)
        expect(s.status).to_contain_text(f'送信 {i}/3 · 船体 3/3')
    expect(s.score).to_have_text('390 分')


GAMES = {
    'starfall-creature-isles': (starfall, '营救 0/40 · 剩 9 步'),
    'mistbound-letters': (letters, '送信 0/3 · 船体 3/3 · 从邮船起划'),
}


def verify(page, base, module, desktop):
    errors, saves = [], []
    page.on('console', lambda msg: print('HMR', module, msg.text, flush=True)
            if msg.text.startswith(('[vite] hot updated', '[vite] page reload')) else None)
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda r: saves.append(r.method)
            if f'/state/{module}' in r.url or f'/games/{module}/state' in r.url else None)
    page.add_init_script(AUDIO)
    play, initial = GAMES[module]
    page.goto(base+'/?space=play&app=' + module, wait_until='domcontentloaded')
    s = Screen(page, module, desktop)
    expect(s.canvas).to_be_visible(timeout=20000)
    expect(page.locator('.hub-game-back')).to_be_enabled(timeout=20000)
    expect(s.status).to_have_text(initial)
    expect(s.score).to_have_text('0 分')
    assert page.evaluate('sound.contexts.length') == 0
    box=s.canvas.bounding_box()
    size=page.viewport_size
    assert box and min(box['x'],box['y'])>=0 and box['x']+box['width']<=size['width']+1 and box['y']+box['height']<=size['height']+1, box
    s.game.evaluate("""section => {
      window.replays = 0;
      window.pointerTypes = new Set();
      window.playPointers = 0;
      section.addEventListener('pointerdown', event => {
        if (event.isTrusted && event.target.matches('canvas[tabindex]')) {
          window.pointerTypes.add(event.pointerType);
          window.playPointers++;
        }
      }, true);
      section.addEventListener('click', event => {
        if (event.target.closest('[role=status] button')) window.replays++;
      }, true);
    }""")
    play(s, False)
    expect(s.game.locator('h2')).to_have_text('挑战成功')
    assert not errors and not saves, (errors, saves)
    output = page.wait_for_function('() => sound.bass && sound.backing && inspectAudio()', timeout=3000).json_value()
    assert output['chime'] and output['music'], output
    print(module, s.status.inner_text(), s.score.inner_text(), output, flush=True)
    expect(s.game.locator('[role=status] p')).not_to_be_empty()
    assert page.evaluate('window.replays') == 0, 'Last move activated the replay button'
    s.replay()
    expect(s.status).to_have_text(initial)
    expect(s.score).to_have_text('0 分')
    expect(s.retry).to_have_count(0)
    assert page.evaluate('window.replays') == 1, 'Expected one deliberate replay click'
    play(s, True)
    again = page.wait_for_function('n => sound.backing > n && inspectAudio()',
                                   arg=output['music'], timeout=3000).json_value()
    assert again['chime'] > output['chime'] and again['bass'] > output['bass'], again
    assert page.evaluate('window.playPointers') >= 2
    assert page.evaluate('[...window.pointerTypes]') == ['mouse' if desktop else 'touch']
    assert page.evaluate("sound.contexts.length===2 && sound.contexts[0].context.state==='closed'")
    assert not errors and not saves, (errors, saves)
    print('  replay', s.status.inner_text(), again, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--desktop', action='store_true')
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('games', nargs='*', help='IDs, defaults to both short games')
    args = parser.parse_args()
    if not set(args.games).issubset(GAMES):
        parser.error('Use verify-rounds-a.py for direct or archived routes.')
    viewport = {'width': 1440, 'height': 960} if args.desktop else {'width': 390, 'height': 844}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
        print('Chrome', browser.version, viewport)
        for name in args.games or GAMES:
            tab = browser.new_page(viewport=viewport, has_touch=not args.desktop,
                                   is_mobile=not args.desktop, reduced_motion='reduce')
            verify(tab, args.base.rstrip('/'), name, args.desktop)
            tab.close()
        browser.close()
