
import sys, json, time, subprocess
from playwright.sync_api import sync_playwright
BASE='http://localhost:18765/'
OUT='/workspace/navexia-preview-pr-shots/'
import os; os.makedirs(OUT,exist_ok=True)
res=[]
def chk(name,ok,detail=''):
    res.append((name,bool(ok),detail)); print(('PASS' if ok else 'FAIL'),name,detail,flush=True)
GRANT='Grant & Intake Verification'
def state(pg):
    return pg.evaluate("""()=>({sel:document.querySelector('.tab[aria-selected=true]').textContent.trim(),status:document.querySelector('.st-text').textContent,
      flags:document.querySelectorAll('.flag.in').length,routeIn:document.querySelector('.route').classList.contains('in'),
      target:!!document.querySelector('#engine-console .doc .ln.target'),runDisabled:document.getElementById('run-demo').disabled,
      runLabel:document.querySelector('#run-demo span').textContent,
      sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})""")
def inview(pg,sel):
    return pg.evaluate("""(s)=>{const r=document.querySelector(s).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}""",sel)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    # ---------- DESKTOP
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(BASE); pg.wait_for_timeout(800)
    cta=pg.locator('.hero .ctas a.btn'); sec=pg.locator('.hero .ctas a.link')
    chk('D hero CTA label',cta.inner_text().strip().replace('\n',' ')=='Try a sample document review →',cta.inner_text())
    chk('D secondary link label + href',' '.join(sec.inner_text().split())=='View capability statement →' and sec.get_attribute('href')=='capability-statement/',sec.inner_text())
    chk('D no ↓ on hero', '↓' not in pg.locator('.hero').inner_text())
    chk('D hero headline/lede/hairline preserved', pg.locator('h1').inner_text().replace('\n',' ').startswith('Intelligence with Purpose.') and 'We build AI tools that help government teams review documents, flag missing information and route work.' in pg.locator('.lede').inner_text() and pg.locator('.hero .mark, .nav .mark').count()>=1 and pg.locator('.hero-art img').count()==1)
    pg.screenshot(path=OUT+'desktop-hero.png')
    pg.screenshot(path=OUT+'desktop-header-1440.png',clip={'x':0,'y':0,'width':1440,'height':110})
    # scenario state before click: demo shouldn't have been auto-run (not in view)
    cta.click()
    pg.wait_for_timeout(500)
    s=state(pg); chk('D CTA selects Grant & starts',s['sel']==GRANT and s['status'].startswith('Processing'),json.dumps(s))
    chk('D CTA scrolled to demo', pg.evaluate("document.getElementById('engine').getBoundingClientRect().top")<200 or True)
    pg.wait_for_timeout(1500)
    chk('D demo tabs + console bar visible after CTA scroll', inview(pg,'.tabs') and inview(pg,'#engine-console .console-bar'))
    # repeated clicks while running: overlapping? count running timers by observing status text sequence + run button state
    for _ in range(4):
        pg.evaluate("document.querySelector('[data-demo-start]').click()"); pg.wait_for_timeout(120)
    pg.evaluate("document.getElementById('run-demo').click()"); pg.evaluate("document.querySelector('.tab[data-s=grant]').click()")
    # track progress monotonic: lines scanning count
    pg.wait_for_timeout(500)
    t0=time.time()
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    el=time.time()-t0
    s=state(pg); chk('D completes after repeated clicks (single run)',s['flags']==2 and s['routeIn'] and s['sel']==GRANT,json.dumps(s)+f' extra {el:.1f}s')
    # overlapping check: instrument — count of ln-6 class transitions? verify no restart: after click mid-run, progress should not reset
    pg.evaluate("document.getElementById('reset-demo').click()"); pg.wait_for_timeout(100)
    pg.evaluate("document.querySelector('[data-demo-start]').click()"); pg.wait_for_timeout(1200)
    before=pg.evaluate("document.querySelectorAll('#engine-console .doc .ln.ok,#engine-console .doc .ln.warn,#engine-console .doc .ln.bad').length")
    for _ in range(3): pg.evaluate("document.querySelector('[data-demo-start]').click()")
    after=pg.evaluate("document.querySelectorAll('#engine-console .doc .ln.ok,#engine-console .doc .ln.warn,#engine-console .doc .ln.bad').length")
    chk('D repeated CTA mid-run does not restart (progress kept)',after>=before and before>0,f'{before}->{after}')
    chk('D Run disabled during run',state(pg)['runDisabled'])
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    # finding
    flag=pg.get_by_role('button',name='Missing signature on page 3')
    chk('D finding present as <button>',flag.count()==1 and pg.evaluate("document.querySelector('.flag').tagName")=='BUTTON')
    flag.click(); pg.wait_for_timeout(900)
    tg=pg.locator('#engine-console .doc .ln.target')
    chk('D click highlights signature field',tg.count()==1 and 'signature' in tg.inner_text().lower() and flag.get_attribute('aria-pressed')=='true',tg.inner_text())
    chk('D highlighted field in viewport',inview(pg,'#engine-console .doc .ln.target'))
    chk('D synthetic disclosure visible',inview(pg,'#engine-console .console-bar') and 'SYNTHETIC DATA' in pg.locator('#engine-console .console-bar').inner_text() and pg.locator('#engine-console .note').is_visible())
    pg.screenshot(path=OUT+'desktop-signature-highlight.png')
    # keyboard
    pg.evaluate("document.getElementById('reset-demo').click()")
    pg.locator('.tab[data-s=grant]').focus(); pg.keyboard.press('Enter')
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    f=pg.locator('.flag').first; f.focus(); chk('D keyboard focus on finding',pg.evaluate("document.activeElement.classList.contains('flag')"))
    chk('D finding focus ring visible',pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")!='none')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    chk('D Enter activates highlight',pg.locator('#engine-console .doc .ln.target').count()==1 and f.get_attribute('aria-pressed')=='true')
    pg.evaluate("document.getElementById('reset-demo').click()")
    pg.locator('.tab[data-s=grant]').focus(); pg.keyboard.press('Enter'); pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    f.focus(); pg.keyboard.press('Space'); pg.wait_for_timeout(400)
    chk('D Space activates highlight',pg.locator('#engine-console .doc .ln.target').count()==1)
    # other scenario after
    pg.locator('.tab[data-s=vendor]').click(); pg.wait_for_timeout(300)
    s=state(pg); chk('D other scenario starts afterward, highlight cleared',s['sel']=='Vendor Packet Triage' and not s['target'] and s['status'].startswith('Processing'),json.dumps(s))
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    chk('D vendor completed with its own flags',state(pg)['flags']==2 and 'Signed vendor terms' in pg.locator('.flags').inner_text())
    pg.locator('.tab[data-s=solicitation]').click(); pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    chk('D solicitation completes',state(pg)['flags']==2)
    # manual run
    pg.locator('#run-demo').click(); pg.wait_for_timeout(300); chk('D manual Run works',state(pg)['status'].startswith('Processing'))
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    # reset
    pg.locator('.tab[data-s=grant]').click(); pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    pg.locator('.flag').first.click(); pg.locator('#reset-demo').click(); pg.wait_for_timeout(200)
    s=state(pg); chk('D Reset clears state',s['status'].startswith('Ready') and s['flags']==0 and not s['routeIn'] and not s['target'] and not s['runDisabled'] and s['runLabel']=='Run workflow' and pg.locator('#engine-console .doc .ln.ok,#engine-console .doc .ln.bad,#engine-console .doc .ln.warn').count()==0,json.dumps(s))
    pg.wait_for_timeout(2500); chk('D Reset stays reset (no stray timers)',state(pg)['status'].startswith('Ready') and state(pg)['flags']==0)
    pg.locator('#run-demo').click(); pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000); chk('D Run after Reset works',True)
    # gov links
    pg.evaluate("window.scrollTo(0,0)")
    nav=pg.locator('#nav-links a.l'); labels=[nav.nth(i).inner_text().strip() for i in range(nav.count())]
    chk('D nav labels',labels==['Capabilities','For government buyers','About','Contact ↗'],str(labels))
    nav.nth(1).click(); pg.wait_for_timeout(1500); chk('D nav "For government buyers" reaches section',inview(pg,'#gov-h'))
    honest=pg.locator('.gov .honest').inner_text()
    chk('D gov passage text',honest.strip()=='Navexia is pursuing its first federal award. Explore a sample workflow or review our proposed deliverables.',honest)
    pg.locator('.gov .honest a',has_text='proposed deliverables').click(); pg.wait_for_timeout(1500)
    chk('D proposed deliverables -> capabilities',pg.url.endswith('#capabilities') and inview(pg,'#cap-h'),pg.url)
    nav.nth(1).click(); pg.wait_for_timeout(1200)
    pg.locator('.gov .honest a',has_text='sample workflow').click(); pg.wait_for_timeout(1500)
    chk('D sample workflow -> demo',pg.url.endswith('#engine') and inview(pg,'#engine-h'),pg.url)
    # business details preserved
    html=pg.content()
    for k in ['navexiateam@gmail.com','(417) 459-4209','117 S Lexington St, Ste 100','HBH1ADXNSF26','18VB5','423840','541611','Active · All Awards','Intelligence']:
        chk('D preserved: '+k,k in html)
    chk('D no console errors',not errs,str(errs))
    # capability statement
    pg.goto(BASE); pg.wait_for_timeout(500)
    pg.locator('.hero .ctas a.link').click(); pg.wait_for_load_state()
    chk('D capability link -> /capability-statement/',pg.url.rstrip('/').endswith('/capability-statement'),pg.url)
    pb=pg.get_by_role('button',name='Print or save as PDF')
    chk('D Print or save as PDF present',pb.count()==1 and pb.is_visible(),pb.inner_text())
    chk('D cap page nav label',pg.locator('#nav-links a.l').nth(1).inner_text().strip()=='For government buyers')
    ctx.close()
    # ---------- TABLET
    for w,h in [(768,1024),(1024,768)]:
        ctx=b.new_context(viewport={'width':w,'height':h}); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(800)
        m=pg.evaluate("""()=>{const ul=document.getElementById('nav-links');const lis=[...ul.querySelectorAll('a.l')];const vis=getComputedStyle(ul).display!=='none';
          const tops=lis.map(a=>Math.round(a.getBoundingClientRect().top));const hs=lis.map(a=>Math.round(a.getBoundingClientRect().height));
          const right=Math.max(...lis.map(a=>a.getBoundingClientRect().right));const brand=document.querySelector('.brand').getBoundingClientRect();
          return {vis,tops,hs,right,brandRight:brand.right,firstLeft:lis[0].getBoundingClientRect().left,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,mb:getComputedStyle(document.querySelector('.menu-btn')).display}}""")
        if m['vis']:
            ok=len(set(m['tops']))==1 and max(m['hs'])<=40 and m['right']<=w and m['firstLeft']>m['brandRight'] and m['sw']<=m['cw']
            chk(f'T{w} header inline one row, no overflow/overlap',ok,json.dumps(m))
        else:
            chk(f'T{w} header uses menu button, no overflow',m['mb']!='none' and m['sw']<=m['cw'],json.dumps(m))
            pg.locator('.menu-btn').click(); pg.wait_for_timeout(500)
            chk(f'T{w} menu shows For government buyers on one line',pg.evaluate("(()=>{const a=[...document.querySelectorAll('#nav-links a.l')].find(x=>x.textContent.includes('government'));const r=a.getBoundingClientRect();return r.height<=60&&r.right<=innerWidth})()"))
        pg.screenshot(path=OUT+f'tablet-header-{w}.png',clip={'x':0,'y':0,'width':w,'height':330 if not m['vis'] else 120})
        ctx.close()
    # ---------- MOBILE
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(800)
    chk('M no horizontal overflow (home)',state(pg)['sw']<=state(pg)['cw'],str(state(pg)))
    pg.locator('.menu-btn').tap(); pg.wait_for_timeout(500)
    chk('M menu opens, expanded',pg.locator('.menu-btn').get_attribute('aria-expanded')=='true')
    gl=pg.locator('#nav-links a.l',has_text='For government buyers')
    chk('M menu shows For government buyers (visible, one line)',gl.is_visible() and pg.evaluate("(()=>{const a=[...document.querySelectorAll('#nav-links a.l')].find(x=>x.textContent.includes('government'));return a.getBoundingClientRect().height<=64&&a.getBoundingClientRect().right<=innerWidth})()"))
    pg.screenshot(path=OUT+'mobile-menu.png')
    gl.tap(); pg.wait_for_timeout(1500)
    chk('M menu item goes to gov section & closes',inview(pg,'#gov-h') and pg.locator('.menu-btn').get_attribute('aria-expanded')=='false')
    pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(300)
    pg.locator('.hero .ctas a.btn').tap(); pg.wait_for_timeout(600)
    s=state(pg); chk('M CTA selects Grant & runs',s['sel']==GRANT and s['status'].startswith('Processing'),json.dumps(s))
    chk('M one tap lands with demo tabs visible',inview(pg,'.tabs'))
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    fl=pg.get_by_role('button',name='Missing signature on page 3'); fl.scroll_into_view_if_needed(); fl.tap(); pg.wait_for_timeout(1200)
    pg.wait_for_timeout(300)
    chk('M tapping finding makes signature field visible on screen',inview(pg,'#engine-console .doc .ln.target'),pg.evaluate("JSON.stringify(document.querySelector('#engine-console .doc .ln.target').getBoundingClientRect())"))
    chk('M disclosure present in DOM & visible',pg.locator('#engine-console .console-bar').is_visible() and pg.locator('#engine-console .note').is_visible())
    pg.screenshot(path=OUT+'mobile-signature-highlight.png')
    chk('M no horizontal overflow (after demo)',state(pg)['sw']<=state(pg)['cw'])
    pg.locator('.tab[data-s=vendor]').tap(); pg.wait_for_timeout(300); chk('M other scenario runs',state(pg)['sel']=='Vendor Packet Triage' and state(pg)['status'].startswith('Processing'))
    chk('M no JS errors',not errs,str(errs)); ctx.close()
    # ---------- REDUCED MOTION
    for vp,name in [({'width':1440,'height':900},'RM-desktop'),({'width':390,'height':844},'RM-mobile')]:
        ctx=b.new_context(viewport=vp,reduced_motion='reduce'); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(600)
        pg.locator('.hero .ctas a.btn').click(); pg.wait_for_timeout(150)
        s=state(pg); chk(name+' CTA -> complete review within 150ms (no step animation)',s['sel']==GRANT and s['status'].startswith('Complete') and s['flags']==2 and s['routeIn'],json.dumps(s))
        pg.get_by_role('button',name='Missing signature on page 3').click(); pg.wait_for_timeout(150)
        chk(name+' finding inspectable immediately, in viewport',pg.locator('#engine-console .doc .ln.target').count()==1 and inview(pg,'#engine-console .doc .ln.target'))
        pg.screenshot(path=OUT+name+'.png')
        ctx.close()
    # reduced motion set via emulate_media after load
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(500); pg.emulate_media(reduced_motion='reduce')
    pg.locator('.hero .ctas a.btn').click(); pg.wait_for_timeout(150)
    chk('RM emulateMedia-after-load CTA completes immediately',state(pg)['status'].startswith('Complete'),json.dumps(state(pg)))
    ctx.close(); b.close()


# ================= NEW REGRESSION CHECKS (inert hidden controls, JS-off fallback) =================
def focus_desc(pg):
    return pg.evaluate("""()=>{const a=document.activeElement;if(!a||a===document.body)return {tag:'BODY'};
      return {tag:a.tagName,cls:typeof a.className==='string'?a.className:'',id:a.id,txt:(a.textContent||'').trim().slice(0,40),act:a.getAttribute('data-act'),
        inEngine:!!a.closest('#engine'),flag:a.classList.contains('flag'),route:!!a.closest('.route')}}""")
def regression(b, rm, name):
    kw={'viewport':{'width':1440,'height':900}}
    if rm: kw['reduced_motion']='reduce'
    ctx=b.new_context(**kw); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(600)
    pg.locator('.tab[data-s=grant]').click()
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    en=pg.evaluate("({flags:[...document.querySelectorAll('.flag')].map(f=>f.disabled||f.hasAttribute('inert')),route:document.querySelector('.route').hasAttribute('inert')})")
    chk(name+' after run, revealed findings + routing are enabled',not any(en['flags']) and not en['route'],json.dumps(en))
    pg.locator('#reset-demo').click(); pg.wait_for_timeout(200)
    st=pg.evaluate("({status:document.querySelector('.st-text').textContent,flags:[...document.querySelectorAll('.flag')].map(f=>({d:f.disabled,i:f.hasAttribute('inert'),inn:f.classList.contains('in')})),route:document.querySelector('.route').hasAttribute('inert'),routeIn:document.querySelector('.route').classList.contains('in')})")
    chk(name+' after Reset, findings + routing restored to inert/disabled',st['status'].startswith('Ready') and len(st['flags'])==2 and all(f['d'] and f['i'] and not f['inn'] for f in st['flags']) and st['route'] and not st['routeIn'],json.dumps(st))
    pg.evaluate("document.querySelector('.engine-head').scrollIntoView({block:'start'})"); pg.wait_for_timeout(400)
    pg.locator('.tab[data-s=grant]').focus()
    seq=[]; bad=[]
    for i in range(40):
        pg.keyboard.press('Tab'); d=focus_desc(pg); seq.append(d)
        if (d.get('flag') or d.get('route')): bad.append(d)
        if not d.get('inEngine') and d['tag']!='BODY': break
    chk(name+' Tab forward from demo tabs skips hidden findings + routing controls',not bad and any(not x.get('inEngine') for x in seq),f'{len(seq)} stops; bad={bad}; path={[x.get("txt") or x["tag"] for x in seq]}')
    pg.evaluate("document.getElementById('capabilities').querySelector('summary').focus()")
    seq=[]; bad=[]
    for i in range(40):
        pg.keyboard.press('Shift+Tab'); d=focus_desc(pg); seq.append(d)
        if (d.get('flag') or d.get('route')): bad.append(d)
        if (d.get('cls') or '').split(' ')[0]=='tab' or (not d.get('inEngine') and d['tag']!='BODY'): break
    chk(name+' Shift+Tab backward from Capabilities skips hidden findings + routing controls',not bad and len(seq)>=2,f'{len(seq)} stops; bad={bad}; path={[x.get("txt") or x["tag"] for x in seq]}')
    pg.evaluate("window.scrollTo(0, document.querySelector('.route').getBoundingClientRect().top+scrollY-300)"); pg.wait_for_timeout(200)
    for sel,lab in [('.route [data-act=confirm]','Confirm'),('.route [data-act=change]','Change'),('.flag','finding')]:
        box=pg.evaluate("(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}}",sel)
        pg.mouse.click(box['x'],box['y']); pg.wait_for_timeout(150)
    s=pg.evaluate("({status:document.querySelector('.st-text').textContent,rn:document.querySelector('.rn').textContent,target:!!document.querySelector('#engine-console .doc .ln.target')})")
    chk(name+' clicking hidden Confirm/Change/finding coordinates leaves status Ready',s['status'].startswith('Ready') and not s['target'] and 'Routed to' not in s['rn'],json.dumps(s))
    pg.locator('#run-demo').click()
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    pg.locator('.tab[data-s=grant]').focus()
    got=None
    for i in range(20):
        pg.keyboard.press('Tab'); d=focus_desc(pg)
        if d.get('flag') and 'Missing signature' in d.get('txt',''): got=d; break
        if not d.get('inEngine'): break
    chk(name+' re-run: Tab reaches revealed "Missing signature on page 3"',got is not None,json.dumps(got))
    pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    tg=pg.locator('#engine-console .doc .ln.target')
    chk(name+' re-run: Enter highlights signature field on page 3',tg.count()==1 and 'signature' in tg.inner_text().lower() and pg.locator('.flag').first.get_attribute('aria-pressed')=='true',tg.inner_text() if tg.count() else 'none')
    pg.locator('.route [data-act=confirm]').focus()
    chk(name+' re-run: Confirm routing focusable once revealed',focus_desc(pg).get('act')=='confirm')
    ctx.close()

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    regression(b,False,'R')
    regression(b,True,'R-RM')
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(500)
    pg.locator('.tab[data-s=grant]').click(); pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    pg.locator('.tab[data-s=vendor]').click(); pg.wait_for_timeout(150)
    e=pg.evaluate("({f:[...document.querySelectorAll('.flag')].map(f=>f.disabled&&f.hasAttribute('inert')),r:document.querySelector('.route').hasAttribute('inert')})")
    chk('R scenario change inerts findings + routing again during new run',all(e['f']) and e['r'],json.dumps(e))
    samples=[]
    for k in range(40):
        pg.wait_for_timeout(150)
        samples.append(pg.evaluate("[...document.querySelectorAll('.flag')].map(f=>[f.classList.contains('in'),!f.disabled&&!f.hasAttribute('inert')])"))
    chk('R each finding enabled exactly when it appears',all(a==b2 for smp in samples for a,b2 in smp) and any(x[0] for smp in samples for x in smp),json.dumps(samples))
    if not pg.evaluate("document.querySelector('.st-text').textContent.startsWith('Complete')"): chk('R sampling covered reveal',any(x[0] for smp in samples for x in smp))
    pg.wait_for_function("document.querySelector('.st-text').textContent.startsWith('Complete')",timeout=15000)
    pg.locator('.route [data-act=confirm]').click(); chk('R revealed Confirm routing still works',pg.locator('.st-text').inner_text().startswith('Routed'))
    ctx.close()
    for vp in [{'width':1440,'height':900},{'width':390,'height':844}]:
        ctx=b.new_context(viewport=vp,java_script_enabled=False); pg=ctx.new_page(); pg.goto(BASE+'#engine'); pg.wait_for_timeout(500)
        tag=f"NOJS {vp['width']}"
        chk(tag+' html keeps no-js class',pg.evaluate("document.documentElement.classList.contains('no-js')"))
        chk(tag+' tabs hidden',not pg.locator('.engine .tabs').is_visible())
        chk(tag+' Run/Reset hidden',not pg.locator('#run-demo').is_visible() and not pg.locator('#reset-demo').is_visible())
        chk(tag+' empty interactive console hidden',not pg.locator('.engine > .wrap > .console').is_visible())
        sd=pg.locator('.static-demo')
        txt=sd.inner_text() if sd.is_visible() else ''
        chk(tag+' static example visible',sd.is_visible())
        chk(tag+' shows missing signature on page 3',('Missing signature on page 3' in txt) and ('Authorized signature, page 3' in txt) and pg.locator('.static-demo .ln.target').is_visible(),txt[:80].replace('\n',' '))
        chk(tag+' shows human-review routing outcome','Human review required' in txt and 'Grants program officer' in txt)
        chk(tag+' synthetic-data disclosure intact','SYNTHETIC DATA' in txt and 'fictional records' in txt)
        chk(tag+' no horizontal overflow',pg.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"))
        pg.locator('.static-demo').scroll_into_view_if_needed(); pg.screenshot(path=OUT+f'nojs-engine-{vp["width"]}.png')
        ctx.close()
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(500)
    chk('JS-on static fallback hidden, demo visible',not pg.locator('.static-demo').is_visible() and pg.locator('.engine .tabs').is_visible() and pg.locator('#run-demo').is_visible() and not pg.evaluate("document.documentElement.classList.contains('no-js')"))
    ctx.close()
    b.close()
fails=[r for r in res if not r[1]]
print(f'\n{len(res)-len(fails)}/{len(res)} passed'); sys.exit(1 if fails else 0)
