import sys;sys.path.insert(0,'/home/claude/hx')
import s as S,inspect,json
src=inspect.getsource(S.shoot).replace("reduced_motion='reduce',","reduced_motion='reduce',")
mock=json.load(open('/tmp/kit/mock.json'))
src=src.replace("                    if '/api/' in u or","                    LOG.append(u)\n                    for k,v in MOCK.items():\n                        if k in u: return r.fulfill(json=v)\n                    if '/api/' in u or")
src=src.replace("assert r.request.headers.get('x-agent-key','').startswith('tri_')","m=m or 'x'")
i=src.index("                ov=pg.evaluate(")
src=src[:i]+"""                pg.wait_for_timeout(1500)
                for sel in ACT.get(name,[]):
                    try: pg.click(sel,timeout=1500);pg.wait_for_timeout(500)
                    except Exception as e: print('act',sel,str(e)[:90])
                pg.screenshot(path=f'/tmp/kit/{name}-{w}.png')
                rep=pg.evaluate(CHK)
                print(name,w,'over',pg.evaluate("document.documentElement.scrollWidth-innerWidth"),errs[:2],rep);c.close()
        br.close()
"""
CHK=open('/tmp/kit/chk.js').read()
LOG=[];ns=dict(vars(S),MOCK=mock,LOG=LOG,CHK=CHK,ACT={'chatlist':['text=Чаты']});exec(src,ns)
ALL={'script':('/generate/script?user=1&bar=1',1),'image':('/generate/image?user=1&bar=1',1),'video':('/generate/video?user=1&bar=1',1),'audio':('/generate/audio?user=1&bar=1',1),'avatar':('/generate/avatar?user=1&bar=1',1),'feed':('/feed?user=1&bar=1',1),'chat':('/chat?user=1&bar=1',1),'browser':('/browser?user=1&bar=1',1),'agents':('/agents?user=1&bar=1',1),'me':('/p/playra?user=1&bar=1',1),'guest':('/p/other?user=1&bar=1',1)}
a=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1]!='all' else list(ALL)
w=tuple(int(x) for x in sys.argv[2].split(',')) if len(sys.argv)>2 else (1440,768,360)
ns['shoot']([(n,ALL[n][0],ALL[n][1],'') for n in a],widths=w)
if len(sys.argv)>3: print('\n'.join(sorted({x.split('?')[0] for x in LOG if '/api/' in x or 'json' in x})))
