exec(open('/tmp/kit/stu.py').read())
import numpy as np,io
from PIL import Image
with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for m in ('no-preference','reduce'):
        c,pg,e=ctx(br,360,m);pg.goto('https://app.t27.ai/chat?user=1&bar=1');pg.wait_for_timeout(900);pg.click('.studio-holidays button >> nth=0');pg.wait_for_timeout(7000)
        f=[x for x in pg.frames if 'deck.html' in x.url][0]
        f.evaluate("()=>{window.__log=[];const d=window.T27Dust,o=d.at;try{Object.defineProperty(d,'at',{value(x,j){window.__log.push([+Number(x).toFixed(3),!!j]);return o.apply(d,arguments)}})}catch(e){__log.push(String(e))}}")
        pg.click('.studio-turn button >> nth=1');pg.wait_for_timeout(500);pg.screenshot(path=f'/tmp/kit/mo-{m}.png');pg.wait_for_timeout(2500)
        print(m,f.evaluate("()=>[window.__log.length,JSON.stringify(window.__log.slice(0,14)),scrollY,document.documentElement.scrollHeight,innerHeight]"),pg.locator('.studio-turn span').first.inner_text());c.close()
    br.close()
