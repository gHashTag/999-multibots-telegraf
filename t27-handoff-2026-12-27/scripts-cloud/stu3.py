exec(open('/tmp/kit/stu.py').read())
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for w in (1440,360):
        c,pg,e=ctx(br,w)
        pg.goto('https://app.t27.ai/agents?user=1&bar=1');pg.wait_for_timeout(11000);rep(pg,'sagents',w,e)
        if pg.locator('.account__face').count(): pg.click('.account__face');pg.wait_for_timeout(300);pg.screenshot(path=f'/tmp/kit/sacc-{w}.png')
        else: print('no account'); pg.screenshot(path=f'/tmp/kit/sacc-{w}.png')
        pg.goto('https://app.t27.ai/chat?user=1&bar=1&make=deck');pg.wait_for_timeout(5000);rep(pg,'schat',w,e)
        pg.fill('.chat-input--area','Кофейня у дома');pg.click('.studio-bar .kit-pick >> nth=1');pg.wait_for_timeout(500);rep(pg,'spick',w,e)
        c.close()
    br.close()
