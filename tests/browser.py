"""From repository root with Python Playwright and Chromium on PATH."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright
import csv,json,io
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
root=f'http://127.0.0.1:{server.server_port}/'
def run(browser,mobile):
    ctx=browser.new_context(viewport={'width':390 if mobile else 1320,'height':844},is_mobile=mobile,has_touch=mobile)
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('dialog',lambda d: d.accept(d.default_value) if d.type=='prompt' else d.accept())
    p.set_default_timeout(5500)
    def navigate(page):
        assert p.goto(root+page+'.html').ok
        assert not errors, (page,errors)
    def txt(id):return p.locator('#'+id).inner_text()
    def fill(id,x):p.fill('#'+id,str(x))
    def calc(s,form=True):
        fill('expr',s)
        p.click('#form button' if form else '#apply')
        assert not errors, errors
    def download(id):
        with p.expect_download() as d:p.click('#'+id)
        return d.value.path().read_text()
    def restore(id,data):
        p.set_input_files('#'+id,{'name':'test.json','mimeType':'application/json','buffer':data.encode()})
    navigate('index')
    if not p.evaluate('navigator.serviceWorker.controller !== null'):
        p.click('#enable-offline')
    p.wait_for_function('navigator.serviceWorker.controller !== null')
    for name in ('index','universal','explorer','surface','calculus','linear','laboratory'):
        navigate(name)
    print('Pages loaded',mobile,flush=True)
    for name in ('counting','binomial','conditional','graph','sets','logic','markov','roots','geometry','ode','phase','chaos','fourier','distributions','testing','integers','topology','optimisation','vector','complex','quadrature','curvature','symmetry','residues','heat','descent','spectrum','monte','projection'):
        navigate(name)
        assert p.is_visible('#results') and not txt('error')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if name=='counting':
            p.click('#podium')
            p.click('#last')
            assert txt('total')=='336' and p.input_value('#position')=='336'
        elif name=='binomial':
            p.click('#rare')
            p.locator('#bars button').nth(3).click()
            assert p.input_value('#k')==p.input_value('#kRange')=='3'
        elif name=='graph':
            p.click('#islands')
            assert 'No path' in txt('path')
            p.get_by_role('button',name='Edge 1 to 6',exact=True).click()
            assert txt('path')=='1 → 6'
        elif name=='sets':
            p.click('#region3')
            assert txt('answer')=='{3, 4}'
        elif name=='logic':
            p.click('#converse')
            assert 'counterexample' in txt('verdict')
        elif name=='markov':
            p.click('#fair')
            assert '63/256' in txt('second')
        elif name=='roots':
            p.click('#touch')
            assert 'Unresolved' in txt('answer')
        elif name=='geometry':
            p.click('#flat')
            assert 'Collinear' in txt('answer')
            p.click('#reset')
            p.locator('#triangle').scroll_into_view_if_needed()
            box=p.locator('#triangle').bounding_box()
            def point(x,y):
                return (box['x']+box['width']*(76+40.8*x)/520,box['y']+box['height']*(433-40.8*y)/520)
            p.mouse.move(*point(1,9))
            p.mouse.down()
            p.mouse.move(*point(3,6),steps=8)
            p.mouse.up()
            assert p.input_value('#cy')=='6' and '15' in txt('answer')
        elif name=='ode':
            p.click('#coarse')
            assert 'reaches zero' in txt('warning')
        elif name=='phase':
            p.click('#critical')
            assert 'Critically' in txt('answer')
        elif name=='chaos':
            p.click('#special')
            assert 'x ≈ 0 ' in txt('answer')
        elif name=='fourier':
            p.click('#jump')
            assert '39' in txt('answer')
        elif name=='distributions':
            p.click('#tail')
            assert '1 −' in txt('answer')
        elif name=='integers':
            p.click('#unit')
            assert 'neither' in txt('answer')
        elif name=='topology':
            p.click('#missing')
            assert '∩' in txt('proof')
        elif name=='optimisation':
            p.click('#tie')
            assert '-4 and 4' in txt('answer')
        elif name=='vector':
            p.click('#source')
            assert '8π' in txt('flux')
        elif name=='complex':
            p.click('#reciprocal')
            fill('x',0)
            fill('y',0)
            assert not p.is_visible('#results') and p.is_disabled('#csv')
            p.click('#reflect')
        elif name=='quadrature':
            p.click('#reverse')
            assert '-32/5' in txt('answer')
        elif name=='curvature':
            p.click('#broad')
            assert '0.0625' in txt('answer')
        elif name=='symmetry':
            p.click('#swap')
            assert 'H then R gives RH' in txt('answer')
        elif name=='residues':
            p.click('#field')
            assert 'is a field' in txt('answer')
        elif name=='heat':
            p.click('#coarse')
            assert 'changes sign' in txt('warning')
        elif name=='descent':
            p.click('#cycle')
            assert 'oscillation' in txt('answer')
        elif name=='spectrum':
            p.click('#cancelPair')
            assert 'Mean square = 0' in txt('detail')
        elif name=='monte':
            p.click('#few')
            assert '87 hits' in txt('detail')
        elif name=='projection':
            p.click('#mean')
            assert '8/45' in txt('answer')
        elif name=='testing':
            p.click('#tie')
            assert 'Do not reject' in txt('answer')
        else:
            p.click('#empty')
            assert 'Undefined' in txt('answer')
            fill('c',1)
            assert txt('answer')=='0'
        raw=download('portableSave')
        csvdata=download('csv')
        p.click('#reset')
        restore('portableLoad',raw)
        p.wait_for_function("document.querySelector('#portableStatus').textContent.includes('restored')")
        assert download('csv')==csvdata
        navigate('index')
        restore('upload-file',raw)
        p.wait_for_url(root+name+'.html?restore=1')
        p.click('#restore')
        p.wait_for_function("document.querySelector('#portableStatus').textContent.includes('restored')")
        assert download('csv')==csvdata
    navigate('explorer')
    for k,v in zip('abc',['0.1','0.6','0.9']):p.get_by_label(k+' coefficient',exact=True).fill(v)
    assert 'repeated' in txt('result') and '-3' in txt('result'),txt('result')
    assert p.locator('#markers circle').count()==2
    data=download('portableSave')
    rows=list(csv.reader(io.StringIO(download('save'))))
    assert len(rows)==402 and rows[201][3:]==['0.1','0.6','0.9']
    p.get_by_label('a coefficient',exact=True).fill('0.05')
    assert p.is_disabled('#save') and not p.is_visible('#plot')
    restore('portableLoad',data)
    p.wait_for_function("document.querySelector('#result').textContent.includes('repeated')")
    restore('portableLoad',data.replace('Guided','Broken'))
    p.wait_for_function("document.querySelector('#portableStatus').textContent.includes('Checksum mismatch')")
    assert 'repeated' in txt('result')
    p.select_option('#preset','0,0,0')
    assert 'all real' in txt('result')
    navigate('universal')
    calc('(1e16+x)-1e16')
    rows=list(csv.reader(io.StringIO(download('export'))))
    assert len(rows)==602 and all(float(r[0])==float(r[1]) for r in rows[1:])
    calc('1/3+1/6')
    assert '1/2' in txt('stats'),txt('stats')
    calc('1/(0.1+0.2-0.3)')
    assert 'zero' in txt('error') and not txt('stats')
    calc('1/(x-.1234567)')
    assert p.get_attribute('#curve','d').count('M')>=2
    fill('expr','x')
    assert not txt('stats') and not p.get_attribute('#curve','d')
    calc('x')
    fill('hi','1.0000000000000002');fill('lo',1)
    assert 'narrow' in txt('error')
    navigate('calculus')
    for name in ('Tangent point','Integration start','Integration end'):
        assert p.get_by_role('slider',name=name,exact=True).count()==1
    fill('x',0);fill('a',-1);fill('b',1)
    calc('abs(x)',False)
    assert 'derivative = undefined' in txt('result'),txt('result')
    csvdata=list(csv.reader(io.StringIO(download('csvExport'))))
    assert csvdata[501][2]==''
    calc('1/(x-.1234567)',False)
    assert 'withheld' in txt('result')
    calc('x^2',False)
    assert '0.666667' in txt('result'),txt('result')
    fill('expr','x^3')
    assert not txt('result') and not txt('symbolic')
    navigate('surface')
    calc('1/(x^2+y^2)')
    p.click('#integrate')
    assert 'withheld' in txt('integralStatus'),txt('integralStatus')
    calc('x^2+y^2')
    assert 'minimum' in txt('curvature'),txt('curvature')
    calc('abs(x)+y^2')
    assert 'unavailable' in txt('curvature'),txt('curvature')
    calc('2')
    p.click('#integrate')
    assert '72.000000' in txt('integralResults') and '36.000000' in txt('integralResults'),txt('integralResults')
    fill('probeX',1.5)
    state=download('portableSave')
    fill('probeX',2)
    restore('portableLoad',state)
    p.wait_for_function("document.querySelector('#probeX').value==='1.5'")
    fill('expr','x')
    assert not txt('integralResults') and not txt('stats')
    navigate('linear');p.goto(root+'linear.html?view=all')
    for key,target in [('ArrowRight','0.13'),('ArrowLeft','0.12')]:
        fill('n0','0.123')
        assert p.input_value('#r0')=='0.123'
        p.press('#r0',key)
        assert p.input_value('#r0')==p.input_value('#n0')==target
    fill('n0',1)
    p.click('#runN')
    assert p.input_value('#stepN')=='1' and 'Step 1 /' in txt('resultN')
    assert 'Unique' in txt('resultN'),txt('resultN')
    for btn in ['luN','qrN','svdN','pcaN','charN','rootsN','calcPower','calcExp']:
        p.click('#'+btn)
        assert 'decomposition' in txt('decompN'),(btn,txt('decompN'))
    fill('N0_0',2)
    assert 'Solution' not in txt('resultN') and 'residual:' not in txt('decompN')
    navigate('laboratory')
    fill('title','Audit');fill('notes','Test recovery')
    p.reload()
    assert p.input_value('#notes')=='Test recovery'
    backup=download('backup')
    assert json.loads(json.loads(backup)['body'])['payload']['draft']['title']=='Audit'
    ctx.set_offline(True)
    for page in ('index','universal','explorer','surface','calculus','linear','counting','binomial','conditional','graph','sets','logic','markov','roots','geometry','ode','phase','chaos','fourier','distributions','testing','integers','topology','optimisation','vector','complex','quadrature','curvature','symmetry','residues','heat','descent','spectrum','monte','projection','laboratory',
                 'disciplines/pure','disciplines/applied','disciplines/discrete',
                 'disciplines/probability-statistics','disciplines/advanced','disciplines/computational'):
        navigate(page)
        assert p.locator('h1').count()
    navigate('universal')
    calc('0.1+0.2')
    assert '3/10' in txt('stats')
    assert not errors,errors
    ctx.close()
    print('Desktop' if not mobile else 'Mobile viewport','Chromium checks passed',flush=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'),args=['--no-sandbox'])
    for mobile in [False,True]:run(browser,mobile)
    browser.close()
server.shutdown()
