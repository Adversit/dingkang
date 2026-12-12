"""Win T102–105 in Chrome with touch or mouse input, then restart and play again.

Run from the repo root after starting the dev server:
    python -X utf8 scripts/verify-rounds-a.py [--desktop] [http://127.0.0.1:5173] [game-id ...]
Requires Playwright for Python with clock support and installed Chrome.
"""
from argparse import ArgumentParser
from datetime import datetime, timezone
import re
import sys

from playwright.sync_api import expect, sync_playwright


# Observe the game's native audio scheduling. The bass uses triangle oscillators,
# and chimes have a higher peak gain than the melody or bass.
PROBES = """
window.boardPointers = [];
document.addEventListener('pointerdown', event => {
  if (event.target.matches('[data-short-game] canvas')) window.boardPointers.push(event.pointerType);
}, true);
const probe = window.roundAudio = {starts: 0, bass: 0, chimes: 0, contexts: []};
const start = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function (...args) {
  start.apply(this, args);
  if (!probe.contexts.includes(this.context)) probe.contexts.push(this.context);
  probe.starts++;
  if (this.type === 'triangle') probe.bass++;
};
const ramp = AudioParam.prototype.linearRampToValueAtTime;
AudioParam.prototype.linearRampToValueAtTime = function (...args) {
  const param = ramp.apply(this, args);
  if (args[0] > 0.09) probe.chimes++;
  return param;
};
"""


class Board:
    def __init__(self, page, game, desktop):
        self.page = page
        self.section = page.locator(f'[data-short-game="{game}"]')
        self.status = self.section.locator('header strong')
        self.score = self.section.locator('header b')
        self.canvas = self.section.locator('canvas')
        self.session = None if desktop else page.context.new_cdp_session(page)
        expect(page.locator('.hub-game-back')).to_be_enabled(timeout=20000)
        expect(self.status).not_to_be_empty(timeout=20000)
        expect(self.canvas).to_be_visible()
        expect(self.score).to_have_text('0 分')
        self.initial = self.status.inner_text()
        page.evaluate('document.fonts.ready')
        b = self.canvas.bounding_box()
        size = page.viewport_size
        assert b and min(b['x'], b['y']) >= 0, b
        assert b['x'] + b['width'] <= size['width'] + 1 and b['y'] + b['height'] <= size['height'] + 1, b
        assert page.evaluate('window.roundAudio.starts') == 0

    def color(self, x, y):
        return self.canvas.evaluate("""(canvas, [x,y]) => {
          const [r,g,b] = canvas.getContext('2d').getImageData(
            x*canvas.width/360, y*canvas.height/420, 1,1).data;
          return (r<<16) + (g<<8) + b;
        }""", [x, y])

    def pointer(self, action, x=0, y=0):
        b = self.canvas.bounding_box()
        px, py = b['x'] + b['width'] * x / 360, b['y'] + b['height'] * y / 420
        if self.session:
            event = {'down': 'touchStart', 'move': 'touchMove', 'up': 'touchEnd'}[action]
            points = [] if action == 'up' else [{'x': px, 'y': py}]
            self.session.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})
        elif action == 'up':
            self.page.mouse.up()
        else:
            self.page.mouse.move(px, py)
            if action == 'down':
                self.page.mouse.down()

    def tap(self, x, y):
        self.pointer('down', x, y)
        self.pointer('up')

    def pause_clock(self):
        future = self.page.evaluate('Date.now()') + 500
        self.page.clock.pause_at(datetime.fromtimestamp(future / 1000, timezone.utc))
        # Let the first animation frame establish its timestamp before input.
        self.page.clock.run_for(16)

    def audio(self, count):
        self.page.wait_for_function("""n => {
          const a = window.roundAudio;
          return a.contexts.length === n && a.contexts[n-1].state === 'running'
            && a.contexts[n-1].currentTime > 0 && a.bass >= n && a.chimes > 0;
        }""", arg=count, polling=30, timeout=2500)
        return self.page.evaluate("""() => {
          const {starts, bass, chimes, contexts} = window.roundAudio;
          return {starts, bass, chimes, states: contexts.map(c => c.state)};
        }""")


def campus(board, replay):
    def ride(cell):
        board.tap(48 + 66 * (cell % 5), 114 + 66 * (cell // 5))

    ride(21)
    expect(board.status).to_contain_text('余 19 步')
    if replay:
        return
    for cell in (16, 11, 12):
        ride(cell)
    expect(board.status).to_contain_text('已送 1/3')
    # Read the barrier under the second column and the active library door.
    left, right = ([11, 10, 5, 0], [7, 8, 3, 4]) if board.color(114, 191) == 0xB4926C else (
        [7, 6, 1, 0], [13, 14, 9, 4])
    first, second = (left, right) if board.color(48, 124) == 0xC74526 else (right, left)
    for cell in first + first[-2::-1] + [12] + second:
        ride(cell)
    expect(board.status).to_contain_text('已送 3/3 · 余 4 步')
    expect(board.score).to_have_text('340 分')


def market(board, replay):
    board.pointer('down', 180, 376)
    for turn in range(1 if replay else 8):
        # Pick the lowest orange fruit still above the basket on the live canvas.
        lane = board.canvas.evaluate("""canvas => {
          const {width:w, height:h} = canvas;
          const pixels = canvas.getContext('2d').getImageData(0,0,w,h).data;
          for (let y=305; y>55; y--) for (let x=52; x<=308; x+=64) {
            const p = 4*(Math.floor(y*h/420)*w+Math.floor(x*w/360));
            if (pixels[p]===255 && pixels[p+1]===123 && pixels[p+2]===33) return x;
          }
        }""")
        assert lane is not None, (turn, board.status.inner_text())
        board.pointer('move', lane, 376)
        for _ in range(20):
            board.page.clock.run_for(120)
            if f'还剩 {12 - turn} 趟' not in board.status.inner_text():
                break
        expect(board.status).to_contain_text(f'柿子 {turn + 1}/8')
    board.pointer('up')
    if not replay:
        expect(board.score).to_have_text('136 分')


def flight(board, replay):
    # Follow the course's nominal heights. Random ring offsets remain enabled.
    course = [164, 224, 282, 180, 124, 240, 168, 278, 222, 130]
    holding = False
    for _ in range(180):
        remaining = int(re.search(r'剩 (\d+) 环', board.status.inner_text())[1])
        if not remaining or (replay and remaining < 10):
            break
        # Follow the bird's dark blue pupil. It can disappear behind the front of a ring.
        eye = board.canvas.evaluate("""canvas => {
          const left = Math.floor(82 * canvas.width / 360);
          const width = Math.ceil(18 * canvas.width / 360);
          const px = canvas.getContext('2d').getImageData(left,0,width,canvas.height).data;
          let sum=0, count=0;
          for (let i=0; i<px.length; i+=4) {
            if (px[i]===34 && px[i+1]===62 && px[i+2]===101) {
              sum += Math.floor(i/(width*4)); count++;
            }
          }
          return count ? sum/count*420/canvas.height : null;
        }""")
        if eye is not None and (eye + 7 > course[10 - remaining]) != holding:
            holding = not holding
            board.pointer('down' if holding else 'up', 140, 320)
        board.page.clock.run_for(120)
    if holding:
        board.pointer('up')
    if replay:
        expect(board.status).to_contain_text('穿环 1 · 剩 9 环')
        return
    expect(board.status).to_have_text(re.compile(r'穿环 (?:[7-9]|10) · 剩 0 环'))


def flags(board, replay):
    def center(cell):
        return 52 + 64 * (cell % 5), 108 + 64 * (cell // 5)

    def find(color, dx, dy):
        for cell in range(25):
            x, y = center(cell)
            if board.color(x + dx, y + dy) == color:
                return cell
        raise AssertionError(f'No visible token {color:x}')

    pawn = find(0x47C5FC, -3, -8)
    goal = find(0xFFAE19, 0, -3)
    step = (12 - pawn) // 2
    push = goal - 12 - step
    board.tap(*center(pawn + step))
    expect(board.status).to_contain_text('剩 10 步')
    if replay:
        return
    board.tap(297, 32)
    expect(board.status).to_have_text(board.initial)
    expect(board.score).to_have_text('0 分')
    for moves, cell in enumerate((pawn + step, 12, 12 - push, 12 + step - push, 12 + step), start=1):
        board.tap(*center(cell))
        expect(board.status).to_contain_text(f'剩 {11 - moves} 步')
    expect(board.score).to_have_text('210 分')


GAMES = {'jlu-campus': campus, 'xilizhuang-koutou': market,
         'cloudrush-runner': flight, 'yourwar-battle-forge': flags}


def verify(browser, base, game, desktop):
    viewport = {'width': 1440, 'height': 960} if desktop else {'width': 390, 'height': 844}
    page = browser.new_page(viewport=viewport, has_touch=not desktop, is_mobile=not desktop)
    errors, saves = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)[:120]))
    page.on('request', lambda r: saves.append(r.method) if
            '/state/' + game in r.url or '/games/' + game + '/state' in r.url else None)
    page.add_init_script(PROBES)
    timed = GAMES[game] in (market, flight)
    if timed:
        page.clock.install()
    try:
        page.goto(f'{base}/?space=play&app={game}', wait_until='domcontentloaded')
        board = Board(page, game, desktop)
        if timed:
            board.pause_clock()
        GAMES[game](board, False)
        expect(board.section.get_by_role('heading', name='挑战成功')).to_be_visible()
        score = board.score.inner_text()
        result = board.section.locator('[role=status] p').inner_text()
        if timed:
            page.clock.resume()
        initial_audio = board.audio(1)
        replay = board.section.get_by_role('button', name='再玩一次')
        if desktop:
            replay.click()
        else:
            replay.tap()
        expect(board.section.get_by_role('heading', name='挑战成功')).to_have_count(0)
        expect(board.status).to_have_text(board.initial)
        expect(board.score).to_have_text('0 分')
        if timed:
            board.pause_clock()
        GAMES[game](board, True)
        if timed:
            page.clock.resume()
        replay_audio = board.audio(2)
        assert replay_audio['states'] == ['closed', 'running'], replay_audio
        assert replay_audio['bass'] > initial_audio['bass'], replay_audio
        assert replay_audio['chimes'] > initial_audio['chimes'], replay_audio
        pointers = page.evaluate('window.boardPointers')
        assert len(pointers) >= 2 and set(pointers) == {'mouse' if desktop else 'touch'}, pointers
        assert not errors and not saves, (errors, saves)
        print(game, pointers[0], len(pointers), score, result, initial_audio, replay_audio, 'PASS', flush=True)
    except Exception:
        print(game, 'FAIL', errors, saves, page.locator('[data-short-game]').all_inner_texts(),
              file=sys.stderr, flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--desktop', action='store_true', help='Use mouse controls at 1440x960')
    parser.add_argument('base', nargs='?', default='http://127.0.0.1:5173')
    parser.add_argument('games', nargs='*')
    options = parser.parse_args()
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome')
        print('Chrome', chrome.version, flush=True)
        for module in options.games or GAMES:
            verify(chrome, options.base.rstrip('/'), module, options.desktop)
        chrome.close()
