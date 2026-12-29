import sys
from PIL import Image
n=sys.argv[1].split(',');W=[]
a=[Image.open(f'/tmp/kit/{x}-1440.png').convert('RGB').resize((864,540)) for x in n]
b=[Image.open(f'/tmp/kit/{x}-360.png').convert('RGB') for x in n]
c=Image.new('RGB',(2*870+0,((len(n)+1)//2)*546),'#345')
for i,x in enumerate(a): c.paste(x,(i%2*870,i//2*546))
c.save('/tmp/w.png')
c=Image.new('RGB',(len(n)*366,760),'#345')
for i,x in enumerate(b): c.paste(x,(i*366,0))
c.save('/tmp/m.png')
