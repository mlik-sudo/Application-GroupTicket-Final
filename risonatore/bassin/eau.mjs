// Eau, lumière et matières. Tout est calculé en direct, sauf le décor (rendu une fois dans Blender).
import * as T from './lib/three.module.min.js';

export const SOLEIL = new T.Vector3(.22, 1, .20).normalize();
export const TUILE = 1.7;               // taille en mètres du motif de caustiques qui se répète
export const NB_OMBRES = 32;

export const commun = {
  temps: { value: 0 }, caustiques: { value: null }, soleil: { value: SOLEIL },
  nbOmbres: { value: 0 }, brume: { value: null }, taille: { value: new T.Vector2(1, 1) },
  pieds: { value: Array.from({ length: 12 }, () => new T.Vector4(0, -9, 0, 0)) },   // ombre de contact des étoiles de mer
  ombres: { value: Array.from({ length: NB_OMBRES }, () => new T.Vector4(0, -9, 0, 0)) },
  ombresDir: { value: Array.from({ length: NB_OMBRES }, () => new T.Vector4(1, 0, 0, 0)) },
};

// Le faisceau qui passe DEVANT un poisson ou une algue : pris dans l'image des faisceaux, donc doux et sans clignotement.
const VOILE = `uniform sampler2D brume; uniform vec2 taille; vec3 voile(vec3 p){ return vec3(.10,.27,.42)*texture2D(brume,gl_FragCoord.xy/taille).r*.27*smoothstep(1.,9.,distance(p,cameraPosition)); }
`;
export const GLSL_EAU = /* glsl */`
uniform float temps; uniform sampler2D caustiques; uniform vec3 soleil;
const vec3 ABS = vec3(.120,.074,.046);                 // l'eau mange le rouge d'abord
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 sol2(vec3 p){ return (p.xz - soleil.xz/soleil.y*p.y)/${TUILE.toFixed(1)}; }
float caustique(vec3 p, float flou){
  float a=textureLod(caustiques, sol2(p), flou).r;
  float b=textureLod(caustiques, mat2(.83,.56,-.56,.83)*sol2(p)*1.47+vec2(.37,.11), flou+.3).r;
  return a*.55+b*.45;
}
vec3 couleurEau(vec3 p){                              // lumière diffusée : claire en haut, sombre au fond
  float h=clamp(p.y/4.2,0.,1.);
  vec3 c=mix(vec3(.0032,.0060,.0270), vec3(.0080,.060,.126), h*h*.85+h*.15);
  return c*(.72+.28*smoothstep(4.,-1.,abs(p.x-.4)));
}
vec3 dansEau(vec3 col, vec3 p, vec3 oeil){
  float d=distance(p,oeil); vec3 t=exp(-ABS*max(0.,d-2.2)*(1.15+.10*max(0.,d-5.)));
  vec3 m=mix(oeil,p,.72);
  return col*t+couleurEau(m)*(1.-exp(-vec3(.20,.205,.20)*max(0.,d-2.2)));
}
float rayons(vec3 oeil, vec3 p, int n, float g){       // vrais faisceaux : on échantillonne la lumière le long du regard
  float s=0.; float d=min(distance(p,oeil),9.); vec3 dir=normalize(p-oeil);
  for(int i=0;i<n;i++){ float k=(float(i)+.5)/float(n)*(d-1.)+1.; vec3 q=oeil+dir*k;
    float c=caustique(q,4.3); s+=max(0.,c-.80)*1.35*exp(-k*.10)*smoothstep(-.6,3.4,q.y); }
  return s/float(n)*(d/8.);
}
vec3 pellicule(vec3 c){                                // réponse de film + sRGB
  c*=1.9; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.);
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}`;

// --- Caustiques : une nappe de vagues réfracte la lumière ; là où les rayons se serrent, ça brille.
export function creerCaustiques(rendu) {
  const cible = new T.WebGLRenderTarget(512, 512, { type: T.HalfFloatType, format: T.RGBAFormat, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false });
  const n = 128, geo = new T.PlaneGeometry(1.5, 1.5, n, n);
  const mat = new T.ShaderMaterial({
    uniforms: { temps: commun.temps }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, side: T.DoubleSide,
    vertexShader: `uniform float temps; varying vec2 a,b;
      vec2 pente(vec2 p){ vec2 g=vec2(0.); vec2 k; float w;
        #define V(X,Y,A,S,F) k=vec2(X,Y); w=6.28318*dot(k,p)+temps*S+F; g+=k*A*cos(w+.6*sin(w));
        V(1.,2.,.0125,.62,0.) V(-2.,1.,.0115,.71,1.7) V(3.,-1.,.0072,.93,4.1) V(1.,-3.,.0070,-.88,2.2)
        V(4.,3.,.0036,1.27,.4) V(-3.,4.,.0036,1.21,5.2) V(5.,-2.,.0024,-1.42,3.3) V(-1.,6.,.0021,1.55,1.1) V(6.,5.,.0011,1.9,2.6)
        return g; }
      void main(){ vec2 p=position.xy+.5; a=p; b=p-pente(p)*1.02; gl_Position=vec4(b*2.-1.,0.,1.); }`,
    fragmentShader: `varying vec2 a,b; void main(){ float o=abs(determinant(mat2(dFdx(a),dFdy(a)))), n=abs(determinant(mat2(dFdx(b),dFdy(b)))); gl_FragColor=vec4(vec3(min(o/max(n,1e-9),9.)),1.); }`,
  });
  const scene = new T.Scene(), cam = new T.Camera(), maille = new T.Mesh(geo, mat); maille.frustumCulled = false; scene.add(maille);
  commun.caustiques.value = cible.texture;
  return () => { rendu.setRenderTarget(cible); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(scene, cam); rendu.setRenderTarget(null); };
}

// --- Décor : photo de synthèse (ambiance + soleil séparés) et sa profondeur, pour que les poissons passent derrière les roches.
export function matiereDecor(t) {
  return new T.ShaderMaterial({
    uniforms: { ...commun, amb: { value: t.amb }, sun: { value: t.sun }, prof: { value: t.prof }, cadre: { value: new T.Vector4(0, 0, 1, 1) }, oeil: { value: new T.Vector3() }, base: { value: new T.Matrix4() }, demi: { value: new T.Vector2() }, pn: { value: new T.Vector2(.3, 30) } },
    vertexShader: `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: GLSL_EAU + `
      uniform sampler2D amb,sun,prof; uniform sampler2D brume; uniform vec2 taille; uniform vec4 pieds[12]; uniform vec4 cadre; uniform vec3 oeil; uniform mat4 base; uniform vec2 demi,pn;
      uniform int nbOmbres; uniform vec4 ombres[${NB_OMBRES}], ombresDir[${NB_OMBRES}]; varying vec2 v;
      float lire(ivec2 i){ vec2 c=texelFetch(prof,i,0).rg; return (c.r*255.*256.+c.g*255.)/65535.; }   // profondeur sur 16 bits
      float bord=0.,zf=1.; float profondeur(vec2 u){ ivec2 n=textureSize(prof,0); vec2 q=u*vec2(n)-.5; ivec2 i=ivec2(floor(q)); vec2 f=fract(q); ivec2 m=n-1;
        float a=lire(clamp(i,ivec2(0),m)),b=lire(clamp(i+ivec2(1,0),ivec2(0),m)),c=lire(clamp(i+ivec2(0,1),ivec2(0),m)),d=lire(clamp(i+1,ivec2(0),m));
        float lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d)); bord=smoothstep(.006,.02,hi-lo); zf=1./(lo*(1.-1./20.)+1./20.); float e=hi-lo<.012?mix(mix(a,b,f.x),mix(c,d,f.x),f.y):(f.y<.5?(f.x<.5?a:b):(f.x<.5?c:d));
        return 1./(e*(1.-1./20.)+1./20.); }
      void main(){
        vec2 u=cadre.xy+v*cadre.zw;
        float z=profondeur(u);
        vec3 p=(base*vec4((u*2.-1.)*demi*z,-z,1.)).xyz;
        vec3 A=pow(texture2D(amb,u).rgb,vec3(2.2)), S=pow(texture2D(sun,u).rgb,vec3(2.2));
        float net=mix(caustique(p,1.5+z*.13),1.,max(smoothstep(4.6,8.,z)*.85,bord*.8));
        float roche=smoothstep(.12,.40,p.y); net=max(0.,net-1.)/(1.+mix(.42,1.1,roche)*max(0.,net-1.))*mix(.58,.38,roche)+min(net,1.);   // des filets fins, jamais brûlés
        float ombre=1.;
        for(int i=0;i<${NB_OMBRES};i++){ if(i>=nbOmbres) break; vec4 o=ombres[i]; float h=o.y-p.y; if(o.w<=0.||h<0.) continue;
          vec2 d=p.xz-(o.xz-soleil.xz/soleil.y*h); vec2 f=ombresDir[i].xy; d=vec2(dot(d,f),dot(d,vec2(-f.y,f.x)));
          float r=length(d/vec2(o.w*.5+h*.05,o.w*ombresDir[i].w+h*.05)); ombre*=1.-ombresDir[i].z*exp(-r*r*1.3)/(1.+h*.35); }
        float ao=1.; for(int i=0;i<12;i++){ vec4 o=pieds[i]; if(o.w<=0.) continue; vec3 d=(p-o.xyz)/o.w; float r=dot(d,d); if(r<2.) ao*=1.-.66*exp(-r*3.6); }
        vec3 col=A*.236*mix(1.,ombre,.45)+S*.80*ombre*(.34+.60*net)*mix(1.,net,.25)*mix(vec3(.96,1.,.90),vec3(.84,1.,.96),clamp(net-1.,0.,1.));
        col*=ao; col*=mix(1.,.80,roche); col=max(vec3(0.),mix(vec3(dot(col,vec3(.33))),col,mix(1.,1.24,roche*smoothstep(8.,5.,z))));   // roches : moins de blanc, plus de violet
        col*=mix(vec3(.98,.92,.86),vec3(1.),clamp(p.y/.5,0.,1.));
        col=mix(col,vec3(dot(col,vec3(.33)))*vec3(.35,.8,1.2)*.35,smoothstep(1.6,3.4,p.y)*smoothstep(7.,10.,z)*.9);   // en haut au loin, la paroi se perd dans l'eau
        col/=1.+dot(col,vec3(.33))*9.*smoothstep(5.,7.5,z);          // l'eau adoucit les contrastes au loin
        col=dansEau(col,mix(p,oeil+(p-oeil)*(zf/z),bord),oeil);
        float g=grain(gl_FragCoord.xy);
        col+=vec3(.14,.30,.44)*texture2D(brume,gl_FragCoord.xy/taille).r*.50;
        // la surface, vue d'en dessous : une peau de lumière qui ondule tout en haut
        vec3 dir=normalize(p-oeil); if(dir.y>.10){ float ds=(4.05-oeil.y)/dir.y; vec2 q=oeil.xz+dir.xz*ds; float fl=clamp(ds*.16,0.,3.4);
          vec2 w=q/3.4+vec2(sin(temps*.13+q.y*.8),cos(temps*.11+q.x*.7))*.035; float a=textureLod(caustiques,w,2.1+fl).r*.6+textureLod(caustiques,w.yx*1.7+.3,2.3+fl).r*.4;
          float vu=smoothstep(.19,.40,dir.y)*exp(-ds*.10)*smoothstep(-1.2,.6,distance(p,oeil)-ds), so=exp(-dot((q-vec2(1.15,-3.6))/vec2(1.5,2.4),(q-vec2(1.15,-3.6))/vec2(1.5,2.4)));
          col+=vec3(.045,.26,.38)*vu*(.20+.34*pow(max(0.,min(a,2.6)-.35),1.4))+vec3(.55,.85,.88)*vu*so*(.10+.55*pow(min(a,2.4),1.6)*.5); }   // le soleil, deviné derrière les vagues
        vec2 q=v-.5; col*=1.-.85*dot(q,q);
        gl_FragColor=vec4(pellicule(col)+(g-.5)/160.,1.);
        gl_FragDepth=clamp((pn.y/(pn.y-pn.x))*(1.-pn.x/z),0.,1.);
      }`, depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth,
  });
}

// --- Faisceaux de lumière : flous par nature, donc calculés sur une petite image puis agrandis. C'est l'étape la plus lourde du bassin.
export function creerRayons(rendu, decor) {
  const cible = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }), u = decor.uniforms, t = new T.Vector2();
  const mat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...commun, prof: u.prof, cadre: u.cadre, oeil: u.oeil, base: u.base, demi: u.demi }, vertexShader: `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: GLSL_EAU + `uniform sampler2D prof; uniform vec4 cadre; uniform vec3 oeil; uniform mat4 base; uniform vec2 demi; varying vec2 v;
      void main(){ vec2 u=cadre.xy+v*cadre.zw; vec2 c=texelFetch(prof,ivec2(u*vec2(textureSize(prof,0))),0).rg; float z=1./((c.r*65280.+c.g*255.)/65535.*(1.-1./20.)+1./20.);
        gl_FragColor=vec4(rayons(oeil,(base*vec4((u*2.-1.)*demi*z,-z,1.)).xyz,20,0.)); }` });
  const scene = new T.Scene(), cam = new T.Camera(), plan = new T.Mesh(new T.PlaneGeometry(2, 2), mat); plan.frustumCulled = false; scene.add(plan); commun.brume.value = cible.texture;
  return () => { rendu.getDrawingBufferSize(t); commun.taille.value.copy(t); const w = Math.ceil(t.x / 4), h = Math.ceil(t.y / 4); if (cible.width !== w || cible.height !== h) cible.setSize(w, h); rendu.setRenderTarget(cible); rendu.render(scene, cam); rendu.setRenderTarget(null); };
}

// --- Poisson : peau photographique, dos éclairé par les caustiques, ventre dans l'ombre, reflets d'écailles.
const NAGE = `
attribute vec3 _fin,_piv; uniform vec4 corps; uniform vec3 enveloppe; varying float vT;
#ifdef BANC
attribute vec4 aPos,aRot,aMot;                         // un banc : un seul dessin, chaque poisson a sa place et son geste
#else
uniform vec4 moteur;
#endif
 centroid varying vec3 vN,vP,vL; centroid varying vec2 vU; varying float vF;
void main(){
  #ifdef BANC
  vec4 mo=vec4(aRot.w,aMot.xyz); vT=aMot.w;
  #else
  vec4 mo=moteur; vT=1.;
  #endif
  vec3 p=position,n=normal; float taille=corps.y, le=clamp((corps.x-p.x)/taille,0.,1.);
  float k=6.283185/corps.z, ph=mo.x-le*k, f=corps.w*mo.y;
  float u=clamp((le-.14)/.32,0.,1.), w=u*u*(3.-2.*u);
  float en=max(0.,dot(enveloppe,vec3(1.,le,le*le))), am=en*w;
  float gr=(en>0.?w*(enveloppe.y+2.*enveloppe.z*le):0.)+en*(6./.32)*u*(1.-u);
  if(abs(_fin.x-4.)<.5){ vec3 v=p-_piv.xzy; float a=-sign(p.z)*_fin.y*(.16+.22*sin(mo.w)); mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); p.xz=m*v.xz+_piv.xy; n.xz=m*n.xz; }
  float ech=max(0.,le-.18), pe=f*(gr*sin(ph)-am*k*cos(ph));
  p.z+=taille*f*am*sin(ph); n.x+=n.z*pe;
  #ifdef RAIE
    float en2=abs(p.y)/taille, c=mo.x-7.*le-3.*en2;
    p.z+=taille*.5*en2*en2*sin(c); n.y-=sign(p.y)*n.z*.5*en2*(2.*sin(c)-3.*en2*cos(c)); n.x-=n.z*3.5*en2*en2*cos(c);
    p=vec3(p.x,-p.z,p.y); n=vec3(n.x,-n.z,n.y);
  #endif
  float b=clamp(mo.z,-1.6,1.6);
  p.z+=taille*.30*b*ech*ech; n.x+=n.z*.60*b*ech;
  // le devant de la tête accompagne aussi le virage
  float av=max(0.,.18-le); p.z+=taille*.5*b*av*av;
  vL=vec3(le,p.y/taille,p.z/taille); vF=_fin.x>.5?1.:0.;
  vU=uv;
  #ifdef BANC
    float cy=cos(aRot.x),sy=sin(aRot.x),cz=cos(aRot.y),sz=sin(aRot.y),cx=cos(aRot.z),sx=sin(aRot.z);
    mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
    vec4 m=vec4(R*p*aPos.w+aPos.xyz,1.); vN=R*n;
  #else
    vec4 m=modelMatrix*vec4(p,1.); vN=mat3(modelMatrix)*n;
  #endif
  vP=m.xyz;
  gl_Position=projectionMatrix*viewMatrix*m;
}`;
const PEAU = GLSL_EAU + VOILE + `
uniform sampler2D peau; uniform float halo,presence,vif; uniform vec2 pix; uniform vec3 robe; centroid varying vec3 vN,vP,vL; centroid varying vec2 vU; varying float vF,vT;
void main(){
  vec4 t=texture2D(peau,vU); if(t.a<.12||presence<.02) discard;
  #ifdef BANC
    t.a=clamp((t.a-.42)/max(fwidth(t.a),.0001)+.5,0.,1.); if(t.a<.02) discard;   // bords lissés
  #endif
  vec3 a=pow(t.rgb,vec3(2.2)); a=max(vec3(0.),mix(vec3(dot(a,vec3(.33))),a,vif)); a=pow(a,vec3(1.22))*1.06*vT*robe;
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float nv=dot(N,V); if(nv<0.) N=vF>.5?-N:normalize(N-V*nv*1.02);   // au bord de la silhouette, on redresse la normale au lieu de la retourner : plus de liseré
  // relief des écailles tiré de la photo de peau
  float l0=dot(t.rgb,vec3(.33)), lx=dot(texture2D(peau,vU+vec2(pix.x,0.)).rgb,vec3(.33)), ly=dot(texture2D(peau,vU+vec2(0.,pix.y)).rgb,vec3(.33));
  vec3 px=dFdx(vP),py=dFdy(vP); vec2 ux=dFdx(vU),uy=dFdy(vU); vec3 Tn=normalize(px*uy.y-py*ux.y+1e-7), Bn=normalize(py*ux.x-px*uy.x+1e-7);
  float pres=smoothstep(8.,3.,distance(cameraPosition,vP));
  N=normalize(N-(Tn*(lx-l0)+Bn*(ly-l0))*1.5*pres*(1.-vF));
  float ndl=dot(N,soleil), c=mix(1.,min(caustique(vP,2.6),2.2),.12+.46*smoothstep(-.1,.8,N.y));   // vif sur le dos, doux sur les flancs
  float sol=max(0.,ndl*.86+.14);
  vec3 ciel=vec3(.30,.45,.48), fond=vec3(.135,.180,.200);          // la lumière rebondit sur le sable : le ventre n'est jamais noir
  vec3 lum=mix(fond,ciel,N.y*.5+.5)*.62+vec3(.92,1.,.93)*sol*(.20+c*.86)*1.25;
  #ifdef BANC
    lum*=.80;
  #else
  if(vF>.5) lum+=vec3(.5,.6,.55)*(.25+.5*c)*.5;
  #endif
          // nageoires translucides
  vec3 col=a*lum*.80*mix(1.,.70,smoothstep(.25,.95,N.y)*(1.-vF))*mix(vec3(1.),vec3(.66,.74,.80),smoothstep(.15,-.8,N.y)*(1.-vF));          // dos plus sombre, comme chez un vrai poisson
  // flancs argentés : reflet large de la surface + éclat serré
  vec3 H=normalize(soleil+V); float nh=max(0.,dot(N,H)), fr=pow(1.-max(.22,dot(N,V)),4.);
  float arg=smoothstep(.10,.5,l0)*(1.-vF);
  vec3 R=reflect(-V,N); float haut=smoothstep(-.1,.9,R.y);
  float br=.44;
  #ifdef BANC
    br=.26;                                                // de près comme de loin, la couleur du banc doit rester lisible
  #endif
  col+=br*vec3(.55,.85,.84)*(haut*(.025+.17*arg)+fr*.12)*(.45+.55*c);
  col+=br*vec3(.95,1.,.95)*(pow(nh,46.)*.55+pow(nh,9.)*.07)*c*(.35+arg);
  col*=mix(1.,.84,smoothstep(.2,-.85,N.y));
  float dl=distance(vP,cameraPosition); col*=mix(vec3(1.),vec3(.46,.84,.98),smoothstep(3.8,8.5,dl));
  col=dansEau(col,vP,cameraPosition); col=mix(col,couleurEau(vP),.34*smoothstep(3.8,8.5,dl));   // plus il est loin, plus l'eau le prend
  float g=grain(gl_FragCoord.xy);
  col+=voile(vP);
  col+=vec3(.35,.75,.62)*halo*(fr*1.1+.05);
  gl_FragColor=vec4(pellicule(col)+(g-.5)/160., smoothstep(.12,.62,t.a)*smoothstep(0.,1.,presence));
  #ifdef BANC
  gl_FragColor.a=t.a*smoothstep(0.,1.,presence);
  #endif
}`;
export function matierePoisson(texture, v, raie, banc, vif = 1.25, robe = [1, 1, 1]) {
  texture.anisotropy = 8; texture.colorSpace = T.NoColorSpace; texture.needsUpdate = true;
  return new T.ShaderMaterial({
    defines: { ...(raie && { RAIE: 1 }), ...(banc && { BANC: 1 }) }, vertexShader: NAGE, fragmentShader: PEAU, side: T.DoubleSide, transparent: !banc, alphaToCoverage: !!banc, depthWrite: true,
    uniforms: { ...commun, peau: { value: texture }, corps: { value: new T.Vector4(...v.bodyInfo) }, enveloppe: { value: new T.Vector3(...v.envelope) }, moteur: { value: new T.Vector4() }, halo: { value: 0 }, vif: { value: vif }, robe: { value: new T.Vector3(...robe) }, presence: { value: 1 }, pix: { value: new T.Vector2(1.5 / 1024, 1.5 / 640) } },
  });
}

// --- Plantes : la lumière traverse la lame ; nervure, taches et bord clair. Aucun reflet.
export const matiereAlgue = (bas, haut, genre) => new T.ShaderMaterial({
  side: T.DoubleSide, defines: { GENRE: genre }, uniforms: { ...commun, bas: { value: bas }, haut: { value: haut } },
  vertexShader: `uniform float temps; attribute vec2 _flex; varying vec3 vN,vP; varying vec2 vU; varying float vH,vT,vS;
    void main(){ vS=step(modelMatrix[3].y,.3); vec3 p=position; float s=_flex.x, b=s*s; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); float d=o.x*2.1+o.z*1.3, e=_flex.y*2.4;
      p.xz+=vec2(sin(.50*temps-2.4*s+d+e*.5)+.6*sin(.23*temps-1.2*s+d*2.)+.6,.7*cos(.38*temps-2.0*s+d+e))*.15*b; p.y-=.05*b;
      p+=normal*.012*b*sin(temps*.7+e*5.+s*8.);
      vH=s; vT=_flex.y; vU=uv; vec4 m=modelMatrix*vec4(p,1.); vP=m.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*m; }`,
  fragmentShader: GLSL_EAU + VOILE + `uniform vec3 bas,haut; varying vec3 vN,vP; varying vec2 vU; varying float vH,vT,vS;
    float al(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
    float br(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+1.),f.x),f.y); }
    void main(){ vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float c=mix(1.,min(caustique(vP,2.4),2.),.45*smoothstep(.1,.9,vH));
      float u=abs(vU.x), t1=br(vec2(vU.x*2.5+vT*40.,vH*16.)), t2=br(vec2(vU.x*9.+vT*90.,vH*60.));
      vec3 a=mix(bas,haut,smoothstep(.0,.85,vH))*(.70+.5*vT)*(.72+.38*t1+.22*t2);
      #if GENRE==0
        a*=mix(.62,1.,smoothstep(.03,.17,u)); a=mix(a,a*vec3(1.35,1.4,1.3),smoothstep(.72,1.,u)); a*=1.-.35*smoothstep(.70,.80,t1)*smoothstep(.3,.7,vH);
      #elif GENRE==1
        a=mix(mix(a*.35,vec3(.26,.19,.09),vS),a,smoothstep(.0,.13,vH));
        a=mix(a,a*vec3(1.5,1.1,.7),smoothstep(.75,1.,vU.y)*.6);
      #else
        a*=.86+.28*sin(vU.x*13.+vH*20.)*t1; a=mix(a,a*1.45,smoothstep(.65,1.,u));
      #endif
      float dessus=abs(N.y), face=abs(dot(N,V)), contre=pow(clamp(dot(-V,normalize(soleil+vec3(0.,0.,-.9)))*.5+.5,0.,1.),2.);
      float pied=smoothstep(GENRE==1?-.35:-.02,.42,vH);                                  // la touffe se fait de l'ombre à elle-même
      vec3 col=a*(vec3(.24,.36,.36)*(.55+.45*pied)+vec3(.92,1.,.86)*(.24+.34*dessus)*c*pied*1.2)+a*a*vec3(5.2,4.6,3.2)*contre*(.35+.65*face)*c*pied*.55;
      col=dansEau(col,vP,cameraPosition); float g=grain(gl_FragCoord.xy); col+=voile(vP);
      gl_FragColor=vec4(pellicule(col)+(g-.5)/160.,1.); }`,
});

// --- Anémones et étoiles de mer : du décor vivant, jamais compté comme un groupe.
export const matiereVivant = anemone => new T.ShaderMaterial({
  side: T.DoubleSide, defines: anemone ? { ANEMONE: 1 } : {}, uniforms: { ...commun },
  vertexShader: `uniform float temps; attribute vec4 color; attribute vec3 teinte; attribute float courbe;
    #ifdef ANEMONE
    attribute vec2 _flex;
    #endif
    centroid varying vec3 vN,vP,vA; centroid varying float vB,vO;
    void main(){ vec3 p=position,n=normal; float lum=dot(color.rgb,vec3(.33)); vB=0.; vO=color.a;
      #ifdef ANEMONE
        float s=_flex.x,b=s*s; vec3 o=instanceMatrix[3].xyz; float d=o.x*3.1+o.z*2.3;
        p.xz+=(vec2(sin(temps*.62+d+position.x*1.3),cos(temps*.51+d*1.7+position.z*1.4))*.20+vec2(sin(temps*1.1+position.z*4.+position.x*3.),cos(temps*.95+position.x*4.))*.07)*b; p.y-=.05*b*(1.+sin(temps*.4+d));
        vA=mix(teinte*.55,mix(teinte*.55,mix(teinte,vec3(1.,.14,.15),.30),s),step(.02,s))*(.55+.75*lum); vB=s;
      #else
        float ra=length(p.xz); p.y-=courbe*ra*ra; n.xz+=n.y*2.*courbe*p.xz; p.y+=.03*sin(ra*9.+instanceMatrix[3].x*20.)*ra; vA=teinte*(.45+1.5*max(lum,.34));
      #endif
      vec4 m=instanceMatrix*vec4(p,1.); vP=m.xyz; vN=mat3(instanceMatrix)*n; gl_Position=projectionMatrix*viewMatrix*m; }`,
  fragmentShader: GLSL_EAU + VOILE + `centroid varying vec3 vN,vP,vA; centroid varying float vB,vO;
    void main(){ if(vO<.6) discard; vec3 V=normalize(cameraPosition-vP),N=normalize(vN); float nv=dot(N,V); if(nv<0.)N=normalize(N-V*nv*1.02); float c=min(caustique(vP,2.2),1.9),l=max(0.,dot(N,soleil)); c=mix(1.,c,.6);
      vec3 col=vA*(mix(vec3(.10,.12,.13),vec3(.30,.42,.44),N.y*.5+.5)*.8+vec3(.95,1.,.93)*(l*.8+vB*.18)*(.22+.8*c));
      float f=pow(1.-max(0.,dot(N,V)),3.); col+=vA*f*vB*.35+vec3(.5,.8,.75)*pow(max(0.,dot(N,normalize(soleil+V))),30.)*.05*c;
      col=dansEau(col,vP,cameraPosition); float g=grain(gl_FragCoord.xy); col+=voile(vP);
      gl_FragColor=vec4(pellicule(col)+(g-.5)/160.,1.); }`,
});

// --- Particules en suspension : ce que l'œil attend d'une vraie eau.
export function creerNeige(n = 420) {
  const g = new T.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n * 2);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); a.set([r(), r()], i * 2); }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('al', new T.BufferAttribute(a, 2));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...commun, haut: { value: 800 } },
    vertexShader: GLSL_EAU + `attribute vec2 al; uniform float haut; varying float vA;
      void main(){ vec3 b=vec3(9.,4.4,9.); vec3 q=position*b; q+=vec3(sin(temps*.11+al.x*40.)*.35+temps*.012,-temps*(.008+.014*al.y)+sin(temps*.23+al.y*30.)*.07,cos(temps*.09+al.x*20.)*.3);
        q=mod(q,b)+vec3(-4.5,0.,-5.4); vec4 w=viewMatrix*vec4(q,1.); float d=-w.z; float flou=abs(d-3.8)*.0022;
        float t=(.0028+.0062*al.x*al.x)+flou; gl_PointSize=clamp(t*haut*1.18/d,1.,26.); 
        vA=(.10+.55*al.y)*min(1.,.00003/(t*t)+.05)*smoothstep(.5,1.4,d)*exp(-d*.24)*(.35+.9*caustique(q,2.)); gl_Position=projectionMatrix*w; }`,
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.72,.93,.86,vA*smoothstep(1.,.25,r)); }` });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; return o;
}
