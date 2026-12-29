exec(open('/tmp/kit/stu.py').read())
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for w in (1440,768,360):
        c,pg,e=ctx(br,w)
        pg.goto('https://app.t27.ai/agents?user=1&bar=1');pg.wait_for_timeout(1200);rep(pg,'sagents',w,e)
        pg.goto('https://app.t27.ai/chat?user=1&bar=1');pg.wait_for_timeout(1200);rep(pg,'schat',w,e)
        pg.click('.studio-holidays button >> nth=0');pg.wait_for_timeout(6000);rep(pg,'sgift',w,e)
        c.close()
    br.close()
