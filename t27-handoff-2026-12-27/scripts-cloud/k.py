from playwright.sync_api import sync_playwright
from PIL import Image
S=['button-metal','button-tab-pill','chat-composer','agent-chat-modes','chat-bubbles','chat-card','button-ghost-glass','hud-buttons','switch-row','home-chat']
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for s in S:
        pg=b.new_page(viewport={'width':1100,'height':760})
        pg.goto('http://127.0.0.1:8777/uikit/#/uikit?story='+s,wait_until='domcontentloaded');pg.wait_for_timeout(4500)
        pg.screenshot(path=f'/tmp/kit/k-{s}.png');pg.close()
    b.close()
W=Image.new('RGB',(1100*3+16,768*4),'#555')
for i,s in enumerate(S): W.paste(Image.open(f'/tmp/kit/k-{s}.png').convert('RGB'),((i%3)*1108,(i//3)*768))
W.resize((W.width*2//3,W.height*2//3)).save('/tmp/k.png')
