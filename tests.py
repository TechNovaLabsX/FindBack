from datetime import date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Thread
import json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parent
headers=json.loads((root/'vercel.json').read_text())['headers'][0]['headers']
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def end_headers(self):
        for item in headers: self.send_header(item['key'],item['value'])
        super().end_headers()

photo=BytesIO()
Image.new('RGB',(420,280),'#5b3b82').save(photo,format='PNG')
now=date.today()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root)) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as play:
        browser=play.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),headless=True)
        for width in (390,1280):
            p=browser.new_page(viewport={'width':width,'height':900})
            requests,errors=[],[]
            p.on('request',lambda r:requests.append(r.url))
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(origin)
            expect(p.get_by_role('heading',name='FindBack')).to_be_visible()
            assert p.evaluate('document.documentElement.scrollWidth===innerWidth')
            def entry(kind,name,landmark,when,with_photo=False,category='Accessories'):
                p.locator('#kind').select_option(kind)
                p.locator('#name').fill(name)
                p.locator('#landmark').fill(landmark)
                p.locator('#category').select_option(category)
                p.locator('#date').fill(when.isoformat())
                if with_photo:
                    p.locator('#photo').set_input_files({'name':'synthetic.png','mimeType':'image/png','buffer':photo.getvalue()})
                p.locator('#save').click()
                expect(p.get_by_role('heading',name=name,exact=True)).to_be_visible()
            entry('Lost','Blue umbrella','Sample Library gate',now-timedelta(days=2),True)
            entry('Found','Striped umbrella','Sample Library desk',now)
            entry('Found','Blue notebook','North Park booth',now,False,'Books')
            entry('Found','Old umbrella','Sample Library desk',now-timedelta(days=20))
            expect(p.locator('#pairs li')).to_have_count(1)
            expect(p.locator('#pairs')).to_contain_text('shared landmark words')
            assert p.locator('article img:visible').evaluate('(x) => x.naturalWidth>0 && x.src.startsWith("data:image/jpeg")')
            p.reload()
            expect(p.locator('#pairs li')).to_have_count(1)
            p.locator('#filter').select_option('Lost')
            expect(p.locator('#records article')).to_have_count(1)
            p.locator('#q').fill('ZZZ')
            expect(p.locator('#empty')).to_be_visible()
            p.locator('#q').fill('')
            p.get_by_role('button',name='Edit',exact=True).click()
            p.locator('#name').fill('<b>Blue umbrella</b>')
            p.get_by_role('button',name='Save changes').click()
            expect(p.get_by_role('heading',name='<b>Blue umbrella</b>',exact=True)).to_be_visible()
            p.get_by_role('button',name='Edit',exact=True).click()
            p.locator('#name').fill('Blue umbrella')
            p.get_by_role('button',name='Save changes').click()
            expect(p.get_by_role('heading',name='Blue umbrella',exact=True)).to_be_visible()
            if len(sys.argv)>1:
                p.locator('#filter').select_option('All')
                p.screenshot(path=sys.argv[1]+f'/interface-{width}.png',full_page=True)
                p.locator('#filter').select_option('Lost')
            p.get_by_role('button',name='Delete',exact=True).click()
            p.get_by_role('button',name='Keep record').click()
            expect(p.locator('#records article')).to_have_count(1)
            p.get_by_role('button',name='Delete',exact=True).click()
            p.get_by_role('button',name='Delete record').click()
            expect(p.locator('#nomatch')).to_be_visible()
            p.locator('#name').fill('Invalid photo fixture')
            p.locator('#landmark').fill('Sample Library')
            p.locator('#photo').set_input_files({'name':'bad.png','mimeType':'image/png','buffer':b'not a PNG'})
            p.locator('#save').click()
            expect(p.get_by_role('status')).to_contain_text('could not be opened')
            assert not errors and all(url.startswith(origin) or url.startswith('data:image/jpeg') for url in requests),(errors,requests)
            print(f'PASS {width}px: photo under production CSP, filters, bounded matching, storage, editing, deletion, bad image, no external requests')
            p.close()
        browser.close()
