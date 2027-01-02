# Peaux des koïs et du poisson doré, peintes par calcul (aucune photo). Colonnes : museau -> queue ; lignes : dos (haut) -> ventre (bas).
import numpy as np; from scipy.ndimage import gaussian_filter as G, zoom; from PIL import Image
W,H=1024,320; u=np.linspace(0,1,W)[None,:].repeat(H,0); v=np.linspace(1,0,H)[:,None].repeat(W,1)   # v=1 : dos
def bruit(s,e,g): r=np.random.default_rng(g); o=np.zeros((H,W)); a=1;t=0
def bruit(g,ex,ey,o=4):
    r=np.random.default_rng(g); S=np.zeros((H,W)); t=0
    for k in range(o):
        n=r.random((int(ey*2**k)+3,int(ex*2**k)+3)); z=zoom(n,(H/(n.shape[0]-2.0),W/(n.shape[1]-2.0)),order=3)[:H,:W]; S+=z*.55**k; t+=.55**k
    return S/t
def s(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
c=lambda *a:np.array(a,float)/255
def mel(a,b,k): return a*(1-k[...,None])+b*k[...,None]
# écailles : un filet en quinconce sur le corps, pas sur la tête
nx,ny=46,13; X,Y=u*nx,v*ny; r0=np.full((H,W),9.); best=np.full((H,W),1e9)
for dj in (-1,0,1):
    for di in (-1,0,1,2):
        j=np.floor(Y*2)/2+dj*.5; j=np.round(j*2)/2; i=np.floor(X)-di+((j*2)%2)*.5; d=np.hypot((X-i)/1.02,(Y-j)/.60); ok=(d<1)&(i<best); best=np.where(ok,i,best); r0=np.where(ok,d,r0)
r0=np.minimum(r0,1); filet=s(.80,.97,r0); ecaille=1-r0; corps=s(.20,.245,u+.05*(v-.5)**2)*(1-s(.93,1,u))
def finir(im,nom,net=.16,tete=1):
    im=im*(1-.0*u[...,None]); im=im*(1-net*filet*corps)[...,None]*(1+.10*(ecaille*corps))[...,None]
    g=bruit(91,60,24,3); im=im*(.955+.09*g)[...,None]
    # ouïe, bouche, joue, ligne latérale
    o=np.exp(-((u-(.212-.9*(v-.47)**2*.28))/.0048)**2)*s(.12,.25,v)*(1-s(.74,.88,v)); im=im*(1-.42*o)[...,None]
    o2=np.exp(-((u-(.158-.25*(v-.45)**2))/.004)**2)*s(.2,.35,v)*(1-s(.6,.72,v)); im=im*(1-.16*o2)[...,None]
    b=np.exp(-((v-(.40-2.2*u))/.018)**2)*(1-s(.022,.045,u)); im=im*(1-.6*b)[...,None]
    n=np.exp(-(((u-.030)/.0042)**2+((v-.68)/.035)**2)); im=im*(1-.75*n)[...,None]
    l=np.exp(-((v-(.50+.05*np.cos(u*3.1)))/.007)**2)*corps*(.5+.5*np.sign(np.sin(u*nx*6.28))); im=im*(1-.18*l)[...,None]
    im=np.clip(im*(.90+.10*s(.0,.35,v))[...,None],0,1); Image.fromarray((im*255).round().astype('uint8')).save(nom+'-peau.webp',quality=90,method=6); return im
blanc=mel(np.ones((H,W,3))*c(238,233,222),c(252,250,245),s(.2,.7,v)); rouge=mel(np.ones((H,W,3))*c(232,70,28),c(214,38,20),s(.5,1,v)); noir=np.ones((H,W,3))*c(22,24,32)
def taches(L,g,am=.16):   # L : (centre u, demi-largeur, jusqu'où elle descend)
    k=np.zeros((H,W)); n=(bruit(g,9,4)-.5)*am*2.4; n2=(bruit(g+5,26,10,2)-.5)*.10
    for a,b,d in L: r=np.hypot((u-a)/b,np.clip((1.02-v)/(1-d),0,9)**1.0)+n+n2; k=np.maximum(k,1-s(.955,1.0,r))
    return G(k,.8)
hi=taches([(.095,.060,.66),(.315,.115,.36),(.575,.105,.44),(.815,.075,.50)],3); finir(mel(blanc,rouge,hi),'koi-kohaku')
hi=taches([(.10,.055,.60),(.40,.165,.30),(.735,.12,.42)],11); su=taches([(.26,.040,.66),(.50,.055,.60),(.66,.030,.74),(.86,.045,.70)],29,.34)
petit=bruit(44,30,9,2); su=np.maximum(su,s(.83,.845,petit)*corps*.9*s(.4,.6,v)); finir(mel(mel(blanc,rouge,hi),noir,su),'koi-sanke')
bleu=mel(np.ones((H,W,3))*c(150,180,196),c(58,98,140),s(.42,.95,v)); clair=mel(bleu,c(214,230,236),filet*corps*s(.35,.6,v)*.85); tete=1-s(.16,.24,u+.03*np.sin(v*9)); clair=mel(clair,np.array(c(206,218,222)),tete*.85)
ven=s(.44,.30,v) if False else 1-s(.25,.40,v+(bruit(7,10,3)-.5)*.16); joue=np.exp(-(((u-.13)/.055)**2+((v-.36)/.14)**2)*1.2); finir(mel(clair,c(226,92,40),np.clip(ven*.95*(1-.5*s(.8,1,u))+s(.35,.7,joue),0,1)),'koi-asagi',net=.0)
or_=mel(np.ones((H,W,3))*c(255,214,120),c(246,150,20),s(.25,.85,v)); or_=mel(or_,c(255,226,140),s(.15,.6,ecaille)*corps*.55); or_=mel(or_,c(255,196,84),(1-s(.17,.25,u))*.5); finir(or_,'poisson-dore',net=.34)
