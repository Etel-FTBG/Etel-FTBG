import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W,H=3840,2160
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def base():
    t=(xx/W*0.45+yy/H*0.55)
    c0=np.array([3,9,28],np.float32); c1=np.array([10,29,77],np.float32)
    img=c0+(c1-c0)*t[...,None]
    return img
def glow(img,cx,cy,r,col,a):
    d=np.sqrt((xx-cx*W)**2+(yy-cy*H)**2)/(r*W)
    m=np.exp(-d*d*2.2)*a/255.0
    img+=m[...,None]*np.array(col,np.float32)
def finish(img,name,frame=True,dots=True):
    im=Image.fromarray(np.clip(img,0,255).astype(np.uint8))
    d=ImageDraw.Draw(im,'RGBA')
    if dots:
        for y in range(120,H,120):
            for x in range(120,W,120):
                d.ellipse((x-2,y-2,x+2,y+2),fill=(150,175,230,22))
    if frame:
        d.rectangle((60,60,W-60,H-60),outline=(246,194,43,70),width=3)
        for (x,y,sx,sy) in [(60,60,1,1),(W-60,60,-1,1),(60,H-60,1,-1),(W-60,H-60,-1,-1)]:
            d.line((x,y,x+sx*160,y),fill=(246,194,43,235),width=6)
            d.line((x,y,x,y+sy*160),fill=(246,194,43,235),width=6)
    im.save(name,quality=92,subsampling=0)
# content
i=base(); glow(i,0.95,0.05,0.55,(19,104,232),95); glow(i,0.05,1.0,0.5,(246,194,43),38); glow(i,0.55,1.05,0.4,(46,158,107),34)
finish(i,'bg_content.jpg')
# cover
i=base(); glow(i,0.78,0.5,0.6,(19,104,232),120); glow(i,0.78,0.5,0.25,(246,194,43),55); glow(i,0.0,1.0,0.5,(46,158,107),50); glow(i,0.1,0.0,0.4,(246,194,43),30)
finish(i,'bg_cover.jpg')
# closing
i=base(); glow(i,0.8,0.55,0.55,(19,104,232),100); glow(i,0.8,0.55,0.22,(246,194,43),50); glow(i,0.1,1.0,0.5,(46,158,107),45)
finish(i,'bg_close.jpg')
# logos 2x
for f in ['logo-etel.png','logo-master.png']:
    im=Image.open(f); im.resize((im.width*3,im.height*3),Image.LANCZOS).save(f.replace('.png','_hd.png'))
