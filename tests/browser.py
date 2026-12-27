"""Run with python tests/browser.py and Playwright for Python + Chromium.

Check out TomTomYoung/tomtomyoung.github.io next to this repository or
set ALTCHAN_HOME to its checkout. Check out the seven PAGE_APPS next to
altchan-pages or point ALTCHAN_PROJECTS to their parent. A sibling D3 checkout
also enables the 3D preview and export-to-editor checks. All sites run locally.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import json
import wave
from playwright.sync_api import expect, sync_playwright


project = Path(__file__).resolve().parents[1]
PAGE_APPS = ('AIMusic', 'AIPaint', 'GeoMaster', 'p5geometry', 'calendar', 'multimodal', 'shoot')
projects = Path(os.environ.get('ALTCHAN_PROJECTS', project.parent)).expanduser().resolve()
missing = [name for name in PAGE_APPS if not (projects/name/'index.html').is_file()]
if missing:
    raise SystemExit('Missing Pages checkouts in ' + str(projects) + ': ' + ', '.join(missing))
d3 = project.parent / 'D3'
has_d3 = (d3 / 'index.html').is_file()
home = Path(os.environ.get('ALTCHAN_HOME', project.parent / 'tomtomyoung.github.io')).expanduser().resolve()
if not (home / 'index.html').is_file():
    raise SystemExit('Set ALTCHAN_HOME to a checkout of TomTomYoung/tomtomyoung.github.io')


class QuietHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Mirror the GitHub Pages project mount, including its static assets.
        mount = '/altchan-pages'
        name = path.split('/', 2)[1].partition('?')[0]
        if name in PAGE_APPS:
            self.directory = str(projects / name)
            path = path[len(name)+1:] or '/'
        elif path.partition('?')[0] == '/D3/':
            if not has_d3:
                self.directory = str(project)
                return super().translate_path('/missing-local-preview')
            self.directory = str(d3)
            path = '/index.html'
        elif path.startswith(mount + '/') or path.partition('?')[0] == mount:
            self.directory = str(project)
            path = path[len(mount):]
        else:
            self.directory = str(home)
        return super().translate_path(path)

    def log_message(self, *args):
        pass


http = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
origin = 'http://127.0.0.1:' + str(http.server_port) + '/'
project_url = origin + 'altchan-pages/'
Thread(target=http.serve_forever, daemon=True).start()


def legacy_links(page):
    for old, new in [
        ('', ''), ('#works', '#works'), ('#notes', 'notes/#notes'),
        ('about.html', 'about/'), ('privacy.html', 'privacy.html'),
        ('library.html', 'library/'), ('library.html#world', 'world/#world'),
        ('dictionary.html', 'dictionary/'), ('bbs.html', 'bbs/'),
    ]:
        page.goto(project_url + old, wait_until='commit')
        page.wait_for_url(origin + new)
        assert page.locator('h1').is_visible(), new
        if '#' in new:
            assert page.locator(':target').is_visible(), new


def migrated_apps(page):
    # Old bookmarks keep the example settings and anchor, including the modeler.
    for path in [name + '/' for name in PAGE_APPS] + ['AIPaint/modeler.html']:
        target = path + '?from=legacy&mode=1#example'
        page.goto(project_url + 'apps/' + target, wait_until='commit')
        page.wait_for_url(origin + target)
        assert page.locator('body').is_visible(), path


def drawing(page):
    page.goto(project_url + 'addition.html')
    source = page.locator('#commandInput')
    for index, knobs in enumerate([2, 1, 2, 1, 2, 4, 2, 2]):
        page.select_option('#example', str(index))
        page.click('#load')
        assert not page.locator('#status.error').count(), page.inner_text('#status')
        assert page.locator('#knobs input').count() == knobs, (index, page.inner_text('#knobs'))
        old = source.input_value()
        page.locator('#knobs input').first.press('ArrowRight')
        assert old != source.input_value()
        assert not page.locator('#status.error').count()
        page.click('#back')
        assert old == source.input_value()
        page.click('#forward')
        assert old != source.input_value()
    page.click('#play')
    page.wait_for_function("document.getElementById('time').textContent!=='0.0 秒'")
    page.locator('#knobs input').last.press('ArrowLeft')
    assert page.inner_text('#play') == '一時停止'
    page.click('#resetTime')
    assert page.inner_text('#time') == '0.0 秒'
    custom = 'r = 50 // [20,100,5]\ncircle(0, 0, r)'
    source.fill(custom)
    page.click('#run')
    assert page.locator('#knobs input').count() == 1
    with page.expect_download() as download:
        page.click('#exportSource')
    assert download.value.path().read_text() == custom
    page.click('#load')
    page.click('#back')
    assert source.input_value() == custom
    page.click('#forward')
    page.set_input_files('#sourceFile', download.value.path())
    page.wait_for_function("s=>document.querySelector('#commandInput').value===s", arg=custom)
    # Syntax and runtime failures must leave the last successful image intact.
    canvas = page.locator('#canvas')
    previous = canvas.evaluate('c=>c.toDataURL()')
    for invalid in ['circle(', 'circle(0, 0, -1)', 'plot("x", -1,1,"red",1,5100)']:
        source.fill(invalid)
        page.click('#run')
        assert page.locator('#status.error').count() == 1
        assert previous == canvas.evaluate('c=>c.toDataURL()')
    source.fill(custom)
    page.click('#run')
    page.set_input_files('#sourceFile', {'name':'bad.txt','mimeType':'text/plain','buffer':b'invalid()'})
    page.wait_for_selector('#status.error')
    assert source.input_value() == custom
    page.click('#zoomIn')
    assert page.inner_text('#scale') == '125%'
    page.click('#center')
    assert page.inner_text('#scale') == '100%'
    with page.expect_download() as png:
        page.click('#save')
    assert png.value.path().read_bytes()[:8] == b'\x89PNG\r\n\x1a\n'


def catalog(page):
    page.goto(origin)
    search = page.locator('[type=search]')
    for text, expected in [('さいころ', 'dice'), ('ｻｲｺﾛ', 'dice'), ('ナンプレ', 'suudoku'),
                           ('ｄ３ 素体', 'D3'), ('ドットエ', 'SimpleDotEditor')]:
        search.fill(text)
        assert page.locator('#repo-' + expected).is_visible()
    page.click('[data-filter="探索・物語"]')
    assert page.locator('.work:visible').count() == 0
    page.click('.clear')
    assert page.locator('.work:visible').count() == page.locator('.work').count()
    page.click('[data-filter="パズル・卓上"]')
    page.check('#filters [type=checkbox]')
    search.fill('数独')
    page.click('#repo-suudoku a[href="/altchan-pages/sudoku.html"]')
    page.go_back()
    assert search.input_value() == '数独'
    assert page.locator('.work:visible').count() == 1
    page.evaluate("location.hash='repo-SimpleDotEditor'")
    page.wait_for_selector('#repo-SimpleDotEditor')


def tools(page):
    for keyword, app in [('うるう年', 'calendar'), ('絵コンテ', 'multimodal'),
                         ('平行線','GeoMaster'), ('万華鏡','p5geometry')]:
        page.goto(origin)
        page.check('#filters [type=checkbox]')
        page.fill('[type=search]', keyword)
        card = page.locator('#repo-' + app)
        assert card.is_visible() and card.locator('a.source').count() == 1
        card.locator(f'.pair a.go[href="/{app}/"]').click()
        page.wait_for_url(origin + app + '/')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if app == 'calendar':
            page.fill('#yearInput', '2024')
            page.click('#export')
            assert '366日' in page.inner_text('#exportTitle')
        elif app == 'GeoMaster':
            page.click('#sample')
            assert page.inner_text('#object-count') == '8個'
        elif app == 'p5geometry':
            page.wait_for_selector('#total:text("114 図形")')
            page.select_option('#sample', '万華鏡')
            assert '55 図形' in page.inner_text('#total')
        else:
            page.click('[data-camera=reverse]')
            assert 'Hero on the right' in page.input_value('#promptRaw')
        page.go_back()
        assert page.input_value('[type=search]') == keyword


def station(page):
    root = 'https://tomtomyoung.github.io/Pinball6/?practice='
    page.goto(origin)
    page.fill('[type=search]', 'ピンボール 送電')
    card = page.locator('#repo-Pinball6')
    assert card.is_visible()
    assert card.get_by_text('打ち返し練習', exact=True).get_attribute('href') == root + 'combo&delay=90'
    card.locator('a[href="/altchan-pages/pinball.html"]').click()
    page.wait_for_selector('#shot [data-hit]')
    assert '45,000点' in page.inner_text('#shot [data-score]')
    page.tap('[data-tick="90"]')
    assert page.inner_text('[data-hit]') == '右の電極'
    assert '3,000点' in page.inner_text('[data-score]')
    page.tap('[data-tick="100"]')
    for _ in range(2):
        page.tap('[data-step="-1"]')
    assert page.input_value('#ts-delay') == '98'
    assert '40,000点' in page.inner_text('[data-score]')
    assert 'ボーナスなし' in page.inner_text('[data-coach]')
    page.tap('[data-tick="100"]')
    page.select_option('[name="boost"]', 'miss')
    assert '9,000点' in page.inner_text('[data-score]')
    page.select_option('[name="charge"]', '200000')
    page.select_option('[name="boost"]', 'hit')
    assert '329,000点' in page.inner_text('[data-score]')
    page.select_option('[name="route"]', 'bank')
    assert '202,000点' in page.inner_text('[data-score]')
    assert page.get_attribute('[data-open]', 'href') == root + 'bank&delay=100&boost=hit&charge=200000'
    page.tap('[data-replay]')
    assert page.locator('#ts-delay').is_disabled()
    page.tap('[data-replay]')
    assert page.locator('#ts-delay').is_enabled()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(origin + 'games/')
    assert page.get_by_text('打ち返し練習', exact=True).get_attribute('href') == root + 'combo&delay=90'
    page.goto(origin + 'experiments/')
    page.tap('a[href="/altchan-pages/pinball.html#shot"]')
    page.wait_for_selector('#shot [data-strike]')
    assert page.url.endswith('pinball.html#shot')
    original = page.viewport_size
    page.set_viewport_size({'width': 568, 'height': 320})
    board = page.locator('#shot .ts-board').bounding_box()
    strike = page.locator('#shot [data-strike]').bounding_box()
    assert strike['y'] + strike['height'] - board['y'] <= 320
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size(original)


def pinball(page):
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', 'ピンボール 発射方向')
    card = page.locator('#repo-Pinball')
    assert card.is_visible()
    root = 'https://tomtomyoung.github.io/Pinball/?'
    for query in ('table=classic', 'table=lab-prisms', 'table=action-giant', 'edit=1'):
        assert card.locator('a[href="'+root+query+'"]').count() == 1
    card.locator('a[href="/altchan-pages/flipper.html"]').click()
    page.tap('[data-tick="124"]')
    assert page.input_value('#timeline') == '124'
    assert '押下中' in page.locator('#totals > div').nth(0).inner_text()
    assert '押下中' not in page.locator('#totals > div').nth(1).inner_text()
    page.tap('#next')
    assert '押下中' in page.locator('#totals > div').nth(1).inner_text()
    page.tap('#prev')
    assert page.input_value('#timeline') == '124'
    page.tap('[data-run="2"]')
    assert page.locator('#balls circle:visible').count() == 3
    page.tap('[data-tick="319"]')
    assert '1,360点' in page.inner_text('#totals')
    assert page.locator('#pieces circle[fill="#53bb83"]').count() == 3
    page.tap('[data-tick="698"]')
    for points in ['110点', '1,610点', '100点']:
        assert points in page.inner_text('#totals')
    page.tap('#playback')
    page.wait_for_function("Number(document.querySelector('#timeline').value) < 100")
    page.wait_for_function("Number(document.querySelector('#timeline').value) > 1")
    page.tap('#playback')
    assert page.inner_text('#playback') == '再生'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def mines(page):
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', '旗 長押し')
    card = page.locator('#repo-Minesweeper')
    assert card.is_visible()
    root = 'https://tomtomyoung.github.io/Minesweeper/?mode='
    for mode in ['classic','simple','layered']:
        assert card.locator('a[href="'+root+mode+'"]').count()==1
    card.locator('a[href="/altchan-pages/mines.html"]').click()
    for pattern, solutions in [('111', [1]), ('121',[0,2]), ('1221',[1,2])]:
        page.tap('[data-pattern="'+pattern+'"]')
        assert page.locator('#flags button').count()==len(pattern)
        assert '正解' not in page.inner_text('#feedback')
        for index in solutions:
            page.locator('#flags button').nth(index).tap()
        assert page.locator('#numbers .match').count()==len(pattern)
        assert '正解' in page.inner_text('#feedback')
        page.tap('#explain')
        assert page.is_visible('#reason')
        page.tap('#clear')
        assert not page.is_visible('#reason')
        assert page.locator('#numbers .match').count()==0
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')


def shooting(page):
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', 'しゅーてぃんぐ 星環')
    card = page.locator('#repo-shoot')
    assert card.is_visible() and card.locator('a.source').count() == 1
    card.locator('h3 a').click()
    page.wait_for_url(origin + 'shoot/')
    page.tap('#start')
    page.wait_for_function('GAME_STATS.score > 0')
    page.tap('#pause')
    assert page.inner_text('#result') == '一時停止'
    page.go_back()
    page.click('#repo-shoot a[href="/altchan-pages/stg.html"]')
    # Deferred scripts populate the counters after the HTML elements exist.
    page.wait_for_load_state('domcontentloaded')
    assert page.inner_text('#old-count').startswith('3発')
    assert page.inner_text('#new-count').startswith('2発')
    assert '305、325' in page.inner_text('#report')
    page.click('#first')
    assert '公開版　305' in page.inner_text('#report')
    page.click('#next')
    page.click('#next')
    assert page.inner_text('#old-count').startswith('2発')
    assert page.inner_text('#new-count').startswith('1発')
    page.click('#prev')
    assert page.inner_text('#old-count').startswith('1発')
    for hp, score, power in [(2,0,0), (0,150,0), (0,1150,1)]:
        page.click('#contact')
        assert page.text_content('#reading') == f'耐久値　{hp}\n得点　{score}\n強化　{power}\n残機　3'
    page.click('#reset-hit')
    assert '耐久値　4' in page.text_content('#reading')
    page.click('a[href="/shoot/?route=lab"]')
    assert '衝突実験室' in page.inner_text('#routes [aria-pressed=true]')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def geometry(page):
    page.goto(project_url + 'geometry.html')
    assert page.locator('#motif circle').count()==24
    for radius,text in [('125','高さは 100'),('75','交点は1個'),('74','交点はありません')]:
        page.fill('#radius',radius)
        assert text in page.inner_text('#result')
    page.click('#radiusReset')
    assert '正三角形' in page.inner_text('#result')
    page.fill('#copies','12')
    assert page.locator('#motif circle').count()==12
    assert '330°' in page.inner_text('#turn')
    page.click('a[href*="sample=triangle"]')
    page.wait_for_selector('#object-count:text("8個")')
    page.select_option('#objects','0')
    page.click('#cross')
    assert page.inner_text('#object-count')=='9個'
    assert '-129.904' in page.inner_text('#info')
    page.go_back()
    page.click('article a[href="/p5geometry/"]')
    assert page.locator('#layers button[aria-pressed=true]').inner_text().startswith('青磁の花弁')


def workshops(page):
    for keyword,app,note in [('透明度','SimplePaint','layers'), ('対称差','wordSerial','word-sets')]:
        page.goto(origin)
        page.fill('[type=search]',keyword)
        page.click('#repo-' + app + ' a[href="/altchan-pages/' + note + '.html"]')
        assert page.locator('.workshop').is_visible()
    for op, expected in [('common',['白波港','月見坂','灯台岬']), ('added',['潮見橋','風待ち駅']),
                         ('lost',['汐見橋']), ('changed',['汐見橋','潮見橋','風待ち駅'])]:
        page.select_option('#compare',op)
        assert page.locator('#matches span').all_text_contents()==expected
    page.select_option('#compare','all')
    assert page.locator('#matches span').count()==6
    page.fill('#draftA','Ａ港\nA港\n白波港')
    with page.expect_download() as data:
        page.click('#saveA')
    assert json.loads(data.value.path().read_text())['items']==['A港','白波港']
    page.click('#reset')
    assert page.input_value('#compare')=='added'
    page.goto(project_url + 'layers.html')
    original=page.locator('#coast').evaluate('c=>c.toDataURL()')
    page.fill('#alpha','25')
    assert original!=page.locator('#coast').evaluate('c=>c.toDataURL()')
    page.locator('#visible input').first.uncheck()
    with page.expect_download() as data:
        page.click('#art')
    project=json.loads(data.value.path().read_text())
    assert data.value.suggested_filename=='cape.simplepaint'
    assert project['format']=='SimplePaint' and project['version']==2
    assert len(project['layers'])==4 and not project['layers'][0]['visible']
    assert project['layers'][3]['opacity']==.25
    page.click('#restore')
    assert original==page.locator('#coast').evaluate('c=>c.toDataURL()')


def errand(page):
    page.goto(origin)
    page.click('#repo-roadonden a[href="/altchan-pages/errand.html"]')
    page.wait_for_load_state('domcontentloaded')
    assert page.url == project_url + 'errand.html'
    assert page.locator('a.button[href="/roadonden/"]').count() == 1
    assert page.inner_text('#sign') == '営業中'
    assert page.inner_text('#mabel') == '未確認'
    page.click('[data-route="report"]')
    assert page.inner_text('#sign') == '閉店'
    assert page.inner_text('#mabel') == '確認済み'
    page.click('[data-event="received"]')
    assert page.inner_text('#position') == '201号室'
    assert page.inner_text('#parcel') == '野菜は届いた'
    assert page.inner_text('#nora') == '未確認'
    page.click('#forward')
    assert page.inner_text('#player') == '未確認'
    page.locator('#moment').press('ArrowRight')
    assert page.inner_text('#player') == page.inner_text('#nora') == '確認済み'
    assert page.inner_text('#mabel') == '未確認'
    page.click('[data-event="heard"]')
    assert page.inner_text('#position') == '食品店'
    assert page.inner_text('#sign') == '店じまい中'
    page.click('#back')
    assert page.inner_text('#sign') == '営業中'
    page.click('[data-event="return"]')
    page.click('#play')
    page.wait_for_function("document.querySelector('#sign').textContent === '閉店'")
    page.click('[data-route="silent"]')
    assert page.inner_text('#sign') == '営業中'
    assert page.inner_text('#meal') == '料理は完成'
    assert page.evaluate("Array.from(document.querySelectorAll('#errand img')).every(i => i.naturalWidth > 0)")
    for path in ['games/', 'experiments/', 'notes/']:
        page.goto(origin + path)
        assert page.locator('a[href^="/altchan-pages/errand.html"]').count() == 1


def kingdom(page):
    page.goto(origin)
    card = page.locator('#repo-kingdom')
    assert card.locator('a[href="/kingdom/"]').count() >= 1
    assert card.locator('a[href="/kingdom/?radius=24&nations=6"]').count() == 1
    assert card.locator('a[href="/altchan-pages/kingdom-guide.html"]').count() == 1
    card.locator('a[href="/altchan-pages/kingdom.html"]').click()
    page.wait_for_load_state('domcontentloaded')
    assert page.url == project_url + 'kingdom.html'
    assert page.locator('a.button[href="/kingdom/"]').count() == 1

    def verify(side, land, gold, culture, border, gain):
        root = page.locator('#' + side)
        assert root.locator('.area').inner_text() == f'{land}マス'
        assert root.locator('.budget').inner_text() == f'{gold} Gold'
        assert root.locator('.total').inner_text() == f'累計文化 {culture}'
        assert root.locator('.bank').inner_text() == f'次の拡張へ {border} / 10'
        assert root.locator('polygon.home').count() == 7
        assert root.locator('polygon.extension').count() == land - 7
        assert root.locator('path.added').count() == gain

    verify('produce', 7, 106, 6, 6, 0)
    verify('buy', 8, 26, 12, 2, 1)
    page.click('[data-turn="0"]')
    assert page.is_disabled('#previous')
    verify('buy', 7, 20, 0, 0, 0)
    verify('produce', 7, 100, 0, 0, 0)
    page.click('[data-turn="5"]')
    verify('produce', 8, 110, 10, 0, 1)
    verify('buy', 9, 30, 20, 0, 1)
    page.click('#previous')
    assert page.inner_text('#produce .construction') == '生産 16 / 20'
    page.locator('#round').press('ArrowRight')
    assert page.inner_text('#produce .construction') == '建設済み'
    page.click('#next')
    verify('produce', 8, 117, 14, 4, 0)
    page.click('[data-turn="12"]')
    assert page.is_disabled('#next')
    verify('buy', 11, 91, 49, 9, 0)
    verify('produce', 10, 160, 38, 8, 0)
    for path in ['games/', 'experiments/', 'notes/']:
        page.goto(origin + path)
        assert page.locator('a[href^="/altchan-pages/kingdom.html"]').count() == 1
    page.goto(project_url + 'city.html')
    page.click('a[href="kingdom.html"]')
    page.wait_for_selector('#kingdom')
    page.click('a[href="kingdom-atlas.html"]')
    page.wait_for_selector('#edition')
    assert page.locator('.entries li:visible').count() == 54
    page.select_option('#edition', 'main')
    assert page.locator('.entries li:visible').count() == 18
    assert page.locator('.badge:visible').count() == 0
    page.select_option('#edition', 'plus')
    assert page.locator('.entries li:visible').count() == 54
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.fill('#keywords', '工学　竜骨')
    assert page.locator('.entries li:visible').count() == 1
    assert '神殺しの大炉' in page.inner_text('.entries li:visible h3')
    page.click('[data-kind="city"]')
    assert page.is_visible('#empty')
    page.click('#clear')
    page.select_option('#edition', 'new')
    assert page.locator('.entries li:visible').count() == 36
    page.click('[data-kind="land"]')
    assert page.locator('.entries li:visible').count() == 12

    page.goto(project_url + 'kingdom-guide.html')
    page.wait_for_selector('#lookup')
    assert '475件中' in page.inner_text('#result')
    page.click('[data-search="アイテム"]')
    assert '28件中' in page.inner_text('#result')
    assert '耐久4' in page.inner_text('[data-name="徹甲矢筒"]')
    assert '攻撃魔法＋7' in page.inner_text('[data-name="星刻の骨笛"]')
    assert '宗教区' in page.inner_text('[data-name="巡礼の聖像"]')
    page.click('[data-search="宗教"]')
    assert '8件中' in page.inner_text('#result')
    assert '人心−1' in page.inner_text('[data-name="黄金律"]')
    assert '攻撃魔法＋4' in page.inner_text('[data-name="星霊教"]')
    page.click('#clear')
    page.fill('#keywords','狩猟犬')
    assert '視界4マス' in page.inner_text('[data-name="狩猟犬"]')
    page.click('[data-search="気候・水域"]')
    assert '7件中' in page.inner_text('#result')
    assert '金貨15' in page.inner_text('[data-name="橋"]')
    page.click('[data-search="海軍"]')
    assert '3件中' in page.inner_text('#result')
    for ship, cost in [('哨戒艇',104), ('弩砲艦',218), ('装甲艦',564)]:
        assert '科学'+str(cost) in page.inner_text('[data-name="'+ship+'"]')
    page.click('#clear')
    page.click('#expedition')
    assert '38件中' in page.inner_text('#result')
    page.click('[data-search="弩砲"]')
    assert '科学100' in page.inner_text('[data-name="弩砲"]')
    page.click('[data-name="弩砲"] a:text-is("工学")')
    assert '科学36' in page.inner_text('[data-name="工学"]')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def aipaint(page):
    app = origin + 'AIPaint/'
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', '夜番の猫')
    card = page.locator('#repo-AIPaint')
    assert card.is_visible()
    card.get_by_text('夜番の猫を編集', exact=True).click()
    page.wait_for_selector('#layers .layer')
    assert page.url == app + '?sample=cat'
    assert page.locator('#layers .layer').count() == 4
    assert page.inner_text('#active-name') == 'マフラー'
    assert page.evaluate("""() => {
        const box = document.querySelector('#canvas').getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.top > 0 && box.bottom <= innerHeight;
    }""")
    page.goto(origin)
    card.locator('a[href="/altchan-pages/scarf.html"]').click()
    page.wait_for_selector('#scarf')
    assert page.inner_text('#fill strong') == '19ドット'
    assert page.inner_text('#replace strong') == '28ドット'
    page.click('[data-patch="stripe"]')
    assert page.inner_text('#fill strong') == '2ドット'
    assert page.inner_text('#replace strong') == '8ドット'
    page.click('[data-patch="tip"]')
    page.click('[data-color="pink"]')
    assert page.inner_text('#fill strong') == '9ドット'
    assert page.inner_text('#replace strong') == '28ドット'
    page.click('#fill a')
    page.wait_for_selector('#layers .layer')
    assert page.url.startswith(app + '?sample=cat')
    assert page.input_value('#color') == '#f49ca6'
    count = """() => {
        const d=document.getElementById('canvas').getContext('2d').getImageData(0,0,40,40).data;
        let n=0;
        for (let i=0;i<d.length;i+=4)
            if (d[i]===244 && d[i+1]===156 && d[i+2]===166 && d[i+3]===255) n++;
        return n;
    }"""
    assert page.evaluate(count) == 9
    page.click('#undo')
    assert page.evaluate(count) == 0
    page.click('#redo')
    assert page.evaluate(count) == 9
    page.goto(origin + 'tools/')
    page.get_by_text('薬びんを編集', exact=True).click()
    page.wait_for_selector('#layers .layer')
    assert page.locator('#layers .layer').count() == 3
    page.click('#demo')
    expect(page.locator('#layers .layer')).to_have_count(2)
    page.goto(origin + 'tools/')
    page.locator('a[href="/AIPaint/modeler.html"]').click()
    page.wait_for_selector('#model-canvas')
    assert page.url == app + 'modeler.html'
    page.goto(app)
    page.wait_for_selector('#layers .layer')
    assert page.inner_text('#dimensions') == '128 × 128 px'
    assert page.locator('#layers .layer').count() == 1
    for path in ['tools/', 'experiments/', 'notes/']:
        page.goto(origin + path)
        assert page.locator('a[href^="/altchan-pages/scarf.html"]').count() == 1


def aimusic(page):
    app = origin + 'AIMusic/'
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', 'ベロシティ')
    card = page.locator('#repo-AIMusic')
    assert card.is_visible()
    assert card.get_by_text('作曲室を開く').get_attribute('href') == '/AIMusic/'
    card.locator('a[href="/AIMusic/nodes.html"]').click()
    expect(page.locator('#list .item')).to_have_count(60)
    page.go_back()
    card.locator('a[href="/altchan-pages/dynamics.html"]').click()
    page.wait_for_selector('#play-a:enabled')
    assert '弱打' in page.inner_text('#take-a') and '強打' in page.inner_text('#take-b')
    page.click('#play-a')
    page.wait_for_selector('#play-a.playing')
    page.click('#play-b')
    page.wait_for_selector('#play-b.playing')
    assert not page.locator('#play-a.playing').count()
    page.click('#stop')
    page.check('#match')
    assert page.inner_text('#take-a').split('RMS ')[1] == page.inner_text('#take-b').split('RMS ')[1]
    page.click('[data-strength="78"]')
    page.wait_for_selector('#play-b:enabled')
    assert '弱打' in page.inner_text('#take-b')
    page.click('#edit')
    page.wait_for_selector('#trackList > *', state='attached')
    assert page.url == app + '?demo=piano&velocity=78'
    assert not page.is_checked('#autosave')
    assert page.is_visible('#resources') and not page.is_visible('#published')
    assert page.evaluate("musicAgent.getProject().tracks[0].notes.every(n => n.velocity === 78)")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#listen')
    expect(page.locator('#listen')).to_contain_text('再生中')
    page.click('#stop')
    with page.expect_download(timeout=15000) as result:
        page.click('#saveWav')
    with wave.open(str(result.value.path()),'rb') as f:
        assert f.getnchannels() == 2 and f.getframerate() == 44100
        assert f.getnframes() > 4*44100 and any(f.readframes(44100))
    page.goto(origin + 'tools/')
    page.click('a[href="/AIMusic/"]')
    expect(page.locator('#trackList > *')).to_have_count(6)
    assert page.evaluate('musicAgent.getState().tracks') == 6
    for directory in ['notes/', 'experiments/']:
        page.goto(origin + directory)
        assert page.locator('a[href^="/altchan-pages/dynamics.html"]').count() == 1


def patrol(page):
    app = 'https://tomtomyoung.github.io/saw/'
    guided = app + '?case=night&guide=on'
    page.goto(origin)
    page.check('#filters [type=checkbox]')
    page.fill('[type=search]', '最後の当直')
    card = page.locator('#repo-saw')
    assert card.is_visible()
    assert card.get_by_text('道案内つき', exact=True).get_attribute('href') == guided
    assert card.get_by_text('自由探索', exact=True).get_attribute('href') == app
    card.get_by_text('巡回票の練習', exact=True).click()
    page.wait_for_selector('#patrol')
    page.tap('#hint')
    assert '00:02' in page.inner_text('#advice')
    page.tap('#tickets [data-id="desk"]')
    assert page.locator('#tickets [data-id="desk"]').is_disabled()
    page.tap('#undo')
    assert page.locator('#check').is_disabled()
    for key in ['desk', 'yard', 'post', 'shop']:
        page.tap('#tickets [data-id="'+key+'"]')
    page.tap('#check')
    assert '48分前' in page.inner_text('#feedback')
    assert not page.locator('#result').is_visible()
    page.tap('#reset')
    for number, keys, times in [
        (1, ['yard', 'post', 'shop', 'desk'], ['23:44','00:02','00:17','00:32']),
        (2, ['gate', 'hall', 'dock', 'shed'], ['23:39','23:55','00:11','00:18']),
        (3, ['roof', 'lift', 'cafe', 'stairs'], ['23:54','23:59','00:08','00:11']),
    ]:
        assert str(number)+' / 3' in page.inner_text('#round')
        for key in keys:
            page.tap('#tickets [data-id="'+key+'"]')
        page.tap('#check')
        assert '照合完了' in page.inner_text('#feedback')
        assert page.locator('#minutes time').all_text_contents() == times
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.tap('#next')
    assert '1 / 3' in page.inner_text('#round')
    assert page.get_by_text('道案内つきで始める', exact=True).get_attribute('href') == guided
    for d in ['games/', 'notes/', 'experiments/']:
        page.goto(origin+d)
        assert page.locator('a[href^="/altchan-pages/patrol.html"]').count() == 1


def mahjong(page):
    app = 'https://tomtomyoung.github.io/Mahjong6/?practice='
    page.goto(origin)
    page.fill('[type=search]', 'オーラス')
    card = page.locator('#repo-Mahjong6')
    assert card.is_visible()
    assert card.get_by_text('南四局の練習', exact=True).get_attribute('href') == app + 'high&reach=0'
    card.get_by_text('点数と順位', exact=True).click()
    page.wait_for_selector('#mahjong-lab')
    for tile, reach, value, diff, direct_diff in [
        ('5', False, '3,900', '1,600点届かず', '2,300点差で逆転'),
        ('5', True, '7,700', '2,200点差で逆転', '9,900点差で逆転'),
        ('2', False, '1,000', '4,500点届かず', '3,500点届かず'),
        ('2', True, '2,000', '3,500点届かず', '1,500点届かず'),
    ]:
        page.select_option('#tile', tile)
        page.set_checked('#reach', reach)
        page.select_option('#loser', '0')
        for direct, expected in [(False, diff), (True, direct_diff)]:
            if direct:
                page.tap('#swap')
            variant = ('high' if tile == '5' else 'low') + ('-direct' if direct else '')
            assert page.get_attribute('#play-hand', 'href') == app + variant + '&reach=' + str(int(reach))
            score = page.inner_text('#score-out')
            assert value + '点のロン' in score and expected in score, score
            assert ('三色同順' in page.inner_text('#roles')) == (tile == '5')
            assert page.locator('.mj-win').text_content() == ('五索' if tile == '5' else '二索')
            assert page.locator('.mj-seat .mj-loss').count() == 1
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(origin + 'games/')
    assert page.get_by_text('南四局の練習', exact=True).get_attribute('href') == app + 'high&reach=0'


def books(page):
    route = '/altchan-pages/books.html'
    page.goto(origin)
    page.locator('#repo-GAMEBOOK a[href="' + route + '"]').click()
    page.wait_for_selector('#sample')
    assert page.locator('#pick option').count() == 43
    assert page.locator('#story-name').text_content() == '潮の下の郵便局'
    assert page.locator('#distances li').all_text_contents() == ['4手', '6手', '8手', '8手']
    page.click('#prev-book')
    assert page.locator('#pick').input_value() == 'M03'
    page.click('#next-book')
    assert page.locator('#pick').input_value() == 'GB01'
    page.select_option('#length', 'medium')
    assert page.locator('#pick option').count() == 3
    page.select_option('#pick', 'M02')
    assert page.locator('#start').get_attribute('href') == '/GAMEBOOK/?book=M02'
    assert page.locator('#distances li').all_text_contents() == ['257手'] * 3 + ['258手']
    page.click('#draw')
    assert page.locator('#pick').input_value() in ('M01', 'M03')
    page.fill('#query', '郵便局')
    assert page.locator('#empty').is_visible() and not page.locator('#start').is_visible()
    page.click('#reset')
    page.fill('#query', 'ＧＢ２３　影')
    assert page.locator('#pick').input_value() == 'GB23'
    assert page.locator('#draw').is_disabled()
    assert page.locator('#opening').text_content().startswith('窓の内側')
    page.goto(project_url + 'books.html?book=GB23')
    page.wait_for_selector('#sample')
    assert page.locator('#pick').input_value() == 'GB23'
    page.select_option('#length', 'quick')
    assert 1 < page.locator('#pick option').count() < 40
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(origin + 'games/')
    assert page.locator('#guide-GAMEBOOK a[href="' + route + '"]').count() == 1
    page.goto(origin + 'notes/')
    assert page.locator('a[href="' + route + '"]').count() == 1


def selection(page):
    page.goto(origin + '#repo-vector')
    page.click('#repo-vector a[href$="#selection-lab"]')
    page.wait_for_url(project_url + 'selection.html#selection-lab')
    art = page.locator('.hit-art svg')
    art.wait_for()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.locator('#selection-lab a[href="/vector/?example=selection"]').count() == 1

    def selected(name):
        page.wait_for_function("name => document.querySelector('#hit-result').textContent === name", arg=name)

    # The corner is inside the source rectangle, outside the clipped disk.
    for key, name in [('hole','青い帯'), ('shadow','封筒'), ('corner','選択なし')]:
        page.tap('[data-try="' + key + '"]')
        selected(name)
    page.press('#hit-radius', 'End')
    selected('海')
    page.press('#hit-radius', 'Home')
    selected('選択なし')
    page.click('[data-try="half"]')
    selected('選択なし')
    page.select_option('#hit-match', 'touch')
    selected('海')
    page.select_option('#hit-match', 'contain')
    selected('選択なし')

    def xy(x, y):
        box = art.bounding_box()
        return (box['x'] + x * box['width'] / 600, box['y'] + y * box['height'] / 200)

    def drag(shape, *points):
        page.select_option('#hit-shape', shape)
        page.mouse.move(*xy(*points[0]))
        page.mouse.down()
        for end in points[1:]:
            page.mouse.move(*xy(*end), steps=4)
        page.mouse.up()

    page.touchscreen.tap(*xy(100, 100))
    selected('青い帯')
    page.mouse.click(*xy(490, 154))
    selected('封筒')
    drag('rectangle', (411, 30), (565, 148))
    selected('選択なし')
    drag('rectangle', (411, 30), (585, 175))
    selected('封筒')
    drag('circle', (300, 100), (380, 100))
    selected('海')
    drag('line', (3, 100), (594, 100))
    selected('青い帯・浮き輪・海・封筒')
    assert page.is_disabled('#hit-match')
    drag('lasso', (20, 20), (180, 20), (180, 180), (20, 180), (20, 20))
    selected('浮き輪')
    assert page.input_value('#hit-match') == 'contain'
    page.mouse.move(*xy(230, 20))
    page.mouse.down()
    page.mouse.move(*xy(390, 180))
    page.keyboard.press('Escape')
    page.mouse.up()
    selected('浮き輪')
    page.click('#hit-clear')
    assert page.input_value('#hit-radius') == '6' and page.input_value('#hit-shape') == 'rectangle'
    with page.expect_download() as svg:
        page.click('#hit-download')
    markup = svg.value.path().read_text()
    assert '<mask ' in markup and '<clipPath ' in markup and '<filter ' in markup and '<canvas' not in markup


def camera(page):
    page.goto(origin + '#repo-D3')
    page.click('#repo-D3 a[href$="#camera-lab"]')
    page.wait_for_url(project_url + 'camera.html#camera-lab')
    page.wait_for_selector('#lens-angle')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if has_d3:
        page.wait_for_selector('.lens-view iframe.ready', timeout=15000)
        assert page.frame_locator('.lens-view iframe').locator('#viewport').is_visible()
    assert page.locator('.lens-hand').evaluate("e=>getComputedStyle(e).backgroundColor") == 'rgba(0, 0, 0, 0)'
    for angle, distance, hand in [('30', '373.2 cm', '69.3 px'), ('90', '100 cm', '120 px'),
                                  ('ortho', '平行投影', '60 px')]:
        page.tap('[data-angle="' + angle + '"]')
        assert page.inner_text('#lens-distance') == distance
        assert page.inner_text('#face-px') == '60 px'
        assert page.inner_text('#hand-px') == hand
    assert page.is_disabled('#lens-angle')
    assert page.inner_text('#lens-factor') == '1.00 倍'
    assert 'ortho=1' in page.get_attribute('#lens-edit', 'href')
    page.click('[data-angle="60"]')
    page.press('#lens-angle', 'End')
    page.press('#lens-height', 'Home')
    assert page.inner_text('#lens-distance') == '80 cm'
    assert page.inner_text('#hand-px') == '200 px'
    assert page.inner_text('#face-px') == '75 px'
    assert page.get_attribute('#lens-edit','href') == '/D3/?example=reach&fov=90&span=160&ortho=0'
    page.click('#lens-reset')
    assert page.input_value('#lens-angle') == '60' and page.input_value('#lens-height') == '200'
    if has_d3:
        page.click('[data-angle="30"]')
        page.click('#lens-edit')
        page.wait_for_selector('#viewport', timeout=15000)
        if page.viewport_size['width'] < 600:
            page.click('[data-do="right"]', timeout=15000)
        page.wait_for_selector('#camera-size', timeout=15000)
        assert '373.2 cm' in page.inner_text('#camera-size')
        assert page.input_value('#frame') == '4:3'


def gate(page):
    page.goto(origin+'#repo-adv')
    page.click('#repo-adv a[href$="#gate-practice"]')
    page.wait_for_url(project_url + 'gate.html#gate-practice')
    page.wait_for_selector('#gate-position')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    board=page.locator('.gate-board')
    def position(x,y,d,steps):
        assert page.inner_text('#gate-position').split()==[f'（{x},',f'{y}）',d+'向き']
        assert page.inner_text('#gate-steps')==f'{steps} 歩'
    def tap(command):
        page.tap('[data-step="'+command+'"]')
    def key(k,n=1):
        for _ in range(n):
            board.press(k)
    position(1,1,'東',0)
    tap('right')
    tap('forward')
    position(1,2,'南',1)
    page.check('#gate-hints')
    assert '後退' in page.inner_text('#gate-tip')
    page.click('#gate-undo')
    position(1,1,'南',0)
    key('ArrowLeft')
    key('ArrowUp',7)
    position(8,1,'東',7)
    key('ArrowLeft')
    key('Enter')
    assert '消えた松明' in page.inner_text('#gate-news')
    key('ArrowRight')
    key('ArrowUp')
    assert '老灯番' in page.inner_text('#gate-goal')
    key('ArrowUp',4)
    key('ArrowRight')
    key('ArrowUp',2)
    position(13,3,'南',14)
    key('ArrowDown',2)
    key('ArrowRight')
    key('ArrowUp',12)
    position(1,1,'西',28)
    assert '練習完了' in page.inner_text('#gate-goal')
    assert page.is_disabled('[data-step="forward"]')
    page.click('#gate-undo')
    position(2,1,'西',27)
    page.select_option('#gate-start','corner')
    position(13,1,'東',0)
    tap('forward')
    position(13,1,'東',0)
    assert '壁' in page.inner_text('#gate-news')
    page.select_option('#gate-start','return')
    tap('forward')
    tap('forward')
    assert '入口の灯' in page.inner_text('#gate-goal')
    page.click('#gate-reset')
    position(13,3,'南',0)
    assert page.is_disabled('#gate-undo')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors = []
    for width in (375, 1280):
        page = browser.new_page(viewport={'width': width, 'height':800}, has_touch=True, locale='ja-JP')
        page.set_default_timeout(4000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        # Keep this check local. No visitor counter or message board requests.
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
        legacy_links(page)
        migrated_apps(page)
        drawing(page)
        catalog(page)
        selection(page)
        camera(page)
        gate(page)
        tools(page)
        mines(page)
        errand(page)
        kingdom(page)
        patrol(page)
        mahjong(page)
        books(page)
        aimusic(page)
        aipaint(page)
        station(page)
        pinball(page)
        shooting(page)
        geometry(page)
        workshops(page)
        for name in ['index', 'addition', 'pixels', 'sudoku', 'privacy', 'geometry', 'word-sets', 'layers', 'stg', 'mines', 'flipper', 'errand', 'kingdom', 'scarf', 'dynamics', 'patrol']:
            base = origin if name in ('index', 'privacy') else project_url
            response = page.goto(base + name + '.html')
            assert response.ok, response.url
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, width)
        print('Drawing, catalog, layout OK', width)
        page.close()
    browser.close()
    assert not errors, errors
http.shutdown()
