exec(open('/tmp/kit/stu.py').read())
from PIL import Image
SV=lambda a,b:"data:image/svg+xml,"
L=[dict(n=1,person=1,agent=None,text='Собираем бот для записи. Макет тут https://t.me/givel, нужны поля имени и даты.',at=''),
   dict(n=2,person=2,agent=None,text='Беру. Дату лучше выбирать из календаря.',at=''),dict(n=3,person=2,agent=None,text='И напоминание за час.',at=''),
   dict(n=4,person=1,agent=None,text='Builder, набросай спеку',at=''),
   dict(n=5,person=None,agent='builder',text='Вот минимум.\n\n```\nmodule booking::form {\n    pub const FIELDS : [2]str = ["name", "date"];\n    pub const REMIND_MIN : u32 = 60;\n}\n```\nПроверка: `t27c check booking.t27`.',at='')]
P=[dict(key=1,name='Дмитрий Васильев',username='playra',avatar='https://t.me/i/userpic/a.svg',role='owner',place='member'),dict(key=2,name='Анна Ким',username='anna',avatar=None,role='member',place='member'),dict(key=3,name='@givel_boss',username='givel_boss',avatar=None,role='member',place='invited')]
MODE={'v':'member'}
def rooms(r):
    u=r.request.url
    if r.request.method=='POST':
        b=json.loads(r.request.post_data);print('POST',u.split('/api')[-1],b)
        if b.get('do')=='invite': return r.fulfill(json=dict(ok=True,how='link',link='https://t.me/x?text=y'))
        if b.get('do')=='say': L.append(dict(n=len(L)+1,person=1,agent=None,text=b['text'],at=''));return r.fulfill(json=dict(ok=True,n=len(L)))
        return r.fulfill(json=dict(ok=True))
    if u.split('?')[0].endswith('/api/rooms'): return r.fulfill(json=dict(ok=True,admin=True,rooms=[dict(id='builder',name='Builder',place='member',role='owner',people=1),dict(id='givel',name='GIVEL',place='member',role='owner',people=2),dict(id='good-time-agency',name='Good Time Agency',place='invited',role='member',by='Дмитрий')]))
    if MODE['v']=='invited': return r.fulfill(json=dict(ok=True,room=dict(id='givel',name='GIVEL'),place='invited'))
    a=int(u.split('after=')[-1] or 0);return r.fulfill(json=dict(ok=True,room=dict(id='givel',name='GIVEL'),place='member',me=1,role='owner',agents=['tri','builder','hermes','dsh'],people=P,lines=[x for x in L if x['n']>a]))
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);shots={}
    for w in (1440,768,360):
        c,pg,e=ctx(br,w);pg.route('**/api/rooms**',rooms);pg.route('**/userpic/**',lambda r:r.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#777"/><circle cx="5" cy="4" r="2" fill="#ddd"/><rect x="2" y="7" width="6" height="4" fill="#ddd"/></svg>'))
        MODE['v']='member'
        def snap(n): rep(pg,n,w,e)
        pg.goto('https://app.t27.ai/chat?user=1&bar=1&room=givel');pg.wait_for_timeout(4000);snap('r0')
        pg.click('[data-testid=room-add]');pg.fill('.room-form input','@new_person');pg.keyboard.press('Enter');pg.wait_for_timeout(600);snap('r1')
        pg.click('.room-people__law button');pg.wait_for_timeout(300);pg.click('.studio-bar .kit-pick >> nth=0');pg.wait_for_timeout(300);snap('r2');pg.keyboard.press('Escape')
        MODE['v']='invited';pg.goto('https://app.t27.ai/chat?user=1&bar=1&room=givel');pg.wait_for_timeout(2500);snap('r3')
        pg.goto('https://app.t27.ai/chat?user=1&bar=1');pg.wait_for_timeout(3500);pg.click('.studio-bar .kit-pick >> nth=0');pg.wait_for_timeout(300);snap('r4')
        c.close()
    br.close()
a=[Image.open(f'/tmp/kit/r{i}-1440.png').convert('RGB').resize((900,562)) for i in range(5)]
b=[Image.open(f'/tmp/kit/r{i}-360.png').convert('RGB') for i in range(5)]
W=Image.new('RGB',(2724,570*2+770),'#444')
for i,m in enumerate(a): W.paste(m,((i%3)*908,(i//3)*570))
for i,m in enumerate(b): W.paste(m,(i*368,1150))
W.save('/tmp/w.png')
