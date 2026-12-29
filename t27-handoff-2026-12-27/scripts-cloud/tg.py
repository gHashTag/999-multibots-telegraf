exec(open('/tmp/kit/stu.py').read())
from PIL import Image
now='2026-12-27T01:00:00Z'
mock['/api/agent/conversations']=dict(ok=True,conversations=[dict(conversation=None,title='Ternary networks',turns=4,lastAt=now,preview='…'),dict(conversation='abcd1',title='Adder in T27',turns=2,lastAt='2026-12-26T01:00:00Z',preview='ok')])
mock['/api/chats']=dict(ok=True,chats=[dict(thread='self~run1',items=1,lastAt=now,title='Refactor the parser',preview='run')])
names=['Mikhail','Андрей Озерков','Игорь','Tim','Юрий','Den']
mock['/api/tg/crm']=mock['crm_clients']=dict(ok=True)
seed=[dict(id='welcome',role='assistant',text='hi'),dict(id='u1',role='user',text='Кто не ответил за неделю?'),dict(id='a1',role='assistant',text='Двое ждут ответа.\n```t27\npub const A : u8 = 3;\n```',thinking='Смотрю диалоги, потом клиентов.',tools=[dict(name='tg_dialogs',ms=812),dict(name='crm_clients',ms=1430)])]
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);ims=[]
    for w in (390,768,1440):
        c,pg,e=ctx(br,w)
        c.add_init_script("if(!localStorage.getItem('vibee-agent-chat~tabtelegram'))localStorage.setItem('vibee-agent-chat~tabtelegram',%s)"%json.dumps(json.dumps(seed)))
        pg.goto('https://app.t27.ai/chat?c=tabtelegram&user=1&bar=1');pg.wait_for_timeout(4500);rep(pg,'tg',w,e);ims.append(Image.open(f'/tmp/kit/tg-{w}.png').convert('RGB'))
        print(pg.evaluate("[document.querySelectorAll('.chat-threads').length,document.querySelector('.conv-rail')?.innerText.slice(0,200),document.querySelectorAll('[data-testid=agent-tool-call]').length]"))
    W=sum(i.width+8 for i in ims);I=Image.new('RGB',(W,900),'#444');x=0
    for i in ims:I.paste(i,(x,0));x+=i.width+8
    I.save('/tmp/w2.png');br.close()
