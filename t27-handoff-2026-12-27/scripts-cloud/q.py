exec(open('/tmp/kit/stu.py').read())
with sync_playwright() as p:
    br=p.chromium.launch();c,pg,e=ctx(br,1440)
    pg.route('**/api/rooms**',lambda r:r.fulfill(json=dict(ok=True,room=dict(id='givel',name='GIVEL'),place='invited',rooms=[],admin=True)))
    pg.goto('https://app.t27.ai/chat?user=1&bar=1&room=givel');pg.wait_for_timeout(3500)
    print(pg.evaluate("[scrollY,document.scrollingElement.scrollHeight,innerHeight,[...document.querySelectorAll('header')].map(h=>h.className+' '+h.getBoundingClientRect().top),document.querySelector('.chat-page').getBoundingClientRect().top,document.querySelector('.app-main,main')?.scrollTop]"))
