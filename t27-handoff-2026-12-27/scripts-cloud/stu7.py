exec(open('/tmp/kit/stu.py').read())
from PIL import Image
U=['/feed?bar=1','/agents?bar=1','/browser?bar=1','/generate/script?bar=1','/profile?bar=1','/welcome','/chat?bar=1']
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    c,pg,e=ctx(br,390);IM=Image.new('RGB',(398*7,768),'#444')
    for i,u in enumerate(U):
        pg.goto('https://app.t27.ai'+u);pg.wait_for_timeout(4000);pg.screenshot(path='/tmp/kit/t.png');IM.paste(Image.open('/tmp/kit/t.png').convert('RGB'),(i*398,0))
    IM.save('/tmp/w2.png');print(e[:3]);br.close()
