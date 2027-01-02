# Le motif d'eau de l'en-tête : les mêmes vagues que le bassin, figées. Se répète sans couture.
import numpy as np; from scipy.ndimage import gaussian_filter as G; from PIL import Image
N=512; n=2600; a=(np.arange(n)+.5)/n; x,y=np.meshgrid(a,a); gx=np.zeros_like(x); gy=np.zeros_like(x)
for X,Y,A,F in [(1,2,.0125,0),(-2,1,.0115,1.7),(3,-1,.0072,4.1),(1,-3,.0070,2.2),(4,3,.0036,.4),(-3,4,.0036,5.2),(5,-2,.0024,3.3),(-1,6,.0021,1.1),(6,5,.0011,2.6)]:
    w=6.28318*(X*x+Y*y)+F+2.1; c=A*np.cos(w+.6*np.sin(w)); gx+=X*c; gy+=Y*c
h,_,_=np.histogram2d(((y-gy*1.02)%1).ravel(),((x-gx*1.02)%1).ravel(),bins=N,range=[[0,1],[0,1]]); h/=h.mean(); h=G(h,.9,mode='wrap'); k=np.clip((h-1.0)/2.8,0,1)**.8
o=np.zeros((N,N,4),'uint8'); o[...,:3]=255; o[...,3]=(k*255).round(); Image.fromarray(o).resize((420,420),Image.LANCZOS).save('risonatore/reflets.webp',quality=55,alpha_quality=60,method=6)
