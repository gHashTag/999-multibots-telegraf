exec(open('/tmp/kit/tg.py').read().split("with sync_playwright")[0])
with sync_playwright() as p:
    br=p.chromium.launch()
    for w,u in ((390,'/chat'),(390,'/chat?c=tabtelegram'),(1440,'/chat')):
        c,pg,e=ctx(br,w)
        c.add_init_script("if(!localStorage.getItem('vibee-agent-chat~tabtelegram'))localStorage.setItem('vibee-agent-chat~tabtelegram',%s)"%json.dumps(json.dumps(seed)))
        pg.goto('https://app.t27.ai'+u);pg.wait_for_timeout(3500)
        print(w,u,pg.evaluate("""()=>{const r=s=>{const e=document.querySelector(s);if(!e)return s+' none';const b=e.getBoundingClientRect(),c=getComputedStyle(e);return s+' '+[b.top,b.bottom,b.height].map(Math.round)+' h:'+c.height+' pb:'+c.paddingBottom+' ov:'+c.overflow+' fd:'+c.flexDirection};return ['.chat-page','.chat-body','.chat-main','.chat-input-area','.studio-bar','.chat-input-container','nav[class*=tab]','.telegram-tab-bar','.conv-row','.conv-row__open','.conv-row__title'].map(r).join('\\n')+'\\n'+[...document.querySelectorAll('nav')].map(n=>n.className+' '+Math.round(n.getBoundingClientRect().top)).join(';')}"""))
    br.close()
