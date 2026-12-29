exec(open('/tmp/kit/pr.py').read().split("with sync_playwright")[0])
mock['places=1']=0
mock={'places=1':dict(ok=False,error='The Telegram session has expired. Connect the account again in the app.'),**{k:v for k,v in mock.items() if k!='places=1'}}
with sync_playwright() as p:
    br=p.chromium.launch();c,pg,e=ctx(br,390);pg.goto('https://app.t27.ai/chat?c=tabtelegram&user=1&bar=1');pg.wait_for_timeout(3000)
    pg.get_by_role('button',name='Показать мои каналы и группы').click();pg.wait_for_timeout(1500);pg.locator('.connect-tg').scroll_into_view_if_needed();pg.wait_for_timeout(300);rep(pg,'pw',390,e)
    sys.argv=[a for a in sys.argv if a!='--tg'];c2,p2,e2=ctx(br,390);p2.goto('https://app.t27.ai/chat?bar=1');p2.wait_for_timeout(3000);p2.locator('textarea').fill('Привет');p2.locator('button.send-btn').click();p2.wait_for_timeout(800);rep(p2,'pw2',390,e2)
    I=Image.new('RGB',(790,760));I.paste(Image.open('/tmp/kit/pw-390.png').convert('RGB'),(0,0));I.paste(Image.open('/tmp/kit/pw2-390.png').convert('RGB'),(400,0));I.save('/tmp/w2.png');br.close()
