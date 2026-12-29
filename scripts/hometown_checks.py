"""Shared interaction for regressions that exercise the original fair."""
from playwright.sync_api import expect


def enter_fair(frame, *, flat=False):
    # Unsupported graphics devices land on the paper fair during boot. The
    # normal initial screen is the adventure, including for a returning player.
    scene = frame.locator('#bell[data-view=three]:visible')
    if flat:
        frame.locator('#bell[data-view=three]:visible, #hometown[data-view=flat]:visible').first.wait_for(timeout=45000)
        if not scene.is_visible():
            expect(frame.locator('#hometown[data-view=flat]')).to_be_visible()
            return
    expect(scene).to_be_visible(timeout=45000)
    expect(scene.locator('.bell-do')).not_to_be_empty()
    scene.locator('[data-bell=menu]').click()
    scene.locator('[data-bell=to-fair]').click()
    expect(frame.locator('#hometown[data-view]')).to_be_visible(timeout=30000)
    expect(scene).to_be_hidden()
