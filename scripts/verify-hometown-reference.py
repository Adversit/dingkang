"""Verify public Maps handoffs. Intercept outbound requests before any external traffic."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl
from math import cos, pi
import argparse
import json
from playwright.sync_api import expect, sync_playwright

DATA = Path(__file__).resolve().parents[1] / 'public/apps/xilizhuang-koutou/data'
roads = json.loads((DATA / 'roads.json').read_text('utf8'))
nodes = {i: (x,y) for i,x,y in roads['nodes']}
lon, lat = roads['origin']


def check(link, x, z, layer, zoom=None):
    expect(link).to_be_visible()
    assert link.get_attribute('target') == '_blank'
    assert {'noopener','noreferrer'} <= set(link.get_attribute('rel').split())
    href = link.get_attribute('href')
    request = urlsplit(href)
    assert request[:3] == ('https','www.google.com','/maps/@')
    assert not request.fragment
    pairs = parse_qsl(request.query, keep_blank_values=True)
    query = dict(pairs)
    assert len(pairs) == 5 and set(query) == {'api','map_action','center','basemap','zoom'}
    assert query['api'] == '1' and query['map_action'] == 'map' and query['basemap'] == layer
    if zoom:
        assert int(query['zoom']) == zoom
    a, b = map(float,query['center'].split(','))
    assert abs((lat-a)*111320-z) < .02 and abs((b-lon)*111320*cos(lat*pi/180)-x) < .02, (href,x,z)
    return href


def visit(browser, args, w, h):
    phone = w < 900
    name = str(w)
    context = browser.new_context(viewport={'width':w,'height':h}, is_mobile=phone, has_touch=phone,
                                  reduced_motion='reduce',device_scale_factor=1)
    blocked = []
    errors = []
    def outbound(route):
        blocked.append(route.request.url)
        route.fulfill(status=200, body='<html lang="en"><title>Outbound URL captured</title></html>', content_type='text/html')
    context.route('https://www.google.com/**',outbound)
    context.route('https://earth.google.com/**',outbound)
    page = context.new_page()
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(20000)
    base = args.url.rstrip('/')+'/apps/xilizhuang-koutou/'
    click = lambda target: target.tap() if phone else target.click()
    page.goto(base+'index.html?map=village&owner=synthetic#ignored',wait_until='domcontentloaded')
    geo = page.locator('#geo')
    pop = geo.locator('.geo-info')
    menu = pop.get_by_label('对照位置')
    land = pop.locator('[data-google="satellite"]')
    relief = pop.locator('[data-google="terrain"]')
    earth = pop.locator('[data-earth]')
    def globe(x,z,distance):
        expect(earth).to_be_visible()
        assert 'noreferrer' in earth.get_attribute('rel') and earth.get_attribute('target')=='_blank'
        href = earth.get_attribute('href')
        a = lat-z/111320
        b = lon+x/(111320*cos(lat*pi/180))
        assert href == f'https://earth.google.com/web/@{a:.7f},{b:.7f},0a,{distance}d,35y,0h,0t,0r', href
    def inspect():
        click(geo.locator('.geo-meta [data-geo=info]'))
        expect(pop).to_be_visible()
        assert pop.evaluate('el=>el.scrollTop===0 && el.scrollWidth<=el.clientWidth')
        assert menu.input_value()=='camera'
        x,z = [float(geo.get_attribute('data-'+key)) for key in ('x','z')]
        check(land,x,z,'satellite')
        check(relief,x,z,'terrain')
    def snap(k):
        page.screenshot(path=args.out/(name+'-'+k+'.png'))
    try:
        expect(geo).to_have_attribute('data-view','three',timeout=45000)
        page.wait_for_function("document.querySelector('#geo').dataset.x !== undefined")
        inspect()
        snap('open')
        expect(menu.locator('option')).to_have_count(23)
        for key in ('village','town'):
            menu.select_option(key)
            check(land,*roads['places'][key]['xy'],'satellite',18)
            globe(*roads['places'][key]['xy'],1500 if key=='village' else 2200)
        for n, i in ((0,0),(8,57),(18,126)):
            menu.select_option(str(n))
            x,z = nodes[roads['route'][i]]
            href = check(land,x,z,'satellite',18)
            check(relief,x,z,'terrain',14)
            globe(x,z,740)
            assert pop.locator('.geo-sample-main').get_attribute('d')
            if n==8:
                snap('junction')
                assert blocked == []
                with context.expect_page() as tab:
                    click(land)
                tab.value.wait_for_load_state('domcontentloaded')
                assert blocked == [href]
                assert not tab.value.evaluate('Boolean(opener)')
                tab.value.close()
                page.bring_to_front()
                click(pop.locator('[data-geo=locate]'))
                page.wait_for_function("([x,z])=>{const d=document.querySelector('#geo').dataset;return +d.x===x && +d.z===z}",arg=[x,z])
                snap('street')
                inspect()
        page.keyboard.press('Escape')
        click(geo.locator('[data-geo=mode]'))
        expect(geo).to_have_attribute('data-view','flat')
        page.locator('.geo-stage').focus()
        page.keyboard.press('ArrowRight')
        page.wait_for_function("document.querySelector('#geo').dataset.view==='flat' && Number(document.querySelector('#geo').dataset.x)!=="+str(nodes[roads['route'][57]][0]))
        inspect()
        menu.select_option('along')
        check(land,*nodes[roads['route'][57]],'satellite',18)
        page.keyboard.press('Escape')
        click(geo.locator('[data-geo=exit]'))
        expect(geo).to_be_hidden()
        page.goto(base+'compare.html', wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#stage').dataset.view",timeout=45000)
        click(page.locator('#plus'))
        page.locator('#stage').focus()
        page.keyboard.press('ArrowRight')
        page.wait_for_function('Number(document.querySelector("#stage").dataset.view.split(" ")[5])!==0')
        click(page.locator('#papers'))
        expect(page.locator('#credits')).to_be_visible()
        snap('model')
        state = page.locator('#stage').get_attribute('data-view').split()
        for key,x,z in (('village',0,0),('town',3900,-1230)):
            href = page.locator('[data-satellite="'+key+'"]')
            # Compare using the published, rounded camera offset in the GLB inspector.
            a,b = map(float,dict(parse_qsl(urlsplit(href.get_attribute('href')).query))['center'].split(','))
            xx,zz = (b-lon)*111320*cos(lat*pi/180),(lat-a)*111320
            assert abs(xx-x-int(state[5])) < .52 and abs(zz-z-int(state[6])) < .52
            check(href,xx,zz,'satellite')
        assert len(blocked)==1 and not errors, errors
        print('PASS',w,h,'public camera, nodes 0/57/126, popup isolated, 2D, GLB centers',flush=True)
    except Exception:
        print('ERRORS',errors,flush=True)
        snap('failed')
        raise
    finally:
        context.close()


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('url')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/reference'))
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        for size in ((320,568),(1360,816),(390,844),(812,375)):
            visit(browser,args,*size)
        browser.close()
