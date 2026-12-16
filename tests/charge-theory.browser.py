"""Focused browser checks for the V2 article, links and embedded experiment.

Run with python tests/charge-theory.browser.py and Playwright + Chromium.
The article is also checked with JavaScript disabled: equations are native
MathML generated at build time, so they must remain readable without scripts.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import re
from playwright.sync_api import sync_playwright


project = Path(__file__).resolve().parents[1]
home = project.parent / 'tomtomyoung.github.io'


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        mount = '/altchan-pages'
        if path.startswith(mount + '/'):
            self.directory = str(project)
            path = path[len(mount):]
        else:
            self.directory = str(home)
        return super().translate_path(path)

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
url = origin + '/altchan-pages/'
source = (project / 'docs/charge-theory-v2.md').read_text()
source_sections = len(re.findall(r'^## ', source, re.MULTILINE))


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for viewport in [{'width': 1280, 'height': 900}, {'width': 390, 'height': 844}]:
        context = browser.new_context(viewport=viewport)
        page = context.new_page()
        errors = []
        failures = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: failures.append(response.url)
                if response.status >= 400 and response.url.startswith(origin) else None)
        page.goto(url + 'charge-theory-v2.html', wait_until='networkidle')
        assert page.locator('h1').count() == 1
        assert page.locator('.theory-copy > h2').count() == source_sections
        assert page.locator('.theory-copy math').count() > 20
        assert page.locator('.katex-error').count() == 0
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), viewport
        targets = page.locator('#toc a').evaluate_all('(links) => links.map(a => a.hash.slice(1))')
        for target in targets:
            assert page.locator('[id="' + target + '"]').count() == 1, target
        # The final equation in a long document must still render after scroll.
        page.locator('.theory-copy math').last.scroll_into_view_if_needed()
        assert page.locator('.theory-copy math').last.bounding_box()['height'] > 0
        frame_element = page.locator('.charge-lab-frame')
        frame_element.scroll_into_view_if_needed()
        frame = frame_element.element_handle().content_frame()
        frame.wait_for_load_state('networkidle')
        assert frame.locator('body').inner_text().strip()
        assert frame.evaluate('document.documentElement.scrollWidth <= innerWidth'), viewport
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), viewport
        for name in ['dict-pinball-01.html', 'dict-pinball-02.html', 'dict-pinball-04.html']:
            page.goto(url + name, wait_until='networkidle')
            links = page.locator('a[href^="charge-theory-v2.html"]').evaluate_all(
                '(links) => links.map(a => a.getAttribute("href"))')
            assert links, name
            for link in set(links):
                page.goto(url + link, wait_until='domcontentloaded')
                fragment = urlsplit(link).fragment
                if fragment:
                    assert page.locator('[id="' + fragment + '"]').count() == 1, link
        assert not errors, errors
        assert not failures, failures
        print(f"Article, equation, anchor and layout checks passed: {viewport['width']}px")
        context.close()

    context = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844})
    page = context.new_page()
    page.goto(url + 'charge-theory-v2.html', wait_until='networkidle')
    assert page.locator('.theory-copy > h2').count() == source_sections
    assert page.locator('.theory-copy math').count() > 20
    assert page.locator('.theory-copy math').first.bounding_box()['height'] > 0
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Full article and native equations remain readable with JavaScript disabled')
    context.close()
    browser.close()

server.shutdown()
