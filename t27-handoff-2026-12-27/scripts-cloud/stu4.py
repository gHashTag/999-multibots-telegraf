exec(open('/tmp/kit/stu.py').read())
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    c,pg,e=ctx(br,360);pg.goto('https://app.t27.ai/chat?user=1&bar=1&to=hermes');pg.wait_for_timeout(4000)
    pg.fill('.chat-input--area','Проверь сервер');pg.click('.send-btn');pg.wait_for_timeout(1500);rep(pg,'stalk',360,e)
    br.close()
