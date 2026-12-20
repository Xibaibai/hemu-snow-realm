"""Generate tileable snow, rock and ice maps for real-time rendering."""
import bpy, numpy as np
from pathlib import Path
out=Path(__file__).resolve().parent/'assets'
n=512
rng=np.random.default_rng(63)
freq=np.fft.fftfreq(n)
fx,fy=np.meshgrid(freq,freq)
u,v=np.meshgrid(np.arange(n)/n,np.arange(n)/n)
def noise(sx,sy):
    white=rng.normal(size=(n,n))
    filt=np.exp(-2*np.pi**2*((fx*sx)**2+(fy*sy)**2))
    a=np.fft.ifft2(np.fft.fft2(white)*filt).real
    return a/(a.std()+1e-8)
def save(name,arr):
    arr=np.clip(arr,0,1)
    if arr.ndim==2:arr=np.repeat(arr[:,:,None],3,axis=2)
    rgba=np.ones((n,n,4),dtype=np.float32);rgba[:,:,:3]=arr
    im=bpy.data.images.new(name,width=n,height=n,alpha=True)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw=str(out/(name+'.png'));im.file_format='PNG';im.save()
    bpy.data.images.remove(im)
def normal(h,strength):
    dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.5*strength
    dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.5*strength
    vec=np.stack([-dx,-dy,np.ones_like(h)],axis=2)
    return vec/np.linalg.norm(vec,axis=2)[:,:,None]*.5+.5
drift=noise(29,7)*.5+noise(13,3)*.19+noise(3,2)*.055+noise(.8,.8)*.015
save('snow-normal',normal(drift,3.2))
rock=noise(19,8)*.46+noise(7,4)*.25+noise(2,2)*.12+noise(.6,.6)*.04
vein=np.abs(np.sin(2*np.pi*(u*5+v*3)+noise(14,14)*.52))
tone=np.clip(.49+rock*.14+vein*.12,0,1)
save('rock-color',np.stack([.24+tone*.29,.26+tone*.29,.3+tone*.29],axis=2))
save('rock-normal',normal(rock+vein*.15,4.5))
ice=noise(22,4)*.31+noise(8,2)*.12+noise(1,1)*.025
save('ice-normal',normal(ice,3))
print('SURFACES_OK')

