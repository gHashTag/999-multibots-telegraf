exec(open('/tmp/kit/pr.py').read().split("with sync_playwright")[0])
import time
D=dict(id=7,name='Анна Белова',username='anna',lines=[dict(out=False,text='Здравствуйте! Увидела ваш пост про язык T27. У меня студия умного дома, пишем прошивки под датчики.'),dict(out=True,text='Привет! Расскажите, что болит больше всего?'),dict(out=False,text='Каждый раз переписываем один и тот же протокол на С и потом для ПЛИС. Можно ли у вас описать его один раз?')],state='ready',reply='Анна, да, это ровно та задача: протокол описывается один раз, а код для прошивки и для ПЛИС получается из этого описания вместе с проверками. Собрал короткую презентацию на примере вашего датчика. Какой протокол переписывали последним?',title='Один протокол для датчика и ПЛИС',slides=[dict(h='Сейчас',t='Один протокол живёт в двух кодах, и они расходятся.'),dict(h='Как сделать',t='Описать его один раз на T27 и получить оба кода.'),dict(h='Что будет',t='Проверки лежат рядом с описанием и общие для обоих.'),dict(h='Первый шаг',t='Прислать один ваш протокол, и мы опишем его вместе.')],opens=0,note=None,made='1',went=None)
W=dict(D,id=6,name='Игорь',title='Сайт для автосервиса',state='sent',opens=3,went='2')
mock={'/api/replies':dict(ok=True,on=True,error=None,drafts=[D],went=[W]),**mock}
with sync_playwright() as p:
    br=p.chromium.launch();ims=[]
    for w in (390,768,1440):
        c,pg,e=ctx(br,w);pg.goto('https://app.t27.ai/chat?c=tabtelegram&user=1&bar=1');pg.wait_for_timeout(3000)
        pg.get_by_text('Один протокол для датчика и ПЛИС').first.click();pg.wait_for_timeout(5000);pg.locator('.replies').evaluate('e=>e.scrollIntoView({block:"start"})');pg.wait_for_timeout(500);rep(pg,'rep',w,e);ims.append(Image.open(f'/tmp/kit/rep-{w}.png').convert('RGB'))
    I=Image.new('RGB',(sum(i.width+8 for i in ims),900),'#444');x=0
    for i in ims:I.paste(i,(x,0));x+=i.width+8
    I.save('/tmp/w2.png');br.close()
