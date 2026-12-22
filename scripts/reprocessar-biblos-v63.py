from PIL import Image, ImageFilter
import numpy as np, os, json
from scipy import ndimage
refs=os.path.expanduser('~/workspace/biblibooks/biblos-3d-refs')
out='/tmp/biblo7/new'; os.makedirs(out,exist_ok=True)
VIEWS={'firuxye':3,'laenare':3,'yukiro':3,'zahara':3,'numi':0,'noxie':3,'raiko':3,'takie':3,'fulgor':3,'zymera':3,'nyther':3,'ignis':3,'lhama':3,'cachalote':1,'wombat':3,'chinchila':3,'ophelia':3,'maracaty':0,'tatu-canastra':3,'arara-azul':3,'cisne-negro':3,'albatroz':3,'kodama':3,'jorogumo':3}
def splits(mask):
    col=mask.sum(axis=0).astype(float)
    col=np.convolve(col,np.ones(15)/15,mode='same')
    W=len(col); pts=[0]
    for i in (1,2,3):
        c=int(W*i/4); lo,hi=int(c-W*0.13),int(c+W*0.13)
        pts.append(lo+int(np.argmin(col[lo:hi])))
    return pts+[W]
def cutout(sheet,view,thr=240):
    im=Image.open(sheet).convert('RGB'); a=np.asarray(im).astype(np.int16)
    dist=255-a.min(axis=2)  # 0=white
    mask=dist>18
    sp=splits(mask); x0,x1=sp[view],sp[view+1]
    crop=im.crop((max(0,x0-6),0,min(im.width,x1+6),im.height))
    a=np.asarray(crop).astype(np.float32)
    mn=a.min(axis=2); mx=a.max(axis=2)
    cand=(mn>thr)&((mx-mn)<16)  # near-pure-white neutral = bg candidate
    lab,n=ndimage.label(cand)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(border))
    # enclosed near-white pockets inside the figure bbox (between legs etc.) are bg too
    fg0=~bg; ys0,xs0=np.where(fg0)
    for i in range(1,n+1):
        if i in border: continue
        yy,xx=np.where(lab==i)
        if len(yy)<0.02*cand.size and xs0.min()<xx.mean()<xs0.max() and yy.mean()>ys0.min()+0.82*(ys0.max()-ys0.min()):
            bg[lab==i]=True
    # binary mask + narrow feather (no aggressive unmix -> no dark patches/holes)
    from PIL import ImageFilter as _F
    mask_img=Image.fromarray((~bg).astype(np.uint8)*255)
    alpha=np.asarray(mask_img.filter(_F.GaussianBlur(1.1))).astype(np.float32)
    alpha[bg & (ndimage.distance_transform_edt(bg)>3)]=0
    # remove stray specks: keep fg components big or inside main bbox
    fg=alpha>40
    lab2,n2=ndimage.label(fg)
    if n2>1:
        sizes=ndimage.sum(fg,lab2,range(1,n2+1))
        main=1+int(np.argmax(sizes))
        ys,xs=np.where(lab2==main); bbox=(xs.min()-30,ys.min()-30,xs.max()+30,ys.max()+30)
        for i,s in enumerate(sizes,1):
            if i==main: continue
            yy,xx=np.where(lab2==i)
            inside=bbox[0]<=xx.mean()<=bbox[2] and bbox[1]<=yy.mean()<=bbox[3]
            if s<400 and not inside: alpha[lab2==i]=0
            elif s<60: alpha[lab2==i]=0
    # decontaminate white fringe (unmix)
    af=(alpha/255)[...,None]
    rgb=np.where(af>0.55,(a-(1-af)*255)/np.maximum(af,0.55),a)
    rgba=np.dstack([np.clip(rgb,0,255),alpha]).astype(np.uint8)
    img=Image.fromarray(rgba,'RGBA')
    fg2=alpha>40; lab3,n3=ndimage.label(fg2)
    sizes=ndimage.sum(fg2,lab3,range(1,n3+1)); main=1+int(np.argmax(sizes))
    ys,xs=np.where(lab3==main)
    # include other sizable components overlapping main bbox expanded (detached tails/sparkles)
    keep=(lab3==main)
    for i,sz in enumerate(sizes,1):
        if i==main or sz<200: continue
        yy,xx=np.where(lab3==i)
        if xx.min()<xs.max()+15 and xx.max()>xs.min()-15 and yy.min()<ys.max()+15 and yy.max()>ys.min()-15:
            keep|=lab3==i
    arr=np.asarray(img).copy(); arr[~ndimage.binary_dilation(keep,iterations=3),3]=0
    img=Image.fromarray(arr,'RGBA')
    bbox=img.split()[3].point(lambda v:255 if v>12 else 0).getbbox()
    return img.crop(bbox), (x1-x0, im.height)
def finish(img,size=896,fill=0.94):
    scale=min(size*fill/img.width,size*fill/img.height)
    nw,nh=max(1,round(img.width*scale)),max(1,round(img.height*scale))
    r=img.resize((nw,nh),Image.LANCZOS)
    if scale>1.05: r=r.filter(ImageFilter.UnsharpMask(radius=2.2,percent=68,threshold=2))
    else: r=r.filter(ImageFilter.UnsharpMask(radius=1.6,percent=42,threshold=2))
    canvas=Image.new('RGBA',(size,size),(0,0,0,0))
    canvas.alpha_composite(r,((size-nw)//2,(size-nh)//2))
    return canvas
meta={}
for k,v in VIEWS.items():
    img,seg=cutout(f'{refs}/biblo-{k}.webp',v,thr=248 if k in ('ophelia','firuxye','lhama','tatu-canastra') else 240)
    fin=finish(img); p=f'{out}/biblo-{k}.webp'
    fin.save(p,'WEBP',quality=80,method=6)
    meta[k]={'view':v,'src_fig':img.size,'seg':seg,'bytes':os.path.getsize(p)}
    print(k,'view',v,'fig',img.size,os.path.getsize(p)//1024,'KB')
# yukiri: original cleaned only
im=Image.open(f'{refs}/photos/biblo-yukiri.webp').convert('RGBA')
bbox=im.split()[3].point(lambda v:255 if v>12 else 0).getbbox(); im=im.crop(bbox)
fin=finish(im); p=f'{out}/biblo-yukiri.webp'; fin.save(p,'WEBP',quality=80,method=6)
meta['yukiri']={'view':'original','src_fig':im.size,'bytes':os.path.getsize(p)}
print('yukiri original',im.size,os.path.getsize(p)//1024,'KB')
json.dump(meta,open('/tmp/biblo7/meta.json','w'),indent=1,default=str)
print('total KB',sum(m['bytes'] for m in meta.values())//1024)
