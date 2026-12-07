import numpy as np, os
from PIL import Image, ImageDraw, ImageFont
W=3840
def grad(h):
    yy,xx=np.mgrid[0:h,0:W].astype(np.float32)
    t=(xx/W*0.5+yy/h*0.5)[...,None]
    c0=np.array([4,12,36],np.float32); c1=np.array([12,36,92],np.float32)
    img=c0+(c1-c0)*t
    def glow(cx,cy,r,col,a):
        d=np.sqrt((xx-cx*W)**2+(yy-cy*h)**2)/(r*W); m=np.exp(-d*d*2.2)*a/255.0
        return m[...,None]*np.array(col,np.float32)
    img+=glow(0.9,0.2,0.4,(19,104,232),110)+glow(0.1,1.0,0.3,(46,158,107),50)+glow(0.55,0.0,0.3,(246,194,43),30)
    return Image.fromarray(np.clip(img,0,255).astype(np.uint8))
F=lambda p,s: ImageFont.truetype(p,s)
LB='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; LR='/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
ETH=os.path.expanduser('~/.fonts/NotoSansEthiopic-700.ttf')
GOLD=(246,194,43); BLUE=(90,162,255); GREEN=(34,194,122)
def tri(d,x,y,h):
    d.rectangle((x,y,x+420,y+h),fill=GOLD); d.rectangle((x+440,y,x+680,y+h),fill=BLUE); d.rectangle((x+700,y,x+820,y+h),fill=GREEN)
# header
H=500
im=grad(H); d=ImageDraw.Draw(im,'RGBA')
logo=Image.open('logo-etel_hd.png').convert('RGBA').resize((380,380),Image.LANCZOS)
d.ellipse((110,60,110+380,60+380),fill=(6,18,48,255),outline=GOLD,width=6)
im.paste(logo,(110,60),logo)
d.text((560,110),"ETEL FAMILY TECHNOLOGY",font=F(LB,92),fill=(255,255,255,255))
d.text((560,215),"AND BUSINESS GROUP",font=F(LB,92),fill=(255,255,255,255))
d.text((560,335),"ኢትኤል ቤተሰብ ቴክኖሎጂ እና ቢዝነስ ግሩፕ",font=F(ETH,70),fill=(201,216,255,255))
d.rectangle((0,H-34,W,H-28),fill=GOLD+(255,))
tri(d,0,H-28,28); d.rectangle((820,H-28,W,H),fill=(246,194,43,60))
im.convert('RGB').save('lh_header.jpg',quality=93,subsampling=0)
# footer
Hf=190
im=grad(Hf); d=ImageDraw.Draw(im,'RGBA')
d.rectangle((0,0,W,10),fill=GOLD+(255,)); tri(d,0,10,12)
d.text((110,70),"Trust  ·  Heritage  ·  Modern Execution",font=F(LB,62),fill=GOLD+(255,))
txt="Hawassa, Ethiopia   |   etel.et"
f=F(LR,62); tw=d.textlength(txt,font=f); d.text((W-110-tw,70),txt,font=f,fill=(201,216,255,255))
im.convert('RGB').save('lh_footer.jpg',quality=93,subsampling=0)
print('ok')
