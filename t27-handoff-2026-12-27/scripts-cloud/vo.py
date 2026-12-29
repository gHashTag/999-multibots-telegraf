exec(open('/tmp/kit/stu.py').read())
from PIL import Image
mock['/api/voiceover']=dict(sample=True,consent=None,work=None)
with sync_playwright() as p:
    br=p.chromium.launch();c,pg,e=ctx(br,390);pg.goto('https://app.t27.ai/chat?user=1&bar=1');pg.wait_for_timeout(2500)
    pg.get_by_role('button',name='Что такое T27').click();pg.wait_for_timeout(6000)
    b=pg.get_by_role('button',name='Озвучить моим голосом');print('buttons',b.count())
    b.last.scroll_into_view_if_needed();rep(pg,'vo',390,e);b.last.click();pg.wait_for_timeout(400);rep(pg,'vo2',390,e)
    I=Image.new('RGB',(790,760));I.paste(Image.open('/tmp/kit/vo-390.png').convert('RGB'),(0,0));I.paste(Image.open('/tmp/kit/vo2-390.png').convert('RGB'),(400,0));I.save('/tmp/w2.png');br.close()
