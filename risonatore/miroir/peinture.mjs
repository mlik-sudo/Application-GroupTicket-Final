/* LA PEINTURE. Une vraie feuille mouillée, calculée par la carte graphique (WebGL2).
   Deux couches : ce qui est mouillé (pigment + eau) et ce qui est sec (pigment + épaisseur). L'eau coule d'un point à l'autre, emporte le pigment,
   s'arrête au bord sec et l'y dépose : c'est ce qui donne le liseré foncé d'une vraie aquarelle.
   Le pigment est une densité (ce que la couleur absorbe), donc deux couleurs se mélangent comme sur du papier, pas comme sur un écran.
   Unités : tout est donné en points d'écran (CSS) ; la feuille garde `ech` cases par point. */

const PLEIN = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;

const BRUIT = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;

// Le papier : r = grain (0 creux, 1 bosse), g = variation lente
const PAPIER = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 taille; out vec4 o; ${BRUIT}
void main(){ vec2 p=uv*taille; float a=vn(mat2(.8,.6,-.6,.8)*p*.34),b=vn(mat2(.6,-.8,.8,.6)*p*.17+19.),c=vn(p*.72+4.); float g=a*.4+b*.34+c*.26; o=vec4(clamp((g-.5)*1.5+.5,0.,1.),fbm(p*.018),0,1); }`;

// Un pas de la feuille mouillée. Chaque échange entre deux cases est calculé pareil des deux côtés : aucun pigment ne se perd.
const PAS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv;
uniform sampler2D W,D,P,M,E; uniform vec2 px; uniform vec2 pente; uniform float evap,depot,lever,bord,diff,sec;
layout(location=0) out vec4 oW; layout(location=1) out vec4 oD;
void main(){
  vec4 c=texture(W,uv), d=texture(D,uv); vec2 pap=texture(P,uv).rg; float rc=texture(M,uv).r, ec=texture(E,uv).r, hc=c.a; vec4 somme=vec4(0); float secs=0.;
  for(int i=0;i<4;i++){
    vec2 dir=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1), u=uv+dir*px; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue;
    vec4 n=texture(W,u); float hn=n.a, rn=texture(M,u).r, en=texture(E,u).r;
    float ouvert=step(abs(rc-rn),.1)*step(.1,min(rc,rn))*(1.-smoothstep(.25,.6,max(ec,en))); if(hn<.02) secs+=1.; if(ouvert<=0.) continue;
    vec2 pn=texture(P,u).rg; float g=(pap.r+pn.r)*.5, lent=(pap.g+pn.g)*.5, bas=min(hc,hn), haut=max(hc,hn);
    float seuil=(.16+.34*g+.5*max(0.,lent-.42))*sec; // l'eau ne gagne le papier sec que si elle pousse assez fort
    float k=ouvert*mix(smoothstep(seuil,seuil+.22,haut),1.,smoothstep(.015,.1,bas));
    float f=clamp(k*.2*((hn-hc)+dot(pente,-dir)*(hn+hc)*.5),-hc*.22,hn*.22);
    vec3 q=f>0.?n.rgb*(f/max(hn,1e-3)):c.rgb*(f/max(hc,1e-3));
    float v=clamp(bord*(hn-hc)*smoothstep(.01,.06,bas),-.07,.07)*ouvert; // le pigment file vers le bord plus vite que l'eau
    q+=v>0.?n.rgb*v:c.rgb*v;
    q+=diff*ouvert*smoothstep(.03,.3,bas)*(n.rgb-c.rgb);
    somme+=vec4(q,f);
  }
  vec4 w=max(c+somme,0.); w.a=max(0.,min(w.a,1.6)-evap*(1.+.9*secs)*step(.0001,w.a));
  float r=clamp(depot*(1.+.9*(.5-pap.r))+(w.a<.03?.25:0.),0.,1.); vec3 pose=w.rgb*r; w.rgb-=pose;
  vec3 leve=d.rgb*lever*smoothstep(.1,.7,w.a); d.rgb+=pose-leve; w.rgb+=leve; if(w.a<=0.&&dot(w.rgb,vec3(1))<.0008){ d.rgb+=w.rgb; w=vec4(0); }
  oW=w; oD=d; }`;

// Des gouttes : beaucoup à la fois. geste : 0 mouillé (s'ajoute), 1 couvrant (gouache)
const GOUTTE_V = `#version 300 es
in vec2 q; in vec4 a; in vec4 b; in vec4 c; uniform vec2 taille; out vec2 l; out vec2 pos; flat out vec2 centre; flat out vec4 pig; flat out vec4 inf;
void main(){ float R=a.z*1.25, t=b.w; l=q*1.25; vec2 p=vec2(q.x*R*c.x,q.y*R); p=vec2(p.x*cos(t)-p.y*sin(t),p.x*sin(t)+p.y*cos(t)); pos=a.xy+p; centre=a.xy; pig=vec4(b.rgb,a.w); inf=vec4(c.yzw,a.z); gl_Position=vec4(pos/taille*2.-1.,0,1); }`;
const GOUTTE_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 l; in vec2 pos; flat in vec2 centre; flat in vec4 pig; flat in vec4 inf; uniform vec2 taille; uniform sampler2D P,M,E,C; uniform int geste; uniform float murs,cas; out vec4 o; ${BRUIT}
void main(){ vec2 u=pos/taille; float graine=inf.x, dur=inf.y, net=inf.z, r=length(l); float ang=atan(l.y,l.x);
  r+=(vn(vec2(cos(ang),sin(ang))*1.7+graine)-.5)*.34*net+(vn(pos*.09+graine)-.5)*.16*net+(texture(P,u).r-.5)*.12*net;
  float f=dur>1.5?1.-smoothstep(1.-6./max(inf.w*4.,8.),1.,r):mix(pow(max(0.,1.-r*r),1.3),1.-smoothstep(.72,1.,r),dur); if(f<=0.) discard;
  float rc=texture(M,centre/taille).r; if(rc<.1||texture(M,u).r<.1||abs(texture(M,u).r-rc)>.1) discard;
  if(cas>.5) f*=smoothstep(.2,.8,texture(C,u).r);
  else if(murs>.5){ int n=int(min(distance(centre,pos)/1.3,60.)); for(int i=1;i<n;i++){ vec2 x=mix(centre,pos,float(i)/float(n))/taille; if(texture(E,x).r>.45||abs(texture(M,x).r-rc)>.1) discard; } }
  o=geste==0?vec4(pig.rgb*f,pig.a*f):vec4(pig.rgb*(.94+.12*vn(pos*.3+graine)),pig.a*f); }`;

// Un ruban : le trait d'un pinceau à poils, d'un crayon ou d'une plume. v : d'un bord à l'autre ; u : le long du trait
const RUBAN_V = `#version 300 es
in vec2 p; in vec4 a; in vec4 b; uniform vec2 taille; out vec4 i; out vec4 k; out vec2 pos; void main(){ pos=p; i=a; k=b; gl_Position=vec4(p/taille*2.-1.,0,1); }`;
const RUBAN_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec4 i; in vec4 k; in vec2 pos; uniform vec2 taille; uniform sampler2D P,M; uniform int geste; out vec4 o; ${BRUIT}
void main(){ vec2 uv=pos/taille; float v=i.x,u=i.y,sec=i.z,force=i.w,g=texture(P,uv).r,larg=k.w; if(texture(M,uv).r<.1) discard;
  if(geste==0){ // gouache, pinceau à poils : lent = pleine pâte ; vite = les poils se séparent
    float n=larg*.16, poil=vn(vec2(v*n+37.,u*.006+5.))*.55+vn(vec2(v*n*2.6+11.,u*.012))*.45, fil=vn(vec2(v*n*5.+3.,u*.02)), mur=vn(vec2(u*.035+(v>0.?40.:0.),9.))*.5+vn(vec2(u*.11+(v>0.?70.:0.),3.))*.5;
    float av=abs(v), fin=.74+.2*mur+.1*(fil-.5), bord=1.-smoothstep(fin-.035,fin+.035,av), manque=sec*1.12-.06; float c=smoothstep(manque-.06,manque+.12,poil*.6+fil*.2+(1.-g)*.3-.12*av*av); c*=bord*smoothstep(0.,.12,force);
    if(c<.01) discard; float charge=.42+.62*poil+.42*(fil-.5)+.34*smoothstep(fin-.2,fin-.04,av)-.16*sec; // creux des poils, bourrelet au bord
    o=vec4(k.rgb*max(.2,charge),c*mix(.97,.8,sec)*(.84+.16*poil)); }
  else if(geste==1){ // mine de graphite : elle accroche les bosses du papier
    float bord=1.-smoothstep(.35,1.,abs(v)), c=smoothstep(.62-force*.62,.95-force*.42,g*.75+vn(pos*.8)*.25)*bord; o=vec4(k.rgb*(.55+.75*force),c*(.20+.52*force)); }
  else { float c=(1.-smoothstep(1.-2.4/max(larg,2.6),1.,abs(v)))*force; o=vec4(c,c,c,c); } }`;

const VOIR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; uniform sampler2D W,D,P,E,M; uniform vec2 px,taille; uniform vec3 papier,encre; uniform float fondu,relief,hors; out vec4 o; ${BRUIT}
vec4 doux(sampler2D t,vec2 u){ vec2 s=u*taille-.5,f=fract(s),i=floor(s); vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(i-.5)*px,t12=(i+.5+w2/w12)*px,t3=(i+2.5)*px;
  vec4 r=texture(t,vec2(t12.x,t0.y))*w12.x*w0.y+texture(t,vec2(t0.x,t12.y))*w0.x*w12.y+texture(t,t12)*w12.x*w12.y+texture(t,vec2(t3.x,t12.y))*w3.x*w12.y+texture(t,vec2(t12.x,t3.y))*w12.x*w3.y; return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.); }
vec4 adouci(sampler2D t,vec2 u){ vec2 e=px*.8*(1.-relief*.7); return mix(doux(t,u),.25*(texture(t,u+vec2(e.x,e.y))+texture(t,u+vec2(-e.x,e.y))+texture(t,u+vec2(e.x,-e.y))+texture(t,u-e)),.6); } // adoucit les marches d'escalier du bord
void main(){ vec2 u=vec2(uv.x,1.-uv.y); vec4 w=adouci(W,u), d=adouci(D,u); float g=texture(P,u).r, gx=texture(P,u+vec2(px.x,0)).r, gy=texture(P,u+vec2(0,px.y)).r, lent=texture(P,u).g;
  vec3 c=w.rgb+d.rgb*(1.+.22*(.5-g)*(1.-relief)); // le pigment se loge dans les creux
  float gris=min(c.r,min(c.g,c.b)); c-=gris; gris=.42*(1.-exp(-gris/.42)); float m=max(c.r,max(c.g,c.b)); c*=m>0.?1.75*(1.-exp(-m/1.75))/m:0.; c+=gris; // mélanges : jamais boueux, jamais noirs
  vec3 f=papier*(1.+.05*(g-.5)+.03*(lent-.5)+.10*((g-gx)+(g-gy))*(1.-.5*min(1.,d.a*relief)));
  vec3 r=f*exp(-c*fondu);
  if(relief>0.){ float e=texture(D,u).a,ex=texture(D,u+vec2(px.x,0)).a,ey=texture(D,u+vec2(0,px.y)).a; float l=((ex-e)+(ey-e))*relief; r*=1.+clamp(l*.34,-.16,.16); r+=.10*pow(max(0.,l),2.)*relief; }
  float mouille=smoothstep(.05,.9,w.a); r*=1.-.045*mouille; float hx=texture(W,u+vec2(px.x*2.,0)).a-w.a,hy=texture(W,u+vec2(0,px.y*2.)).a-w.a; r+=.10*smoothstep(.04,.22,hx+hy)*mouille;
  float en=texture(E,u).r*fondu; r=mix(r,encre,en*.93);
  float z=texture(M,u).r; if(hors>0.&&z<.1) r=mix(papier,r,0.);
  o=vec4(r+(h21(gl_FragCoord.xy)-.5)/255.,1); }`;

const borner = (v, n) => Math.max(0, Math.min(n - 1, v));
const GESTES = { gouache: 0, mine: 1, plume: 2 };
export const densite = hex => [1, 3, 5].map(i => -Math.log(Math.max(.02, parseInt(hex.slice(i, i + 2), 16) / 255)));

export class Peinture {
  constructor() {
    this.toile = document.createElement("canvas"); this.toile.className = "mi-toile";
    const gl = this.gl = this.toile.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) throw new Error("peinture impossible");
    gl.getExtension("OES_texture_float_linear"); this.perdue = false; this.toile.addEventListener("webglcontextlost", e => { e.preventDefault(); this.perdue = true; cancelAnimationFrame(this.im); this.im = 0; this.siPerdue?.(); });
    this.prog = { papier: this.#prog(PLEIN, PAPIER), pas: this.#prog(PLEIN, PAS), goutte: this.#prog(GOUTTE_V, GOUTTE_F, ["q", "a", "b", "c"]), ruban: this.#prog(RUBAN_V, RUBAN_F, ["p", "a", "b"]), voir: this.#prog(PLEIN, VOIR) };
    this.rien = gl.createVertexArray(); this.tG = gl.createBuffer(); this.tR = gl.createBuffer();
    this.vaoG = gl.createVertexArray(); gl.bindVertexArray(this.vaoG); const coin = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, coin); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tG); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    this.vaoR = gl.createVertexArray(); gl.bindVertexArray(this.vaoR); gl.bindBuffer(gl.ARRAY_BUFFER, this.tR); [[0, 2, 0], [1, 4, 8], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }); gl.bindVertexArray(null);
    this.souvenirs = []; this.T = {}; this.im = 0; this.animer = true;
  }
  #prog(v, f, attrs = []) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } return { p, u }; }
  #tex(w, h, demi = true, filtre) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); demi ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filtre || gl.LINEAR], [gl.TEXTURE_MAG_FILTER, filtre || gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  #cadre(...tex) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; }

  /* Une feuille neuve. larg, haut en points ; masque et trait : toiles 2D facultatives, à la taille de la feuille (zones, dessin au trait) */
  feuille(larg, haut, { ech = 2, pixels = Math.min(3, globalThis.devicePixelRatio || 1), papier = "#fbf8f1", encre = "#26363c", relief = 0, murs = false, hors = false, masque = null, trait = null, reglage = {} } = {}) {
    const gl = this.gl; this.liberer(); const w = Math.round(larg * ech), h = Math.round(haut * ech); Object.assign(this, { larg, haut, ech, w, h, relief, murs, hors, pente: [0, 0], fondu: 1, zone: null, calme: 0 });
    this.R = { evap: .003, depot: .0028, lever: .0012, bord: .85, diff: .03, sec: 1, ...reglage }; const c = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255); this.papier = c(papier); this.encre = c(encre);
    const T = this.T = { W: [this.#tex(w, h), this.#tex(w, h)], D: [this.#tex(w, h), this.#tex(w, h)], P: this.#tex(w, h, false), E: this.#tex(w, h, false), M: this.#tex(1, 1, false, gl.NEAREST) };
    this.F = { pas: [0, 1].map(i => this.#cadre(T.W[i], T.D[i])), W: T.W.map(t => this.#cadre(t)), D: T.D.map(t => this.#cadre(t)), P: this.#cadre(T.P), E: this.#cadre(T.E) }; this.n = 0;
    const poser = (t, src) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); src ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); };
    poser(T.M, masque); for (const f of [...this.F.pas, this.F.E]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } if (trait) poser(T.E, trait);
    this.#plein("papier", this.F.P, w, h, u => gl.uniform2f(u.taille, w, h));
    this.toile.width = Math.round(larg * pixels); this.toile.height = Math.round(haut * pixels); this.toile.style.aspectRatio = `${larg}/${haut}`; this.voir();
  }
  liberer() { const gl = this.gl; cancelAnimationFrame(this.im); this.im = 0; for (const t of Object.values(this.T).flat()) gl.deleteTexture(t); for (const f of Object.values(this.F || {}).flat()) gl.deleteFramebuffer(f); this.oublier(); this.T = {}; this.F = null; }
  #textures(u, W, D) { const gl = this.gl; [["W", W], ["D", D], ["P", this.T.P], ["M", this.T.M], ["E", this.T.E], ["C", this.T.C || this.T.M]].forEach(([n, t], i) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); }); gl.activeTexture(gl.TEXTURE0); }
  #plein(nom, f, w, h, regler) { const gl = this.gl, { p, u } = this.prog[nom]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); regler(u); gl.bindVertexArray(this.rien); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  /* ---- Poser ---- */
  #toucher(x0, y0, x1, y1) { // la partie de la feuille qui bouge : le reste n'est pas recalculé (batterie)
    const m = 26 * this.ech, z = [Math.max(0, Math.floor(x0 - m)), Math.max(0, Math.floor(y0 - m)), Math.min(this.w, Math.ceil(x1 + m)), Math.min(this.h, Math.ceil(y1 + m))];
    this.zone = this.zone ? [Math.min(z[0], this.zone[0]), Math.min(z[1], this.zone[1]), Math.max(z[2], this.zone[2]), Math.max(z[3], this.zone[3])] : z; this.calme = 0; }
  /* L : gouttes { x, y, r, pig, eau, angle, long, graine, net, dur }. couvrant : gouache posée sèche, `eau` devient l'opacité */
  gouttes(L, { couvrant = false, enclos = false } = {}) { if (!L.length || this.perdue) return; const gl = this.gl, e = this.ech, t = new Float32Array(L.length * 12), z = [1e9, 1e9, -1e9, -1e9];
    L.forEach((g, i) => { const R = g.r * 1.3 * (g.long || 1); z[0] = Math.min(z[0], g.x - R); z[1] = Math.min(z[1], g.y - R); z[2] = Math.max(z[2], g.x + R); z[3] = Math.max(z[3], g.y + R);
      t.set([g.x * e, g.y * e, g.r * e, g.eau ?? .5, g.pig[0], g.pig[1], g.pig[2], g.angle || 0, g.long || 1, (g.graine ?? 1) % 97, couvrant ? 2 : g.dur ?? 0, g.net ?? 1], i * 12); });
    const { p, u } = this.prog.goutte; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, couvrant ? this.F.D[this.n] : this.F.W[this.n]); gl.viewport(0, 0, this.w, this.h); this.#textures(u); gl.uniform2f(u.taille, this.w, this.h); gl.uniform1i(u.geste, couvrant ? 1 : 0); gl.uniform1f(u.murs, this.murs ? 1 : 0); gl.uniform1f(u.cas, enclos && this.T.C ? 1 : 0);
    gl.enable(gl.BLEND); couvrant ? gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA) : gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, this.tG); gl.bufferData(gl.ARRAY_BUFFER, t, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    this.#toucher(...z.map(v => v * e)); }
  /* La case fermée par des traits de plume autour d'un point : la couleur versée y restera (gouttes, enclos) */
  enclore(x, y) { if (this.perdue) return; const gl = this.gl, { w, h } = this, t = new Uint8Array(w * h * 4), vu = new Uint8Array(w * h), px = borner(Math.round(x * this.ech), w), py = borner(Math.round(y * this.ech), h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.F.E); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, t);
    if (this.T.C) { gl.deleteTexture(this.T.C); delete this.T.C; } if (t[(py * w + px) * 4] > 70) return; // le doigt est sur un trait : la goutte reste petite
    const pile = [py * w + px]; vu[pile[0]] = 1; const voir = i => { if (!vu[i]) { vu[i] = 1; if (t[i * 4] <= 70) pile.push(i); } }; // le bord passe juste sous le trait
    while (pile.length) { const i = pile.pop(), c = i % w; if (c) voir(i - 1); if (c < w - 1) voir(i + 1); if (i >= w) voir(i - w); if (i < w * (h - 1)) voir(i + w); }
    for (let i = 0; i < vu.length; i++) t[i * 4] = vu[i] * 255; this.T.C = this.#tex(w, h, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, t); return true; }
  /* S : suite de { x, y, nx, ny, r, u, sec, force } (nx, ny : vers le bord). geste : gouache, mine, plume */
  ruban(S, pig, geste) { if (S.length < 2 || this.perdue) return; const gl = this.gl, e = this.ech, t = new Float32Array(S.length * 20), z = [1e9, 1e9, -1e9, -1e9];
    S.forEach((s, i) => { for (const [k, c] of [[0, -1], [1, 1]]) { const x = s.x + s.nx * s.r * c, y = s.y + s.ny * s.r * c; z[0] = Math.min(z[0], x); z[1] = Math.min(z[1], y); z[2] = Math.max(z[2], x); z[3] = Math.max(z[3], y); t.set([x * e, y * e, c, s.u * e, s.sec || 0, s.force ?? 1, ...pig, s.r * e], (i * 2 + k) * 10); } });
    const { p, u } = this.prog.ruban, encre = geste === "plume"; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, encre ? this.F.E : this.F.D[this.n]); gl.viewport(0, 0, this.w, this.h); this.#textures(u); gl.uniform2f(u.taille, this.w, this.h); gl.uniform1i(u.geste, GESTES[geste]);
    gl.enable(gl.BLEND); if (encre) { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); } else gl.blendFuncSeparate(gl.SRC_ALPHA, geste === "mine" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vaoR); gl.bindBuffer(gl.ARRAY_BUFFER, this.tR); gl.bufferData(gl.ARRAY_BUFFER, t, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, S.length * 2); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    this.#toucher(...z.map(v => v * e)); }

  /* ---- L'eau ---- */
  #pas(z, R = this.R) { const gl = this.gl, a = this.n, c = 1 - a; if (z) { gl.enable(gl.SCISSOR_TEST); gl.scissor(z[0], z[1], z[2] - z[0], z[3] - z[1]); }
    this.#plein("pas", this.F.pas[c], this.w, this.h, u => { this.#textures(u, this.T.W[a], this.T.D[a]); gl.uniform2f(u.px, 1 / this.w, 1 / this.h); gl.uniform2f(u.pente, ...this.pente); for (const k of ["evap", "depot", "lever", "bord", "diff", "sec"]) gl.uniform1f(u[k], R[k]); });
    gl.disable(gl.SCISSOR_TEST); this.n = c; }
  #accorder() { const gl = this.gl, a = this.n, c = 1 - a; for (const k of ["W", "D"]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.F[k][a]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.F[k][c]); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } } // les deux copies redeviennent pareilles
  /* Avance de n pas d'un coup, puis sèche. Sert à repeindre une toile déjà vécue. */
  avancer(n, sec = true) { if (this.perdue || !this.zone) return; for (let i = 0; i < n; i++) this.#pas(this.zone); if (sec) { this.secher(); } }
  secher() { if (this.perdue) return; const R = { ...this.R, evap: 2, depot: 1, lever: 0, bord: 0, diff: 0 }; this.#pas(this.zone, R); this.#pas(this.zone, R); this.#accorder(); this.zone = null; }
  voir() { if (this.perdue || !this.F) return; const gl = this.gl; this.#plein("voir", null, this.toile.width, this.toile.height, u => { this.#textures(u, this.T.W[this.n], this.T.D[this.n]); gl.uniform2f(u.px, 1 / this.w, 1 / this.h); gl.uniform2f(u.taille, this.w, this.h); gl.uniform3f(u.papier, ...this.papier); gl.uniform3f(u.encre, ...this.encre); gl.uniform1f(u.fondu, this.fondu); gl.uniform1f(u.relief, this.relief); gl.uniform1f(u.hors, this.hors ? 1 : 0); }); }
  /* Vit tant que la feuille est mouillée, puis s'arrête tout seul. */
  vivre(pasParImage = 4) { if (this.im || this.perdue || this.essai) return; let avant = 0; const tour = t => { this.im = 0; if (this.perdue || !this.F || !this.toile.isConnected) return; const n = avant ? Math.max(1, Math.min(8, Math.round((t - avant) / 16.7 * pasParImage))) : pasParImage; avant = t; this.chaque?.(t);
      if (this.zone) { for (let i = 0; i < n; i++) this.#pas(this.zone); this.calme += n; if (this.calme > 1.5 / this.R.evap && !this.tenu) this.secher(); } this.voir(); if (this.zone || this.tenu) this.im = requestAnimationFrame(tour); }; this.im = requestAnimationFrame(tour); }

  une(t, n = 4) { this.chaque?.(t); if (!this.zone) return; for (let i = 0; i < n; i++) this.#pas(this.zone); } // une image, à la main : pour les essais

  /* ---- Revenir en arrière ---- */
  retenir(max = 5) { if (this.perdue) return; const gl = this.gl, s = { W: this.#tex(this.w, this.h), D: this.#tex(this.w, this.h), E: this.#tex(this.w, this.h, false) }; for (const k of ["W", "D", "E"]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, k === "E" ? this.F.E : this.F[k][this.n]); gl.bindTexture(gl.TEXTURE_2D, s[k]); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.w, this.h); }
    this.souvenirs.push(s); while (this.souvenirs.length > max) this.#jeter(this.souvenirs.shift()); }
  #jeter(s) { for (const t of Object.values(s)) this.gl.deleteTexture(t); }
  oublier() { this.souvenirs.forEach(s => this.#jeter(s)); this.souvenirs = []; }
  revenir() { const s = this.souvenirs.pop(); if (!s || this.perdue) return false; const gl = this.gl; for (const k of ["W", "D", "E"]) { const f = this.#cadre(s[k]); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); for (const t of k === "E" ? [this.T.E] : this.T[k]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.w, this.h); } gl.deleteFramebuffer(f); }
    this.#jeter(s); this.zone = [0, 0, this.w, this.h]; this.calme = 0; this.voir(); this.vivre(); return true; }

  /* ---- Laisser partir : l'eau reprend tout, puis le papier est nu ---- */
  diluer(ms = 3000) { return new Promise(fini => { if (this.perdue) return fini(); cancelAnimationFrame(this.im); this.im = 0; const t0 = performance.now(), R = { evap: 0, depot: 0, lever: .05, bord: 0, diff: .2, sec: .3 }, z = [0, 0, this.w, this.h]; let n = 0;
    const tour = t => { const x = Math.min(1, (t - t0) / ms); if (!this.F || !this.toile.isConnected) return fini(); if (n++ % 3 === 0 && x < .7) this.gouttes(Array.from({ length: 10 }, () => ({ x: Math.random() * this.larg, y: Math.random() * this.haut, r: 50 + Math.random() * 60, pig: [0, 0, 0], eau: .35, graine: Math.random() * 90 })));
      this.pente = [0, .8 * x]; for (let i = 0; i < 8; i++) this.#pas(z, R); this.fondu = Math.pow(1 - x, 1.6); this.voir(); x < 1 ? requestAnimationFrame(tour) : fini(); }; requestAnimationFrame(tour); }); }
  image(type = "image/jpeg", q = .9) { this.voir(); return new Promise(ok => this.toile.toBlob(ok, type, q)); }
  copie(larg) { this.voir(); const c = document.createElement("canvas"); c.width = larg; c.height = Math.round(larg * this.haut / this.larg); const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(this.toile, 0, 0, c.width, c.height); return c; }
  fermer() { this.liberer(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
