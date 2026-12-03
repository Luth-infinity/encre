import sys; from PIL import Image
import numpy as np
ref=Image.open(sys.argv[1]).convert('RGB'); r=Image.open(sys.argv[2]).convert('RGBA')
bg=Image.new('RGBA',r.size,(0xE8,0xEA,0xEC,255)); bg.alpha_composite(r); im=bg.convert('RGB')
def bbox(img,thr):
    a=np.asarray(img).astype(int); m=(a[:,:,2]-a[:,:,1])>thr; m[:,int(m.shape[1]*0.95):]=False; ys,xs=np.nonzero(m); return xs.min(),ys.min(),xs.max(),ys.max()
rb=bbox(ref,25); ib=bbox(im,25)
sc=(rb[3]-rb[1])/(ib[3]-ib[1])
im2=im.resize((round(im.width*sc),round(im.height*sc)),Image.LANCZOS)
ox=round(ib[0]*sc)-rb[0]; oy=round(ib[1]*sc)-rb[1]
c=Image.new('RGB',ref.size,(0xE8,0xEA,0xEC)); c.paste(im2,(-ox,-oy))
out=Image.new('RGB',(ref.width*3,ref.height)); out.paste(ref,(0,0)); out.paste(c,(ref.width,0)); out.paste(Image.blend(ref,c,0.5),(ref.width*2,0))
out.save(sys.argv[3])
