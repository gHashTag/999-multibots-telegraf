exec(open('/tmp/kit/stu.py').read())
from PIL import Image
import time
W=['Одна спека, пять языков и схема','Презентация из звёздной пыли','Константы','Лила: игра самопознания','Три знака вместо двух']
P=[dict(id=i+1,at=int(time.time()*1000)+(i+1)*7200000,kind='story' if i%2 else 'post',subject='s%d'%i,topic='t27',slides=[dict(h='',t=w,p='course/hello-t27'),dict(h='a',t='b',p='course/hello-t27'),dict(h='a',t='b',p='course/hello-t27')],text='Пишете правило один раз, на языке T27.\n\nПроверки лежат в том же файле.',state='planned',went=[],clicks=0,filmed=False) for i,w in enumerate(W)]
mock['/api/promo']=dict(ok=True,running=False,places=[],stories=True,instagram=dict(on=False,account=None),admin=True,managers=['masha_t'],links={},plan=P)
with sync_playwright() as p:
    br=p.chromium.launch();ims=[]
    for w in (390,768,1440):
        c,pg,e=ctx(br,w);pg.goto('https://app.t27.ai/chat?c=tabtelegram&user=1&bar=1');pg.wait_for_timeout(3500)
        pg.locator('.promo-item button').first.click();pg.wait_for_timeout(500);rep(pg,'pr',w,e);ims.append(Image.open(f'/tmp/kit/pr-{w}.png').convert('RGB'))
    I=Image.new('RGB',(sum(i.width+8 for i in ims),900),'#444');x=0
    for i in ims:I.paste(i,(x,0));x+=i.width+8
    I.save('/tmp/w2.png');br.close()
