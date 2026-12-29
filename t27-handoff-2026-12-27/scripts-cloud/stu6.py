exec(open('/tmp/kit/stu.py').read())
SEEN={'n':0,'state':'acting'}
def run():
    n=SEEN['n'];SEEN['n']+=1
    st=[dict(who='tri',text='1. DSH: собрать спеку.\n2. Hermes: проверить ссылку.',why='План есть, теперь нужна сборка и её вывод.'),
        dict(who='dsh',text='Собрал.\n\n```\n$ t27c check specs/demo.t27\nok 4 tests\n```\nEVIDENCE: ok 4 tests',why='Тесты прошли, вывод настоящий. Осталась публикация, а она через тебя.')]
    s='acting' if n<1 else 'checking' if n<2 else SEEN['state'] if SEEN['state']!='acting' else 'waiting'
    return dict(ok=True,run=dict(id='r1',goal='Собери демо',lead='tri',state=s,who='dsh' if s=='acting' else 'dsh',what='собрать specs/demo.t27 и показать вывод тестов',steps=st[:1 if n<1 else 2],note=''))
def crew(r):
    if r.request.method=='GET':
        if 'run=' in r.request.url: return r.fulfill(json=run())
        return r.fulfill(json=dict(ok=True,crew=dict(hermes=dict(awake=True),dsh=dict(awake=True))))
    b=json.loads(r.request.post_data);print('CREW',b)
    if b.get('do')=='start': SEEN.update(n=0,state='acting')
    if b.get('do')=='reply': SEEN['state']='done'
    if b.get('do')=='stop': SEEN['state']='stopped'
    if b.get('do'): return r.fulfill(json=run())
    return r.fulfill(json=dict(ok=True,text='pong'))
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for w in (1440,768,360):
        c,pg,e=ctx(br,w);pg.route('**/api/crew*',crew);F='.chat-input--area'
        pg.goto('https://app.t27.ai/chat?user=1&bar=1');pg.wait_for_timeout(4500);rep(pg,'c0',w,e)
        pg.focus(F);pg.keyboard.type('/');pg.wait_for_timeout(300);rep(pg,'c1',w,e)
        pg.keyboard.type('g');pg.keyboard.press('Enter');pg.wait_for_timeout(400)
        print('field after /g:',repr(pg.input_value(F)),[x.inner_text() for x in pg.query_selector_all('.studio-bar .kit-chip')])
        pg.click('.studio-bar .kit-pick >> nth=2');pg.wait_for_timeout(300);rep(pg,'c2',w,e);pg.keyboard.press('Escape')
        pg.fill(F,'Собери демо-спеку умножителя, прогони тесты и подготовь страницу.\nПокажи вывод.\nСсылку пришли сюда.');pg.wait_for_timeout(300);rep(pg,'c3',w,e)
        pg.focus(F);pg.keyboard.press('Enter');pg.wait_for_timeout(2500);rep(pg,'c4',w,e);pg.wait_for_timeout(6500);rep(pg,'c5',w,e)
        pg.keyboard.press('ArrowUp') if False else None
        pg.fill('.run-answer input','да, публикуй');pg.keyboard.press('Enter');pg.wait_for_timeout(1500);rep(pg,'c6',w,e)
        pg.focus(F);pg.keyboard.press('ArrowUp');print('arrow up ->',repr(pg.input_value(F)[:40]))
        # model chosen by hand answers only
        pg.fill(F,'');pg.keyboard.type('/task ');pg.wait_for_timeout(200);print('after /task_',repr(pg.input_value(F)))
        # paste a file
        pg.evaluate("""()=>{const d=new DataTransfer();d.items.add(new File(['x'],'a.txt',{type:'text/plain'}));document.querySelector('.chat-input--area').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}""");pg.wait_for_timeout(500)
        print('tray',pg.inner_text('.chat-attachment-tray') if pg.locator('.chat-attachment-tray').count() else 'none')
        pg.evaluate("""()=>{const d=new DataTransfer();d.items.add(new File(['x'],'a.txt'));document.querySelector('.chat-page').dispatchEvent(new DragEvent('dragover',{dataTransfer:d,bubbles:true,cancelable:true}))}""");pg.wait_for_timeout(200);print('drop shown',pg.locator('.chat-drop').count())
        c.close()
    br.close()
