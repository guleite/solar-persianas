/* Solar Persianas — materiais do simulador em WebGL2.
   Tecidos e lâminas com base fotográfica, calculados em luz linear:
   luz do ambiente na frente + claridade da janela atravessando o material.
   Sem WebGL2, room.js cai nos desenhos 2D. */
(function () {
  'use strict';
  const RW = 1400, RH = 792;
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

  /* luz ambiente de cada sala, em luz linear: com sol, sem sol e à noite; hz = linha do horizonte */
  const LUZ = {
    hero: { sol: [.74, .58, .42], sombra: [.225, .172, .125], noite: [.36, .24, .15], hz: 372, ceu: [1.13, .99, .77] },
    sala: { sol: [.80, .68, .59], sombra: [.16, .143, .13], noite: [.44, .285, .185], hz: 355 },
    quarto: { sol: [.72, .59, .48], sombra: [.175, .146, .125], noite: [.36, .235, .15], hz: 352 },
    esc: { sol: [.72, .59, .46], sombra: [.15, .118, .095], noite: [.40, .262, .172], hz: 400 }
  };

  const VERT = `#version 300 es
  in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

  const COMUM = `#version 300 es
  precision highp float; precision highp int;
  out vec4 saida;
  uniform vec2 uRes; uniform float uK,uN,uHz,uTeto,uPiso; uniform vec4 uG,uF; uniform vec3 uE,uMedD,uCeu;
  uniform sampler2D uVD,uVN,uPD,uPN,uL;
  float h1(float n){ return fract(sin(n*12.9898+4.137)*43758.5453); }
  float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float rd(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
  vec3 tom(vec3 c){ c=max(c,0.); vec3 t=.68+.32*(1.-exp(-(c-.68)/.32)); return mix(c,t,step(.68,c)); }
  vec3 paraS(vec3 c){ c=tom(c); return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
  vec4 bic(sampler2D t,vec2 uv,float lod){
    vec2 s=vec2(textureSize(t,int(lod))); vec2 p=uv*s-.5, f=fract(p), i=floor(p);
    vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w3=f*f*f/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w2=1.-w0-w1-w3;
    vec2 g0=w0+w1,g1=w2+w3,o0=(i-.5+w1/g0)/s,o1=(i+1.5+w3/g1)/s;
    return g0.y*(g0.x*textureLod(t,vec2(o0.x,o0.y),lod)+g1.x*textureLod(t,vec2(o1.x,o0.y),lod))+g1.y*(g0.x*textureLod(t,vec2(o0.x,o1.y),lod)+g1.x*textureLod(t,vec2(o1.x,o1.y),lod));
  }
  vec2 uvG(vec2 P){ return clamp((P-uG.xy)/(uG.zw-uG.xy),.004,.996); }
  /* vista de fora, desfocada */
  vec3 vistaD(vec2 P,float lod){ return bic(uVD,uvG(P),lod).rgb; }
  vec3 vistaN(vec2 P,float lod){ return bic(uVN,uvG(P),lod).rgb; }
  /* vista nítida, para telas */
  vec3 foto(vec2 P,float lod){ vec2 uv=P/vec2(1400.,792.); vec3 d=textureLod(uPD,uv,lod).rgb; return uN>.002?mix(d,textureLod(uPN,uv,lod).rgb,uN):d; }
  float caixa(vec2 P,vec4 r,float s){ vec2 a=smoothstep(r.xy-s*.3,r.xy+s,P)*(1.-smoothstep(r.zw-s,r.zw+s*.3,P)); return a.x*a.y; }
  /* claridade que chega por trás do material (1 = média de um dia claro) */
  vec3 claro(vec2 P,float lod,float ctr){
    vec3 d=vistaD(P,lod), b=mix(d,vec3(lum(d)),.62)/lum(uMedD)*uCeu;
    b=mix(uCeu,min(b,vec3(2.2)),ctr);
    vec3 r=b*(1.-uN); if(uN>.002) r+=vistaN(P,lod)*.35*uN; return r;
  }
  /* luz do ambiente que bate na frente do material */
  vec3 amb(vec2 P){
    float t=clamp((P.y-uTeto)/(uPiso-uTeto),0.,1.);
    float dia=mix(.94,1.06,smoothstep(0.,1.,t)), noi=mix(1.5,.62,pow(t,.75));
    return uE*mix(dia,noi,uN);
  }
  float lin_(float y,float a,float b){ return clamp((y-a)/(b-a),0.,1.); }
  float fx(float d){ return clamp(d*uK+.5,0.,1.); }           /* borda suave de 1 px */
  float ret(vec2 P,vec4 r){ return fx(P.x-r.x)*fx(r.z-P.x)*fx(P.y-r.y)*fx(r.w-P.y); }
  vec4 sobre(vec4 b,vec3 c,float a){ a=clamp(a,0.,1.); return vec4(b.rgb*(1.-a)+c*a,b.a*(1.-a)+a); }
  void fim(vec4 c){
    float a=clamp(c.a,0.,1.); vec3 k=a>.0005?c.rgb/a:vec3(0.);
    k=paraS(k)+(h2(gl_FragCoord.xy)-.5)/200.; saida=vec4(clamp(k,0.,1.)*a,a);
  }
  vec2 ref(){ return vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uK; }
  /* perfil arredondado: 0 em cima, 1 embaixo */
  vec4 vao(vec4 o,vec2 P,vec4 s,float f,float y1){ if(f>.001&&P.x<s.x&&P.x>s.x-3.6&&P.y>s.y-9.&&P.y<y1){ float a=min(f*.62,.94); o=vec4(o.rgb,o.a+a*(1.-o.a)); } return o; }
  float perfil(float t){ float n=clamp(t*2.-1.,-1.,1.); float nz=sqrt(max(0.,1.-n*n)); return .5+.36*nz-.3*n; }
  `;

  /* ---------- lâminas horizontais ---------- */
  const F_LAM = COMUM + `
  uniform vec4 uS; uniform float uPri,uVao,uDrop,uTilt,uP,uY0,uLen,uSeg,uTex,uAlu,uGrao,uCorda,uEsp; uniform vec3 uAlb,uMed; uniform sampler2D uM;
  const float FD=1080.;
  vec3 veio(vec2 uv,float forca){ if(uTex<.5) return uAlb; vec3 t=texture(uM,uv).rgb/uMed; return uAlb*mix(vec3(1.),t,forca); }
  vec4 amostra(vec2 P,float livres,vec3 A,vec3 C){
    float D=uP*1.14, th0=uTilt*1.235, y=P.y-uY0, i0=floor(y/uP);
    float bz=-1e9; vec4 r=vec4(0.);
    for(int j=-1;j<=1;j++){
      float i=i0+float(j); if(i<0.||i>livres-.5) continue;
      float a=h1(i+uSeg*37.), b=h1(i*1.7+uSeg*11.+3.), th=th0+(a-.5)*mix(.03,.016,uTilt);
      float xr=(P.x-uS.x)/(uS.z-uS.x);
      float yc=uY0+(i+.5)*uP+(b-.5)*.24+.05*sin(xr*3.1416*3.+a*6.);
      float s=sin(th),c=cos(th),k=(yc-uHz)/FD,E=s+k*c,dy=P.y-yc,eY=.5*D*E,esp=uEsp*(.25+.75*c)*.5;
      bool borda=abs(dy-eY)<esp, face=abs(dy)<.5*D*abs(E);
      if(!borda&&!face) continue;
      float u=borda?.5:clamp(dy/(D*E),-.5,.5), z=u*D*c+(borda?.2:0.); if(z<bz) continue; bz=z;
      vec3 al=uAlu>.5?uAlb:veio(vec2((P.x-uS.x)/430.+a*5.,b*9.+(u+.5)*.06),mix(.9,1.,a));
      al*=.9+.2*b;
      vec3 col;
      float cima=step(0.,E);
      if(uAlu>.5){
        float cr=u*1.5, n=s+cr*c;                       /* lâmina abaulada */
        col=al*(A*(.42+.5*clamp(n,0.,1.))+C*c*c*(.22+.55*smoothstep(.5,-.5,u))*cima+C*.2*c*(1.-cima));
        col+=A*.34*exp(-pow((u-.16)/.11,2.))*mix(.45,1.,s)+C*.5*c*exp(-pow((u+.18)/.16,2.))*cima;
      } else if(cima>.5){
        float oc=c*c, ceu=oc*(.16+.84*smoothstep(.55,-.5,u));
        col=al*(A*(.34+.56*s)+C*ceu*.95);
        col+=C*mix(.035,.11,uTex<.5?1.:.5)*c*pow(1.-min(abs(E),1.),3.)*smoothstep(.5,-.3,u);   /* brilho do verniz */
        col+=A*.035*smoothstep(.35,.5,u)*s;
      } else {
        col=al*(A*.46+C*c*(.1+.26*smoothstep(.5,-.5,u))*(.35+al*1.3));
      }
      if(borda) col=al*(A*(.82-.22*s)+C*.05*c)*1.06;
      /* sombra da lâmina de cima quando fecha */
      if(E>0.){ float d=P.y-(yc-uP+.5*D*E); col*=mix(1.,mix(.4,1.,smoothstep(-.2,3.6,d)),smoothstep(.45,1.,s)); }
      else { float d=(yc+uP-.5*D*abs(E))-P.y; }
      float ao=smoothstep(0.,.5,abs(cos(th)));
      r=vec4(col,1.);
    }
    return r;
  }
  void main(){
    vec2 P=ref(); float x0=uS.x,x1=uS.z,yT=uS.y;
    float N=floor(uLen/uP), sp=mix(.9,1.55,step(uAlu,.5)), total=max(uLen*uDrop,N*sp*.9+.01);
    float mN=clamp((total-N*sp)/(uP-sp),0.,N), topo=uY0+mN*uP, fimY=topo+(N-mN)*sp;
    float dentro=fx(P.x-x0-3.)*fx(x1-3.-P.x);
    vec4 o=vec4(0.);
    float som=0.;
    if(uDrop>.001 && P.y<fimY+12. && P.y>uY0-4. && dentro>0.){
      vec3 A=amb(P), C=claro(P,3.2,.35)*caixa(P,uF+vec4(-4,-4,4,4),6.)*1.12;
      if(P.y<topo){
        vec4 a=vec4(0.); float h=1./uK;
        for(int q=0;q<4;q++){ vec2 Q=P+vec2(0.,(float(q)-1.5)*.25*h); if(Q.y>uY0-1.) a+=amostra(Q,mN,A,C); }
        o=a*.25;
        /* claridade que vaza e contamina a borda das lâminas */
        o.rgb+=o.a*C*.012;
      }
      if(P.y>=topo-.5 && P.y<fimY){
        float q=(P.y-topo)/sp, i=floor(q), f=fract(q);
        vec3 al=uAlu>.5?uAlb:veio(vec2((P.x-x0)/430.+h1(i+9.)*3.,h1(i*1.3)*7.),.9); al*=.86+.28*h1(i+uSeg);
        vec3 c=al*A*mix(mix(.28,.5,uAlu),mix(.86,1.1,uAlu),smoothstep(.0,.35,f)*(1.-smoothstep(.75,1.,f)));
        o=sobre(o,c,fx(P.y-topo)*fx(fimY-P.y));
      }
      /* cordões */
      float ncord=uCorda;
      for(float g=0.;g<ncord;g++){
        float cx=mix(x0,x1,(g+.5)/ncord+(g<.5?-.03:g>ncord-1.5?.03:0.)), d=P.x-cx, pr=abs(cos(uTilt*1.235));
        float ate=step(P.y,fimY);
        float sb=exp(-pow((d-1.3)/1.1,2.))*.3*ate*o.a; o.rgb*=1.-sb;
        float tr=.82+.18*sin(P.y*3.3);
        vec3 cc=mix(vec3(.46,.4,.33),uAlb*1.25+.03,.55)*(A*.75*tr+C*.12);
        o=sobre(o,cc,clamp(.62-abs(d),0.,1.)*1.5*ate*mix(.8,.95,uTilt));
        o=sobre(o,cc*.6,clamp(.4-abs(d+1.9),0.,1.)*1.2*ate*(1.-o.a)*.8*pr);
      }
      o*=dentro;
      /* sombra do bandô nas lâminas */
      float sv=exp(-max(0.,P.y-(yT+10.))/6.)*.55; o.rgb*=1.-sv;
      /* base */
      float by=lin_(P.y,fimY,fimY+6.6); float bb=ret(P,vec4(x0+2.5,fimY,x1-2.5,fimY+6.6));
      if(bb>0.){ vec3 al=uAlu>.5?uAlb:veio(vec2((P.x-x0)/430.,.3+by*.07),1.); float g=perfil(by)*1.05; vec3 c=al*(A*g+C*.08); c+=A*.05*exp(-pow((by-.24)/.1,2.)); c*=1.-.55*smoothstep(.12,0.,by); o=sobre(o,c,bb); }
      som=exp(-max(0.,P.y-fimY-6.6)/3.5)*.3*step(fimY+6.6,P.y)*dentro; o=vec4(o.rgb,o.a+som*(1.-o.a));
    }
    /* bandô */
    vec4 v=vec4(x0,yT-9.,x1,yT+10.); float bv=ret(P,v);
    if(uDrop<=.001) bv*=0.;
    if(bv>0.){
      float t=lin_(P.y,v.y,v.w); vec3 A=amb(P);
      vec3 al=uAlu>.5?uAlb:veio(vec2((P.x-x0)/430.+.37+uSeg*.21,.62+t*.12),1.);
      float g=.86; g=mix(g,1.16,smoothstep(.13,.06,t)*smoothstep(0.,.04,t)); g*=1.-.34*smoothstep(.84,.98,t); g*=1.-.18*smoothstep(.2,.14,t)*smoothstep(.1,.14,t);
      g*=mix(.86,1.,smoothstep(0.,.3,t));
      vec3 c=al*A*g; c+=A*.028*(1.-t);
      float q=min(P.x-x0,x1-P.x); c*=mix(.78,1.,smoothstep(0.,1.6,q));
      o=sobre(o,c,bv);
    } else if(uDrop>.001 && P.y>v.w && P.y<v.w+7.){ float s=exp(-(P.y-v.w)/2.6)*.22*fx(P.x-x0)*fx(x1-P.x); o=vec4(o.rgb,o.a+s*(1.-o.a)); }
    o=vao(o,P,uS,uPri*uVao*(1.+.42*uTilt),fimY);
    fim(o);
  }`;

  /* ---------- persianas de tecido ---------- */
  const F_PANO = COMUM + `
  uniform vec4 uS; uniform int uModo; uniform float uPri,uVao,uDrop,uTilt,uA,uV,uBlack,uSeg; uniform vec3 uAlb,uBar; uniform sampler2D uM;
  vec3 A; float esc;
  vec4 trilho(vec4 o,vec2 P,vec4 r,vec3 al,float raio){
    float a=ret(P,r); vec2 q=min(P-r.xy,r.zw-P); float c=raio-min(q.x,raio); float dy=raio-min(q.y,raio); if(c>0.&&dy>0.) a*=fx(raio-length(vec2(c,dy)));
    if(a<=0.) return o; float t=lin_(P.y,r.y,r.w);
    vec3 c2=al*amb(P)*perfil(t)*1.04; c2+=amb(P)*.05*exp(-pow((t-.22)/.13,2.)); c2*=mix(.7,1.,smoothstep(0.,1.4,q.x)); c2*=1.-.35*smoothstep(.88,1.,t);
    return sobre(o,c2,a);
  }
  void main(){
    vec2 P=ref(); float x0=uS.x,x1=uS.z,yT=uS.y,yB=uS.w; vec4 o=vec4(0.); A=amb(P); esc=lum(uAlb);
    vec3 C=claro(P,2.6,uModo==0?.75:uModo==2?.6:.42)*caixa(P,uF+vec4(-2,-2,2,2),7.);
    float larg=x1-x0;
    if(uDrop<.001){ saida=vec4(0.); return; }
    if(uModo==0){
      float y1=yT+(yB-yT)*uDrop, e0=x0+3.4, e1=x1-3.4; float a=fx(P.x-e0)*fx(e1-P.x)*fx(P.y-yT)*fx(y1-P.y);
      float borda=min(P.x-e0,e1-P.x);
      if(a>0.){
        float fio=texture(uL,P/vec2(150.,170.)).r-.5, fio2=texture(uL,P.yx/vec2(67.,71.)+.3).r-.5;
        float trama=(fio*.55+fio2*.45);
        float onda=(rd(vec2(P.x/46.+uSeg*9.,P.y/420.))-.5)*.05+(rd(vec2(P.x/150.,P.y/300.+uSeg*3.))-.5)*.05;
        float gr=mix(.16,.1,uBlack);
        vec3 fr=uAlb*A*(1.-.25*uV)*(1.+onda+trama*gr);
        float v=uV*mix(1.28,.86,smoothstep(.05,.7,esc));
        vec3 som=vec3(0.);
        if(uBlack<.5){
          vec3 nit=foto(P,.35+uK*.25), bl=C;
          som=nit*v*mix(1.,.75,uN)+pow(uAlb,vec3(.8))*bl*uA*.82*(1.+trama*.2+onda*.6);
        }
        vec3 c=fr+som;
        c*=1.-.5*exp(-max(0.,P.y-yT-4.)/8.);
        /* a luz contorna a lateral do tecido */
        c+=uAlb*C*(uBlack>.5?.28:.16)*exp(-max(borda,0.)/mix(5.,2.6,uBlack))*(1.-uN);
        c*=1.-.1*exp(-max(0.,y1-6.-P.y)/3.);
        o=sobre(o,c,a);
      }
      if(uBlack>.5 && P.y>yT && P.y<y1 && P.x>x0 && P.x<x1){ float s=.8*uVao*(1.-a); o=vec4(o.rgb,o.a+s*(1.-o.a)); }
      /* fresta de luz ao lado do blackout */
      if(uBlack>.5 && P.y>yT && P.y<y1){ float f=exp(-abs(P.x-(P.x<(x0+x1)*.5?x0+1.6:x1-1.6))/1.2)*.42*(1.-uN); o=sobre(o,vec3(.95,.86,.7),f*(1.-a)*smoothstep(yT,yT+20.,P.y)); }
      o=trilho(o,P,vec4(x0+2.4,y1-5.2,x1-2.4,y1+1.4),uBar,1.6);
      if(P.y>y1+1.4&&P.x>e0&&P.x<e1){ float s=exp(-(P.y-y1-1.4)/3.)*.22; o=vec4(o.rgb,o.a+s*(1.-o.a)); }
      o=trilho(o,P,vec4(x0,yT-9.,x1,yT+4.6),uBar,2.4);
      for(float g=0.;g<2.;g++){ float cx=x1-6.5-g*3.4, fimC=yT+(yB-yT)*.63; vec2 q=vec2(P.x-cx,mod(P.y+g*1.2,2.3)-1.15); float r=length(q); if(P.y>yT+4.&&P.y<fimC){ float a2=clamp((.82-r)*uK+.5,0.,1.); vec3 cc=vec3(.78,.75,.7)*A*(1.35-.4*r)+vec3(.05)*C+.1*A*exp(-dot(q+vec2(.25,.3),q+vec2(.25,.3))*9.); o=sobre(o,cc,a2*.95); o=sobre(o,cc*.75,clamp(.3-abs(q.x),0.,1.)*.8); } }
    }
    else if(uModo==1){
      float len=yB-yT, L=len*mix(.2,1.,uDrop)*smoothstep(0.,.03,uDrop); float drop=L/len;
      float dobras=max(0.,(1.-drop)*6.-.02), nd=ceil(dobras), hl=6.4, pilha=dobras*hl+10.*min(1.,dobras), plano=max(8.,L-pilha);
      float e0=x0+2.2,e1=x1-2.2,onda=(rd(vec2(P.x/80.+uSeg*7.,P.y/30.))-.5)*1.2;
      float a=fx(P.x-e0)*fx(e1-P.x)*fx(P.y-yT);
      float S[6]=float[6](.184,.345,.506,.664,.816,.955);
      if(a>0.&&P.y<yT+L+14.){
        vec2 uv=vec2((P.x-e0)/(e1-e0),(P.y-yT)/len*.985);
        float tx=texture(uM,uv).r, tl=pow(tx,1.9)/.62;
        float fr=1., vs=1.;
        for(int i=0;i<6;i++){ float sy=yT+S[i]/.985*len+(rd(vec2(P.x/60.,float(i)*7.+uSeg))-.5)*.8; float d=P.y-sy; if(d>0.) fr*=1.-.26*exp(-d/3.2); else fr*=1.+.1*exp(d/2.4)-.14*smoothstep(-20.,-60.,d)*.5; }
        float onda2=(rd(vec2(P.x/70.+uSeg*5.,P.y/110.))-.5)*.12;
        vec3 fn=uAlb*A*(.94+onda2)*mix(1.,tl,.22)*fr;
        vec3 tr=pow(uAlb,vec3(.82))*C*uA*(uBlack>.5?0.:1.6)*tl*(1.+onda2*.8)*mix(1.,fr,.5);
        vec3 nit=uV>.1&&uBlack<.5?foto(P,1.2)*uV*.75*smoothstep(.4,.8,tx):vec3(0.);
        vec3 c=fn+tr+nit;
        c*=1.-.4*exp(-max(0.,P.y-yT-3.)/7.);
        if(nd<.5) o=sobre(o,c,a*fx(yT+L-P.y));
        else {
          /* dobras: cada volta aparece por baixo da anterior */
          float w1=(rd(vec2(P.x/90.+uSeg*3.,1.5))-.5)*1.6+sin((P.x-x0)/larg*3.1416)*.9, y0=yT+plano+w1;
          for(float k=nd;k>=1.;k--){
            float q=min(k,dobras), wk=(rd(vec2(P.x/70.+k*9.,uSeg*5.))-.5)*1.3;
            float cim=y0+max(0.,min(k-1.,dobras))*hl+3., bx=y0+q*hl+3.+wk+(k>=nd?7.:0.);
            float h=max(1.,bx-cim), s1=(P.y-cim)/h, ar=a*fx(bx-P.y)*fx(P.y-y0+8.);
            if(ar<=0.) continue;
            float tex=texture(uM,vec2(uv.x,.03+fract(k*.137)*.1+clamp(s1,0.,1.)*.02)).r;
            float sh=mix(.34,1.06,smoothstep(-.15,.62,s1))*mix(1.,.58,smoothstep(.72,1.,s1));
            vec3 cd=uAlb*A*sh*mix(1.,pow(tex,1.4)/.72,.35)+pow(uAlb,vec3(.95))*C*uA*(uBlack>.5?0.:.3)*smoothstep(.1,.6,s1)*(1.-.7*smoothstep(.75,1.,s1));
            if(k>=nd) cd*=1.-.22*exp(-pow((s1-.62)/.05,2.));
            o=sobre(o,cd,ar);
          }
          float bq=y0+3., d=bq-P.y;
          c*=1.+.07*exp(-pow((d-5.)/3.,2.)); c*=1.-.5*smoothstep(2.6,0.,d); c*=mix(.82,1.,smoothstep(0.,9.,d));
          o=sobre(o,c,a*fx(d));
          float yb=y0+dobras*hl+10.; if(P.y>yb&&P.y<yb+8.){ float s=exp(-(P.y-yb)/2.6)*.26*a; o=vec4(o.rgb,o.a+s*(1.-o.a)); }
        }
      }
      o=trilho(o,P,vec4(x0+.5,yT-8.,x1-.5,yT+3.5),uAlb*.96,1.2);
    }
    else if(uModo==2){
      float len=(yB-yT)*uDrop,e0=x0+3.2,e1=x1-3.2,b=19.,t=uTilt; float a=fx(P.x-e0)*fx(e1-P.x)*fx(P.y-yT)*fx(yT+len-P.y);
      if(a>0.){
        float fio=texture(uL,P/vec2(170.,120.)).r-.5, fio2=texture(uL,P.yx/vec2(83.,60.)+.4).r-.5, tr=fio*.6+fio2*.4;
        float k=(P.y-uHz)/1080.*9.;
        float yf=mod(P.y-yT+b*.35,b*2.), yb_=mod(P.y-yT+b*.35-b*t-k,b*2.);
        float sf=fx(yf)*fx(b-yf)+fx(yf-b*2.), ov=mix(.4,3.6,t), sb=fx(yb_+ov)*fx(b+ov-yb_)+fx(yb_-b*2.+ov); sf=clamp(sf,0.,1.); sb=clamp(sb,0.,1.);
        float so=mix(1.,.0,uBlack);
        /* malha (dupla) */
        vec3 nit=foto(P,.8);
        vec3 malha=nit*mix(.46,.42,esc)+uAlb*A*.2+pow(uAlb,vec3(.6))*C*.26*(1.+tr*.3);
        float pb=1.-abs(yb_/b-.5)*2., pf=1.-abs(yf/b-.5)*2.;
        vec3 solB=uAlb*A*.62*(1.+tr*.2)+pow(uAlb,vec3(.8))*C*uA*.62*so*(1.+tr*.25);
        vec3 solF=uAlb*A*(.93+.05*pf)*(1.+tr*.22)+pow(uAlb,vec3(.8))*C*uA*so*mix(.85,.42,sb)*(1.+tr*.2);
        vec3 c=malha;
        c=mix(c,solB*mix(1.08,.96,uBlack)+malha*.06*(1.-uBlack)+uAlb*A*.12,sb);
        /* sombra da faixa da frente sobre a de trás */
        float ds=yf-b; c*=1.-.3*exp(-max(0.,ds)/1.8)*step(0.,ds); float du=2.*b-yf; c*=1.-.12*exp(-max(0.,du)/1.2)*step(b,yf);
        c=mix(c,solF,sf);
        c*=1.+.07*sf*exp(-yf/1.); c*=1.-.1*sf*exp(-max(0.,b-yf)/1.2);
        c*=1.-.45*exp(-max(0.,P.y-yT-4.)/8.);
        o=sobre(o,c,a);
      }
      o=trilho(o,P,vec4(x0+2.4,yT+len-4.4,x1-2.4,yT+len+2.2),uAlb*.94,2.);
      if(P.y>yT+len+2.&&P.x>e0&&P.x<e1){ float s=exp(-(P.y-yT-len-2.)/3.)*.22; o=vec4(o.rgb,o.a+s*(1.-o.a)); }
      o=trilho(o,P,vec4(x0,yT-10.,x1,yT+5.5),uAlb*.94,2.6);
    }
    else {
      float tot=yB-yT,pit=6.3,N=floor(tot/pit),len=max(tot*uDrop,N*1.5),e0=x0+2.2,e1=x1-2.2; float p=pit,h=1.5;
      float mN=clamp((len-N*h)/(p-h),0.,N), topo=yT+mN*p;
      float a=fx(P.x-e0)*fx(e1-P.x)*fx(P.y-yT)*fx(yT+len-P.y);
      if(a>0.){
        bool liv=P.y<topo; float q=liv?(P.y-yT)/p:(P.y-topo)/h, i=floor(q), f=fract(q);
        float w=uK; float fio=texture(uL,P/vec2(190.,170.)).r-.5, fi2=texture(uL,P.yx/vec2(90.,76.)+.2).r-.5, tx=fio*.5+fi2*.5;
        float jit=(h1(i+uSeg*13.)-.5)*.05;
        float faceta=f<.5?mix(.8,1.02,smoothstep(0.,.5,f)):mix(.78,.64,smoothstep(.5,1.,f));
        float vinco=exp(-pow(min(f,1.-f)/.075,2.)), crista=exp(-pow((f-.5)/.05,2.));
        if(!liv){ faceta=mix(.45,.9,smoothstep(0.,.4,f)*(1.-smoothstep(.6,1.,f))); vinco=0.; crista=0.; }
        vec3 fr=uAlb*A*(faceta+jit)*(1.+tx*.12);
        vec3 tr=pow(uAlb,vec3(.75))*C*uA*1.32*(uBlack>.5?0.:1.)*(1.-.42*vinco)*(1.-.12*crista)*mix(1.06,.9,f)*(1.+tx*.16)*(liv?1.:.25);
        vec3 c=fr*(1.-.3*vinco)+fr*.1*crista+tr;
        c*=1.-.4*exp(-max(0.,P.y-yT-3.)/7.);
        float bd=min(P.x-e0,e1-P.x); c*=1.-.08*exp(-max(bd,0.)/2.);
        if(uBlack>.5) c+=uAlb*C*.22*exp(-max(bd,0.)/2.2)*(1.-uN);
        o=sobre(o,c,a);
      }
      if(uBlack>.5 && P.y>yT && P.y<yT+len){ float fr=exp(-abs(P.x-(P.x<(x0+x1)*.5?x0+1.:x1-1.))/1.)*.4*(1.-uN); o=sobre(o,vec3(.95,.86,.7),fr*(1.-a)); }
      o=trilho(o,P,vec4(x0+1.2,yT+len-1.5,x1-1.2,yT+len+6.),uAlb*.95,1.6);
      if(P.y>yT+len+6.&&P.x>e0&&P.x<e1){ float s=exp(-(P.y-yT-len-6.)/3.)*.2; o=vec4(o.rgb,o.a+s*(1.-o.a)); }
      o=trilho(o,P,vec4(x0+.5,yT-8.,x1-.5,yT+4.),uAlb*.95,1.4);
    }
    o=vao(o,P,uS,uPri*uVao*(1.+.48*uBlack),yT+(yB-yT)*uDrop);
    fim(o);
  }`;

  /* ---------- cortinas ---------- */
  const F_CORT = COMUM + `
  uniform vec2 uC; uniform float uCorte,uAlt,uBlY,uBlA,uW,uY0_,uY1,uClose,uIn,uMeio,uGlow,uTipo,uLo,uLoA,uMix,uVira,uDens; uniform vec3 uAlb; uniform sampler2D uM,uMa;
  void main(){
    vec2 P=ref(); vec4 o=vec4(0.); float mid=(uC.x+uC.y)*.5; bool esq=P.x<mid;
    float w=uW, dx=esq?P.x-uC.x:uC.y-P.x, u=dx/w, v=(P.y-(uY1-uAlt))/uAlt;
    vec3 A=amb(P);
    float jan=caixa(P,uF+vec4(-14,-10,14,14),34.);
    vec3 Cm=claro(P,uTipo<.5?2.8:2.2,uTipo<.5?.26:.8), C; Cm*=mix(1.,uBlA,smoothstep(uBlY+8.,uBlY-8.,P.y)); C=Cm*mix(.16,1.,jan);
    float borda=w-dx;                                   /* distância até a ponta que abre */
    if(uTipo<.5){
      /* sombras no chão, na parede e no vão */
      float sv=smoothstep(uY0_,uY0_+14.,P.y)*(1.-smoothstep(uY1-6.,uY1+1.,P.y));
      float so=exp(-max(0.,-dx)/13.)*.34*step(dx,0.)*sv;
      so=max(so,exp(-max(0.,-borda)/7.)*.3*step(borda,0.)*sv*smoothstep(.0,.1,1.-uClose));
      float ch=P.y-uY1+1.; float sp=exp(-max(ch,0.)/4.5)*.5*step(0.,ch)*smoothstep(-5.,6.,dx)*smoothstep(-5.,6.,borda); so=max(so,sp*smoothstep(.9,1.,uIn));
      o=vec4(0.,0.,0.,so);
      o.rgb=vec3(.018,.011,.006)*so;
    }
    if(u>=-.02&&u<=1.02&&v>-.01&&v<1.01&&P.y>uY0_-1.){
      vec2 uv=vec2(u,v);
      if(uTipo<.5){
        /* fechada e recolhida são fotos diferentes */
        vec4 f=vec4(0.),g=vec4(0.); bool vf=mod(uVira,2.)>.5, va=uVira>1.5;
        float vv=mix(uCorte,1.,v), uf=(vf==esq)?1.-u:u, ua=va?1.-u:u;
        if(uMix<.999) f=texture(uM,vec2(uf,vv));
        if(uMix>.001) g=texture(uMa,vec2(ua,vv));
        float a=mix(f.a,g.a,uMix); a*=fx(dx)*fx(borda)*fx(P.y-uY0_)*fx(uY1+.5-P.y);
        float Lf=pow(mix(uLo,1.,f.r),2.2), Lg=pow(mix(uLoA,1.,g.r),2.2), S=mix(Lf,Lg,uMix), l=mix(f.r,g.r,uMix);
        float tx=texture(uL,vec2(u*uMeio/165.,P.y/165.)).r-.5;
        float veludo=step(1.5,uGlow);
        vec3 al=pow(uAlb,vec3(1.+.26*(1.-l)))*mix(vec3(1.05,.99,.95),vec3(1.),l);
        vec3 c;
        if(veludo>.5){
          float n=rd(P*vec2(1.7,.8)); float br=smoothstep(.42,.95,l);
          c=al*A*(.1+1.05*S)*(.95+.1*n);
          if(uLo>.3){ float e=.007, gl=mix(abs(texture(uM,vec2(uf+e,vv)).r-texture(uM,vec2(uf-e,vv)).r),abs(texture(uMa,vec2(ua+e*1.4,vv)).r-texture(uMa,vec2(ua-e*1.4,vv)).r),uMix); br=smoothstep(.02,.2,gl)*.75; c*=.82; }
          c+=mix(uAlb,vec3(lum(uAlb)),.25)*A*.5*br*br+A*.012*br;
          c*=1.-.6*exp(-max(borda,0.)/1.8)*smoothstep(.9,1.,uClose);
        } else {
          c=al*A*(.05+S*mix(1.12,1.22,uMix))*(1.+tx*.2);
          c*=1.-.45*exp(-max(borda,0.)/1.5)*smoothstep(.9,1.,uClose);
        }
        /* claridade da janela virando a ponta da cortina e os lados das dobras */
        float lado=exp(-max(borda,0.)/mix(16.,26.,uClose))*(1.-smoothstep(.9,1.,uClose));
        c+=al*Cm*.2*lado*l*(1.-uN)*smoothstep(uF.y-40.,uF.y+60.,P.y)*(1.-smoothstep(uF.w-10.,uF.w+90.,P.y));
        if(uGlow>.001&&veludo<.5){
          float fech=smoothstep(.02,.95,uClose);
          float cam=mix(.09,1.,fech);                    /* recolhida = várias camadas */
          float tf=mix(mix(.3,1.12,pow(l,.85)),mix(.1,1.1,l*l),uMix);
          vec3 tr=pow(uAlb,vec3(.82))*C*uGlow*cam*tf*(1.+tx*.34);
          tr*=vec3(1.08,.985,.9);
          c+=tr;
        }
        /* vão do cortineiro e barra perto do chão */
        c*=1.-.62*exp(-max(0.,P.y-uY0_)/11.)*mix(1.,.45,uN);
        c*=1.-.22*smoothstep(.86,1.,v)*(1.-uN*.4);
        float so=o.a;
        o=sobre(o,c,a);
      } else {
        /* tecido leve: fio a fio deixa passar a vista, a sobreposição adensa */
        float dobra=texture(uM,vec2(u*1.,v)).r; float comp=uMeio/ max(w,1.);
        float dens=(1.-dobra); float cam=(1.+mix(2.6,1.5,step(.5,uDens))*pow(dens,1.25))*mix(1.,comp,.55);
        float a0=uDens; float a=1.-pow(1.-a0,cam);
        a*=fx(dx)*fx(borda+.6)*fx(P.y-uY0_)*fx(uY1-P.y);
        float S=.72+.36*dobra;
        vec3 fr=uAlb*A*S;
        vec3 cl=mix(Cm,vec3(lum(Cm)),.35);
        vec3 tr=pow(uAlb,vec3(.7))*cl*(.62+.3*dobra)*mix(.05,1.,jan)*(1.-.28*dens);
        vec3 c=fr*mix(.62,1.,uN)+tr*mix(.86,1.,uDens);
        c*=1.-.45*exp(-max(0.,P.y-uY0_)/9.);
        c*=1.-.1*smoothstep(.94,1.,v);
        o=sobre(o,c,a);
      }
    }
    fim(o);
  }`;

  let unico = null;
  class Tecidos {
    static pega() { if (unico === null) { try { unico = new Tecidos(); } catch (e) { unico = false; if (window.console) console.info('simulador em 2D:', e.message); } } return unico && !unico.perdeu ? unico : null; }
    constructor() {
      const c = this.el = document.createElement('canvas'); c.width = 16; c.height = 16;
      const gl = this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('sem WebGL2');
      const avisa = () => window.dispatchEvent(new Event('solar-gl'));
      c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdeu = true; avisa(); });
      c.addEventListener('webglcontextrestored', () => { unico = null; avisa(); });
      this.fator = 1;
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.an = gl.getExtension('EXT_texture_filter_anisotropic'); this.pr = {}; this.tx = {}; this.salas = {};
      this.vazio = this.textura(new Uint8Array([128, 128, 128, 255]), { w: 1, h: 1 });
      this.prog('cort', F_CORT); this.prog('lam', F_LAM); this.prog('pano', F_PANO);
    }
    /* máquina lenta: desenha menor e amplia */
    reduz() { this.fator = Math.max(.5, this.fator * .72); }
    prog(n, src) {
      const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(n + ': ' + gl.getShaderInfoLog(o)); return o; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ': ' + gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, t = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < t; i++) { const k = gl.getActiveUniform(p, i); u[k.name] = { l: gl.getUniformLocation(p, k.name), t: k.type }; }
      this.pr[n] = { p, u };
    }
    textura(img, o = {}) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      const f = o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8;
      if (o.w) gl.texImage2D(gl.TEXTURE_2D, 0, f, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); else gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wr = o.repete ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
      if (this.an && o.aniso) gl.texParameterf(gl.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    /* material fotográfico já carregado */
    material(nome, img, o) { if (!this.tx[nome]) { const t = this.tx[nome] = { t: this.textura(img, o) }; if (o && o.srgb) t.med = media(img); } return this.tx[nome]; }
    /* texturas da sala: foto inteira (telas) e só o vidro (claridade) */
    sala(nome, R, img) {
      if (this.salas[nome]) return this.salas[nome];
      const ks = Object.keys(this.salas); if (ks.length > 3) { const k = ks[0], s = this.salas[k]; [s.pd, s.pn, s.vd, s.vn].forEach(t => t && t !== this.vazio && this.gl.deleteTexture(t)); delete this.salas[k]; }
      const g = R.glass, rec = i => { const w = 384, h = Math.round(w * (g[3] - g[1]) / (g[2] - g[0])), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const sx = i.width / RW, sy = i.height / RH; x.drawImage(i, g[0] * sx, g[1] * sy, (g[2] - g[0]) * sx, (g[3] - g[1]) * sy, 0, 0, w, h); return c; };
      const vd = rec(img.sun), vn = img.night ? rec(img.night) : null;
      return (this.salas[nome] = { pd: this.textura(img.sun, { srgb: 1 }), pn: img.night ? this.textura(img.night, { srgb: 1 }) : this.vazio, vd: this.textura(vd, { srgb: 1 }), vn: vn ? this.textura(vn, { srgb: 1 }) : this.vazio, med: media(vd) });
    }
    /* luz do ambiente com a mesma conta da foto composta em room.js */
    ambiente(nome, L, noite) {
      const q = LUZ[nome], sol = q.sol.map(v => Math.pow(v, 1 / 2.2)), som = q.sombra.map(v => Math.pow(v, 1 / 2.2)), lift = clamp(L.A * (1 - L.D) * 1.05, 0, 1), gl = (1 - clamp(Math.max(L.A, L.D) / .25, 0, 1)) * .34;
      const t1 = [1, .894, .784], t2 = [.29, .188, .125];
      return [0, 1, 2].map(i => { let v = som[i] * (1 + lift); v *= 1 - .62 * (1 - L.D) * (1 - t1[i]) * .75; v *= 1 - gl * (1 - t2[i]) * .8; v = lerp(v, sol[i], clamp(L.D + L.stripe * .3, 0, 1)); return lerp(Math.pow(v, 2.2), q.noite[i], noite); });
    }
    usa(n, o) {
      const gl = this.gl, P = this.pr[n]; gl.useProgram(P.p); let un = 0;
      for (const k in o) {
        const u = P.u[k]; if (!u) continue; const v = o[k];
        if (u.t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, v || this.vazio); gl.uniform1i(u.l, un++); }
        else if (u.t === gl.INT) gl.uniform1i(u.l, v);
        else if (typeof v === 'number') gl.uniform1f(u.l, v);
        else gl['uniform' + v.length + 'f'](u.l, ...v);
      }
    }
    pinta(x0, y0, x1, y1) {
      const gl = this.gl, k = this.k, H = this.el.height, a = Math.floor(x0 * k), b = Math.floor(y0 * k), c = Math.ceil(x1 * k), d = Math.ceil(y1 * k);
      gl.scissor(a, H - d, Math.max(0, c - a), Math.max(0, d - b)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* desenha tudo o que está instalado; devolve o canvas, ou null se faltar material */
    cena(sc) {
      const gl = this.gl, s = sc.s, R = sc.R, f = this.fator, W = Math.round(sc.el.width * f), H = Math.round(sc.el.height * f), k = this.k = W / RW, I = sc.img2 || {};
      if (this.el.width !== W || this.el.height !== H) { this.el.width = W; this.el.height = H; }
      const sala = this.sala(sc.name, R, sc.img), q = LUZ[sc.name];
      const linho = I['mat/linho'] ? this.material('mat/linho', I['mat/linho'], { repete: 1 }).t : this.vazio;
      const base = { uRes: [W, H], uK: k, uN: s.noite, uHz: q.hz, uTeto: R.ceil, uPiso: R.floor, uG: R.glass, uF: R.frame, uCeu: q.ceu || [1.04, 1, .95], uE: this.ambiente(sc.name, sc.L, s.noite), uMedD: sala.med, uVD: sala.vd, uVN: sala.vn, uPD: sala.pd, uPN: sala.pn, uL: linho };
      gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (s.blind && s.drop > .001) this.persiana(sc, base, I);
      if (s.voil && s.voilIn > .01 && I['mat/' + s.voil]) this.leve(sc, base, I);
      if (s.drape && s.drapeIn > .01) this.cortina(sc, base, I);
      return this.el;
    }
    persiana(sc, base, I) {
      const s = sc.s, R = sc.R, f = R.frame, yT = f[1] - 3, yB = f[3] + 3, m = sc.mat(), n = R.segs.length, vao = clamp(1 - base.uE[1] / LUZ[sc.name].sol[1], 0, 1) * (1 - s.noite) * s.drop;
      R.segs.forEach((g, i) => {
        const x0 = g[0] + (i ? 1.6 : -2), x1 = g[1] - (i < n - 1 ? 1.6 : -2);
        if (s.blind === 'madeira') {
          const nome = 'mat/m-' + s.blindMat, img = I[nome], t = img ? this.material(nome, img, { srgb: 1, repete: 1, aniso: 1 }) : null, alu = s.blindMat === 'aluminio';
          this.usa('lam', Object.assign({}, base, { uVao: vao, uPri: i ? 1 : 0, uS: [x0, yT, x1, yB], uDrop: s.drop, uTilt: clamp(s.tilt, 0, 1), uP: alu ? 7.2 : 10.6, uY0: yT + 11, uLen: yB - yT - 16, uSeg: i + 1, uTex: t ? 1 : 0, uAlu: alu ? 1 : 0, uGrao: m.grao, uCorda: Math.max(2, Math.round((x1 - x0) / 150)), uEsp: alu ? .28 : 1.05, uAlb: lin(s.blindMat === 'nogueira' ? '#7d4f2e' : m.hex), uMed: t ? t.med : [.2, .2, .2], uM: t && t.t }));
        } else {
          const hex = sc.cor(s.blindCor), alb = lin(hex), esc = alb[0] + alb[1] + alb[2] < .5, rom = s.blind === 'romana';
          const im = rom && I['mat/romana'], t = im ? this.material('mat/romana', im, {}).t : this.vazio;
          this.usa('pano', Object.assign({}, base, { uVao: vao, uPri: i ? 1 : 0, uS: [x0, yT, x1, yB], uModo: { rolo: 0, romana: 1, double: 2, celular: 3 }[s.blind], uDrop: s.drop, uTilt: clamp(s.tilt, 0, 1), uA: m.A, uV: m.V, uBlack: s.blindMat === 'blackout' || s.blindMat === 'black' ? 1 : 0, uSeg: i + 1, uAlb: alb, uBar: s.blind === 'rolo' ? (esc ? lin('#4a3f36') : lin('#dcd6cb')) : alb, uM: t }));
        }
        this.pinta(x0 - 4, yT - 14, x1 + 4, yB + 18);
      });
    }
    /* quanto a persiana atrás já segurou a luz */
    atras(sc) {
      const s = sc.s; if (!s.blind || s.drop < .01) return { uBlY: -99, uBlA: 1 };
      const f = sc.R.frame, m = sc.mat(), o = 1 - s.tilt;
      return { uBlY: lerp(f[1], f[3] + 12, s.drop), uBlA: s.blind === 'madeira' ? lerp(.05, .75, Math.pow(o, .7)) : clamp((s.blind === 'double' ? lerp(m.A, .62, o) : m.A) * 1.25, 0, 1) };
    }
    leve(sc, base, I) {
      const s = sc.s, R = sc.R, n = 'mat/' + s.voil, t = this.material(n, I[n], { aniso: 1 }).t, c0 = R.curtain[0] + 10, c1 = R.curtain[1] - 10, meio = (c1 - c0) / 2, w = lerp(46, meio + 1, s.voilClose), y1 = lerp(R.ceil + 1, R.floor + 1, s.voilIn);
      this.usa('cort', Object.assign({}, base, { uC: [c0, c1], uW: w, uY0_: R.ceil, uY1: y1, uClose: s.voilClose, uIn: s.voilIn, uMeio: meio, uAlt: R.floor + 1 - R.ceil, ...this.atras(sc), uTipo: 1, uDens: s.voil === 'gaze' ? .56 : .42, uAlb: lin(sc.cor(s.voilCor)), uM: t, uMa: t }));
      this.pinta(c0 - 2, R.ceil - 1, c0 + w + 2, y1 + 2); this.pinta(c1 - w - 2, R.ceil - 1, c1 + 2, y1 + 2);
    }
    cortina(sc, base, I) {
      const s = sc.s, R = sc.R, p = pecas(s), a = I[p[0]], b = I[p[1]]; if (!a || !b) return;
      const c0 = R.curtain[0], c1 = R.curtain[1], st = (c1 - c0) * .115, meio = (c1 - c0) / 2, w = lerp(st, meio + 1.5, s.close), y1 = lerp(R.ceil + 1, R.floor + 2, s.drapeIn);
      const vel = s.fabric === 'veludo', pv = vel && s.drape === 'prega';
      this.usa('cort', Object.assign({}, base, {
        uC: [c0, c1], uW: w, uY0_: R.ceil, uY1: y1, uClose: s.close, uIn: s.drapeIn, uMeio: meio, uAlt: R.floor + 2 - R.ceil, ...this.atras(sc), uTipo: 0, uCorte: s.drape === 'wave' ? .02 : .004,
        uGlow: s.fabric === 'linho' ? .76 : vel ? 2 : 0, uLo: pv ? .2 : s.drape === 'wave' ? .5 : .42, uLoA: pv ? .22 : s.drape === 'wave' ? .4 : .46,
        uMix: 1 - clamp((s.close - .24) / .12, 0, 1), uVira: p[2], uAlb: lin(sc.cor(s.drapeCor)),
        uM: this.material(p[0], a, { aniso: 1 }).t, uMa: this.material(p[1], b, { aniso: 1 }).t
      }));
      const m = 34; this.pinta(c0 - m, R.ceil - 1, Math.min(c0 + w + m, (c0 + c1) / 2), y1 + 16); this.pinta(Math.max(c1 - w - m, (c0 + c1) / 2), R.ceil - 1, c1 + m, y1 + 16);
    }
  }
  function media(img) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16); try { const d = x.getImageData(0, 0, 16, 16).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) o[j] += Math.pow(d[i + j] / 255, 2.2) / 256; return o; } catch (e) { return [.3, .3, .3]; } }
  /* fotos usadas por cada cortina: [fechada, recolhida, espelhamento] */
  function pecas(s) {
    if (s.drape === 'prega') return s.fabric === 'veludo' ? ['mat/veludo', 'mat/veludo-a', 0] : ['mat/prega', 'mat/prega-a', 1];
    return ['mat/onda', 'mat/onda-a', 1];
  }
  /* nomes dos arquivos necessários para o estado */
  function precisa(s) {
    const n = [];
    if (s.blind === 'madeira' && ['nogueira', 'freijo', 'ebano'].includes(s.blindMat)) n.push('mat/m-' + s.blindMat);
    if (s.blind === 'romana') n.push('mat/romana');
    if (s.blind && s.blind !== 'madeira') n.push('mat/linho');
    if (s.voil) n.push('mat/' + s.voil);
    if (s.drape) n.push(...pecas(s).slice(0, 2), 'mat/linho');
    return n;
  }
  window.SolarTecidos = { pega: () => Tecidos.pega(), precisa };
})();
