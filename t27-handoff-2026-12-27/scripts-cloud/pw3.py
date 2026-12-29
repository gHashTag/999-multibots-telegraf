exec(open('/tmp/kit/pr.py').read().split("with sync_playwright")[0])
mock['/api/agent/tokens']=dict(ok=False)
with sync_playwright() as p:
    br=p.chromium.launch();c,pg,e=ctx(br,390)
    c.route('**/api/crew*',lambda r:r.fulfill(status=401,json=dict(ok=False)))
    pg.goto('https://app.t27.ai/chat?bar=1');pg.wait_for_timeout(3000);pg.locator('textarea').fill('Привет');pg.locator('button.send-btn').click();pg.wait_for_timeout(800);rep(pg,'pw3',390,e)
    pg.get_by_role('button',name='Презентация',exact=True).last.click();pg.locator('textarea').fill('Троичные сети');pg.locator('button.send-btn').click();pg.wait_for_timeout(2500);print('cards',pg.locator('.studio-turned').count());br.close()
