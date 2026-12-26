"""Check the public card game in a fresh hub tab, or call earn(page) on a trip."""
import argparse
import json
import re
from itertools import permutations
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = 'xilizhuang-koutou'
SUIT = r'(柿子|锦鲤|麦穗|燕子)'


def frame(page):
    return page.frame_locator(f'iframe[data-module="{APP}"]')


def value(card, flower):
    suit, rank = card
    return rank + (4 if suit == flower else 0)


def plan(board):
    """Read the five public signs via their accessible labels."""
    signs = board.locator('.rail > div:visible')
    expect(signs).to_have_count(5)
    stalls = []
    for i, sign in enumerate(signs.all(), 1):
        label = sign.get_attribute('aria-label')
        match = re.fullmatch(f'第{i}摊，{SUIT}([123])分', label)
        assert match, label
        stalls.append((match[1], int(match[2])))
    assert sorted(p for _, p in stalls) == [1, 1, 2, 2, 3], stalls
    return stalls


def choose(board, remaining, player):
    """Allocate strong cards to valuable stalls, using only the active hand."""
    expect(board.locator('.prompt')).to_contain_text(player + ' · 同花加 4 点，点大得分')
    buttons = board.locator('[data-play]:visible')
    expect(buttons).to_have_count(len(remaining))
    cards = []
    for button in buttons.all():
        label = button.get_attribute('aria-label')
        match = re.fullmatch(SUIT + r'(2|4|6|8|10)，本摊(\d+)点', label)
        assert match, label
        card = (match[1], int(match[2]))
        total = value(card, remaining[0][0])
        assert total == int(match[3]), label
        expect(button.locator('span').last).to_have_text(f'{total}点')
        cards.append(card)
    assert len(set(rank for _, rank in cards)) == len(cards), cards

    def utility(order):
        return sum(min(12, value(card, flower)) * prize
                   for card, (flower, prize) in zip(order, remaining))

    selected = max(permutations(cards), key=utility)[0]
    buttons.nth(cards.index(selected)).tap()
    return selected


def match_game(page, pair, snap):
    board = frame(page).locator('.xt-cards')
    expect(board).to_be_visible(timeout=40000)
    expect(page).to_have_url(re.compile(r'[?&]map=cards(?:[&#]|$)'), timeout=15000)
    names = ['东家', '西家'] if pair else ['你', '电脑']
    if pair:
        board.locator('[data-mode]').tap()
    expect(board.locator('.hint')).to_have_text('同点各得分 · 五摊总分高者胜')
    scores = [0, 0]
    score_labels = board.locator('.seat > div > b')
    expect(score_labels).to_have_text(['0', '0'])
    stalls = plan(board)
    rounds = []
    for i, (flower, award) in enumerate(stalls):
        expect(board.locator('.prize')).to_contain_text(f'第 {i+1} / 5 摊')
        expect(board.locator('.sign b')).to_have_text(f'{flower}摊')
        expect(board.locator('.prize')).to_contain_text(f'本摊 {award} 分')
        first = i % 2 if pair else 0
        picked = {}
        if not pair:
            expect(board.locator('.seat').last.locator('.back')).to_be_visible()
        picked[first] = choose(board, stalls[i:], names[first] + '出牌' if pair else '点一张牌')
        if pair:
            second = 1 - first
            expect(board.locator('.prompt')).to_have_text('请把屏幕交给' + names[second])
            expect(board.locator('[data-play]:visible, .paper:visible')).to_have_count(0)
            expect(board.locator('.seat').nth(first).locator('.back')).to_be_visible()
            if i == 0:
                snap('handoff')
            board.get_by_role('button', name=names[second] + '看牌').tap()
            expect(board.locator('.seat .paper:visible')).to_have_count(0)
            picked[second] = choose(board, stalls[i:], names[second] + '出牌')

        # Only the public reveal is used to check each player's actual card.
        expect(board.locator('.seat .paper:visible')).to_have_count(2)
        values = []
        for seat_id, seat in enumerate(board.locator('.seat').all()):
            card = (seat.locator('.paper strong').inner_text(),
                    int(seat.locator('.paper b').first.inner_text()))
            if seat_id in picked:
                assert card == picked[seat_id], (card, picked[seat_id])
            points = value(card, flower)
            values.append(points)
            expect(seat.locator('span').last).to_have_text(
                (f'{card[1]} + 4 = ' if card[0] == flower else '') + f'{points} 点')
        for side in range(2):
            if values[side] == max(values):
                scores[side] += award
        expect(score_labels).to_have_text(list(map(str, scores)))
        rounds.append(dict(stall=flower, award=award, points=values, scores=scores.copy()))
        if i < 4:
            board.locator('[data-next]').tap()

    outcome = '两家平局' if scores[0] == scores[1] else names[scores.index(max(scores))] + '赢了'
    expect(board.locator('.result')).to_have_text(f'{outcome}　{scores[0]} ∶ {scores[1]}')
    snap('pair' if pair else 'solo')
    board.locator('[data-new]').tap()
    expect(score_labels).to_have_text(['0', '0'])
    expect(board.locator('[data-play]:visible')).to_have_count(5)
    expect(board.locator('.prize')).to_contain_text('第 1 / 5 摊')
    board.locator('[data-back]').tap()
    return dict(outcome=outcome, scores=scores, rounds=rounds)


def stamped(page, snap):
    table = frame(page).locator('.cr-table')
    expect(table).to_have_attribute('data-mode', 'sandbox', timeout=40000)
    expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
    expect(table.locator('.cr-alert')).to_be_hidden()
    expect(table).to_have_attribute('data-houses', re.compile(r'[1-9]\d*'))
    expect(table.locator('.cr-land')).to_be_visible()
    expect(page).to_have_url(re.compile(r'[?&]map=sandbox(?:[&#]|$)'), timeout=15000)
    table.locator('[data-cr=games]').tap()
    panel = table.locator('.cr-games')
    stamp = panel.locator('[data-visit=cards] em')
    expect(stamp).to_be_visible()
    expect(stamp).to_have_text('已盖印')
    snap('stamp')
    panel.locator('[data-cr=close]').tap()
    expect(panel).to_be_hidden()
    expect(table.locator('.cr-stage')).to_be_visible()


def earn(page: Page, *, snap=lambda name: None):
    """From a fresh solo deal in a touch-enabled hub page, return to the 3D map."""
    report = match_game(page, False, snap)
    stamped(page, snap)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/run-cards'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844},
                                is_mobile=True, has_touch=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))

        def snap(name):
            page.screenshot(path=args.out / f'{name}.png')

        try:
            page.goto(args.base.rstrip('/') + f'/?app={APP}&map=cards', wait_until='domcontentloaded')
            solo = earn(page, snap=snap)
            table = frame(page).locator('.cr-table')
            table.locator('[data-cr=games]').tap()
            table.locator('.cr-games [data-visit=cards]').tap()
            pair = match_game(page, True, snap)
            stamped(page, lambda name: snap('pair-' + name))
            snap('sandbox')
            assert not errors, errors
            report = dict(solo=solo, pair=pair, returned=page.url)
            (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2),
                                                  encoding='utf-8')
            print('solo', solo['scores'], 'pair', pair['scores'], 'stamp OK', page.url)
        except Exception:
            snap('failure')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    main()
