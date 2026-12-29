exec(open('/tmp/kit/stu.py').read())
from PIL import Image
import time
mock['/api/invite']=dict(code='8pj6s4t9',link='https://app.t27.ai/i/8pj6s4t9',visits=128,people=14,paid=2,tokens=20000,before=36,reward=0,last=[dict(at=int(time.time()*1000)-i*86400000,tokens=10000 if i==1 else 0) for i in range(4)])
with sync_playwright() as p:
    br=p.chromium.launch();ims=[]
    for w in (360,768,1440):
        c,pg,e=ctx(br,w);pg.goto('https://app.t27.ai/invite?user=1&bar=1');pg.wait_for_timeout(4000)
        rep(pg,'inv',w,e);ims.append(Image.open(f'/tmp/kit/inv-{w}.png').convert('RGB'))
        if w==1440:
            import base64
            b=pg.evaluate("async()=>{const r=await fetch(document.querySelector('.invite-story img').src);const a=new Uint8Array(await r.arrayBuffer());let s='';for(const x of a)s+=String.fromCharCode(x);return btoa(s)}")
            open('/tmp/story.png','wb').write(base64.b64decode(b))
    I=Image.new('RGB',(sum(i.width+8 for i in ims),900),'#444');x=0
    for i in ims:I.paste(i,(x,0));x+=i.width+8
    I.save('/tmp/w2.png');br.close()
