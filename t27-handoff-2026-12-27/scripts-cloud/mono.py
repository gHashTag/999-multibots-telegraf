import re,glob,sys,collections
R='/home/claude/vt/apps/vibee-editor/player/src/'
PAT=re.compile(r'#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+%?\s*)?\)')
def parse(m):
    if m[0]=='#':
        h=m[1:]
        if len(h)<5:h=''.join(c*2 for c in h)
        return [int(h[i:i+2],16) for i in(0,2,4)],(int(h[6:],16)/255 if len(h)==8 else 1)
    n=re.findall(r'[\d.]+%?',m);a=n[3] if len(n)>3 else '1'
    return [int(float(x)) for x in n[:3]],(float(a[:-1])/100 if a.endswith('%') else float(a))
def isbg(p): return 'background' in p or bool(re.search(r'^--.*(bg|surface|bgel)',p,re.I))
def conv(m,p):
    (r,g,b),a=parse(m);ch=max(r,g,b)-min(r,g,b)
    if ch<=2:return m
    L=.2126*r+.7152*g+.0722*b;mx=max(r,g,b)
    if mx>150 and ch>60:
        green=g>=r and g>b*1.05 and g-r>40; gold=r>170 and g>95 and b<120 and r-g<150
        if green: v=255 if min(r,b)>60 and r>40 else 248 if mx>225 else 200
        elif gold: v=208
        elif isbg(p) and a==1: v=51
        else: v=200
        if L>205 and not green: v=max(v,230)
        if a<1 and v>=200:
            v=255
            if p not in('color','fill','stroke'): a=round(a*.65,3)
    else: v=round(L)
    if a>=1: return '#%02x%02x%02x'%(v,v,v)
    return 'rgba(%d, %d, %d, %s)'%(v,v,v,('%.3f'%a).rstrip('0').rstrip('.'))
VARS={}
def lum(v):
    v=v.strip().replace('!important','').strip()
    m=re.match(r'var\((--[\w-]+)(?:\s*,\s*(.*))?\)$',v)
    if m:
        if m[1] in VARS: return lum(VARS[m[1]]) if VARS[m[1]]!=v else None
        return lum(m[2]) if m[2] else None
    if v in('white',):return 255
    if v in('black',):return 0
    ms=PAT.findall(v)
    if not ms or 'url(' in v:return None
    ls=[]
    for x in ms:
        (r,g,b),a=parse(x)
        if a<.7:return None
        ls.append(.2126*r+.7152*g+.0722*b)
    return sum(ls)/len(ls)
SKIP=re.compile(r'syntax|hljs|keyword|\.tok-',re.I)
def css(t):
    # comments kept byte for byte
    parts=re.split(r'(/\*.*?\*/)',t,flags=re.S);out=[]
    holes=[]
    def hole(m): holes.append(m[0]);return '\x00%d\x00'%(len(holes)-1)
    s=re.sub(r'/\*.*?\*/',hole,t,flags=re.S)
    def decl(m):
        p,v=m[2],m[3]
        if p.startswith('--') and re.match(r'\s*\d+\s*,\s*\d+\s*,\s*\d+\s*$',v):
            r,g,b=[int(x) for x in v.split(',')]
            if max(r,g,b)-min(r,g,b)>2:
                x=248 if g>=r and g>b else 200
                v=' %d, %d, %d'%(x,x,x)
        return m[1]+p+':'+PAT.sub(lambda c:conv(c[0],p.lower()),v)
    def block(m):
        if SKIP.search(m[1]):return m[0]
        return m[1]+'{'+re.sub(r'(^|[;{\s])((?:--)?[a-zA-Z][\w-]*)\s*:((?:[^;{}()]|\((?:[^()]|\([^()]*\))*\))*)',decl,m[2])+'}'
    s=re.sub(r'([^{};]*)\{([^{}]*)\}',block,s)
    return s,holes
def fix(s):
    n=[0]
    def block(m):
        b=m[2];bg=None
        for x in re.finditer(r'(?:^|[;\s])background(?:-color|-image)?\s*:([^;]*)',b): 
            l=lum(x[1]);bg=l if l is not None else bg
        c=re.search(r'((?:^|[;\s])color\s*:\s*)([^;]*)',b)
        if bg is None or 'background-clip: text' in b or '-webkit-text-fill' in b:return m[0]
        if c:
            l=lum(c[2])
            if l is None:return m[0]
            if bg>150 and l>120: n[0]+=1;return m[1]+'{'+b[:c.start(2)]+'#000'+b[c.end(2):]+'}'
            if bg<100 and l<60: n[0]+=1;return m[1]+'{'+b[:c.start(2)]+'#f8f8f8'+b[c.end(2):]+'}'
        return m[0]
    return re.sub(r'([^{};]*)\{([^{}]*)\}',block,s),n[0]
if __name__=='__main__':
    files=sorted(glob.glob(R+'**/*.css',recursive=True));st={}
    for f in files:
        t=open(f).read();s,h=css(t);st[f]=(t,s,h)
        if f.endswith(('index.css','design-system.css')):
            for a,b in re.findall(r'(--[\w-]+)\s*:\s*([^;]+);',s): VARS[a]=b
    tot=0
    for f,(t,s,h) in st.items():
        s,n=fix(s);tot+=n
        s=re.sub('\x00(\\d+)\x00',lambda m:h[int(m[1])],s)
        if s!=t: open(f,'w').write(s)
    print('contrast fixed',tot)
