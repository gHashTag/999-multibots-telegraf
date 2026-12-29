import sys,json,os;sys.path.insert(0,'/home/claude/hx')
import s as S
from playwright.sync_api import sync_playwright
PUB='/home/claude/vt/apps/vibee-editor/player/public'
mock=json.load(open('/tmp/kit/mock.json'));CHK=open('/tmp/kit/chk.js').read()
CT={'.html':'text/html','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.wasm':'application/wasm'}
PLAN={"title":"Кофейня у дома","slides":[{"head":"Мысль %d"%i,"text":"Гость приходит за кофе, а возвращается за тем, как его встретили."} for i in range(1,7)]}
def ctx(br,w,motion='no-preference'):
    c=br.new_context(viewport={'width':w,'height':900 if w>400 else 760},reduced_motion=motion,device_scale_factor=1,accept_downloads=True);pg=c.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    if '--tg' in sys.argv: c.add_init_script("window.Telegram={WebApp:{initData:'query_id=1&user=%7B%22id%22%3A111%7D&hash=aa',initDataUnsafe:{user:{id:111,first_name:'Dmitrii',username:'playra'}},platform:'ios',version:'8.0',ready(){},expand(){},onEvent(){},offEvent(){},isVersionAtLeast(){return true},colorScheme:'dark',themeParams:{},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},MainButton:{show(){},hide(){}}}}")
    def h(r):
        u=r.request.url;path=u.split('app.t27.ai')[-1].split('?')[0].split('#')[0]
        if '/__h/' in u: return r.fulfill(path='/home/claude/hx/out/'+u.split('/__h/')[1])
        if 'fonts.g' in u or 'telegram.org' in u: return r.abort()
        if path.startswith('/kit/') or path=='/gift.html':
            f=PUB+path
            return r.fulfill(body=open(f,'rb').read(),content_type=CT.get(os.path.splitext(f)[1],'application/octet-stream')) if os.path.exists(f) else r.fulfill(status=404,body='')
        if path=='/api/crew': return r.fulfill(json=dict(ok=True,crew=dict(hermes=dict(awake=True),dsh=dict(awake=True))) if r.request.method=='GET' else dict(ok=True,text='Готово. Проверил сервер: все **службы** работают.'))
        if path=='/api/agent/models': return r.fulfill(json=dict(ok=True,models=[dict(id='auto',up=True),dict(id='deepseek-v4.1-flash-free',up=True)]))
        if path.startswith('/api/agent') and r.request.method=='POST':
            b=json.loads(r.request.post_data or '{}');print('POST',path,{k:str(v)[:60] for k,v in b.items()})
            if b.get('task')=='plan': return r.fulfill(json=dict(ok=True,text=json.dumps(PLAN),model='DeepSeek',rung='zen'))
            if b.get('task')=='draw': return r.fulfill(json=dict(ok=True,text='<svg viewBox="0 0 120 80"><circle cx="60" cy="40" r="30"/><path d="M30 40L90 40"/></svg>'*b['n'],model='DeepSeek',rung='zen'))
        for k,v in mock.items():
            if k in u: return r.fulfill(json=v)
        if '/api/' in u or '/mcp' in u: return r.fulfill(status=404,json=dict(error='nf'))
        if r.request.resource_type=='document': return r.fulfill(content_type='text/html',body='<!doctype html><html lang=ru><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/__h/app.css><style>'+S.FONT+'</style><body><div id=root></div><script type=module src=/__h/app.js></script>')
        return r.fulfill(status=404,body='')
    c.route('**/*',h);return c,pg,errs
def rep(pg,name,w,errs):
    pg.screenshot(path=f'/tmp/kit/{name}-{w}.png');print(name,w,'over',pg.evaluate("document.documentElement.scrollWidth-innerWidth"),errs[:3],pg.evaluate(CHK))
