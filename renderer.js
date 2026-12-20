/* Jinggong Lake · offline WebGL 2 renderer. World coordinates and Z-up axes match Blender. */
'use strict';
const JLRenderer=(()=>{
const header=`#version 300 es
precision highp float;
precision highp int;
uniform mat3 view;
uniform vec3 aim,cam;
uniform vec2 lens,sz;
uniform float focal;
vec4 project(vec3 p){
 vec3 q=view*(p-aim);
 return vec4(q.xy*lens,-q.z/188.,1.-q.z/focal);
}
`;
const triangle=`out vec2 uv;
void main(){uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(uv*2.-1.,.99999,1.);}`;
const mesh=`layout(location=0)in vec3 position;
layout(location=1)in vec2 oct;
layout(location=2)in vec3 sampleRGB;
layout(location=3)in float index;
out vec3 pos,normal,shade;
flat out int id;
void main(){
 pos=position*vec3(100.,74.,38.)-vec3(8.,8.,12.);
 vec3 n=vec3(oct,1.-dot(abs(oct),vec2(1.)));
 n.xy-=sign(n.xy)*max(0.,-n.z);
 normal=length(n)>.001?normalize(n):vec3(0,0,1);
 shade=sampleRGB;
 id=int(index+.5);
 gl_Position=project(pos);
}`;
const funcs=`
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float sat(float v){return clamp(v,0.,1.);}
float bell(float d,float r){return exp(-d*d/(r*r));}
float lum(vec3 p){return dot(p,vec3(.24,.68,.08));}
`;
const room=`in vec2 uv;
out vec4 frag;
uniform float yaw,pitch;
uniform vec3 lights[18];
void main(){
 vec2 nd=uv*2.-1.;
 vec3 ray=transpose(view)*vec3(nd/lens/focal,-1.);
 vec3 p=cam+ray*((-10.59-cam.z)/min(-.00001,ray.z));
 vec2 d=p.xy-vec2(36,28.98);
 float rad=length(d);
 float h=uv.y;
 float high=smoothstep(.15,.86,pitch);
 float plane=1.-smoothstep(46.,115.,rad);
 float depth=dot(d,vec2(-sin(yaw),cos(yaw)));
 float grd=mix(1.-smoothstep(.28,.46,h),plane,high);
 vec3 base=mix(vec3(.086,.087,.116),vec3(.235,.258,.337),smoothstep(.31,.78,h));
 base=mix(base,vec3(.062,.088,.142),smoothstep(.76,1.06,h));
 float a=uv.x*2.-1.;
 base+=vec3(.066,.012,.0)*bell(h-.46,.176);
 base-=vec3(.033)*a*a;
 vec2 ss=vec2(a*sz.x/sz.y*.5,uv.y);
 float offset=sin(yaw)*.08+(aim.x-42.)*.004;
 if(h>.48&&high<.98){
   for(int j=0;j<18;j++){
    vec3 L=lights[j];
    vec2 delta=ss-vec2((L.x-.5)*sz.x/sz.y+offset,L.y+cos(1.3*yaw)*.018);
    float dist=dot(delta,delta)/(L.z*L.z);
    float I=exp(-dist*.23)*.071+(1.-smoothstep(.15,1.44,dist))*.2;
    base+=I*(j%4==0?vec3(.25,.32,.58):vec3(1.,.5,.225))*(.32+.68*hash(vec2(float(j),.27)))*(1.-high);
   }
 }
 vec3 floorC=mix(vec3(.105,.071,.069),vec3(.161,.106,.083),bell(depth+32.,27.));
 float vein=(noise(p.xy*vec2(.14,1.98))-.5)*.02+(noise(p.xy*vec2(.38,4.3))-.5)*.016;
 floorC+=vein+vec3(.058,.032,.018)*bell(d.x+26.,29.);
 float pool=bell(abs(d.x)-47.,15.)*bell(depth+6.,47.);
 floorC+=mix(vec3(.147,.081,.045),vec3(.061,.079,.112),smoothstep(0.,22.,d.x))*pool;
 vec2 delta=abs(d)-vec2(36.2,29.8);
 float sep=length(max(delta,0.))+min(max(delta.x,delta.y),0.);
 float sh=1.-.87*exp(-max(0.,sep)*.43);
 floorC*=sh;
 floorC+=vec3(.185,.092,.029)*bell(d.x,10.)*bell(abs(d.y)-39.,4.8);
 floorC+=vec3(.103,.049,.019)*bell(d.x,29.)*bell(abs(d.y)-34.,3.);
 vec3 c=mix(base,floorC,grd);
 c+=vec3(.06,.032,.018)*bell(h-.293,.051)*(1.-high);
 c+=.005*(hash(gl_FragCoord.xy)-.5);
 frag=vec4(c,1.);
}`;
const body=`in vec3 pos,normal,shade;
flat in int id;
uniform int group;
uniform vec3 palette[64];
uniform sampler2D land,road,stone,cork,stamp,oaka,oakb,oakl,oakr,signa,signb;
out vec4 frag;
vec2 topUV(vec2 c,float w,float r){return vec2(.5)+vec2(-1.,r)*(pos.xy-c)/w;}
vec2 frontUV(vec2 c,float w,float r,vec2 p,float a){return vec2(.5)+vec2(a,-r)*(p-c)/w;}
void main(){
 vec3 V=normalize(cam-pos),N=normalize(normal);
 if(dot(N,V)<0.)N=-N;
 vec3 c,base=palette[id];
 vec3 refl=reflect(-V,N);
 float rim=pow(1.-abs(dot(N,V)),3.);
 float gleam=bell(refl.x+.48,.26)*bell(refl.z-.7,.27);
 if(group==1){
    c=texture(land,topUV(vec2(36,28.98),74.,4096./3320.)).rgb;
    if(id==7)c+=vec3(.013,.019,.026)*(rim+.5*gleam);
 }else if(group==2){
    c=texture(road,topUV(vec2(36,38.25),73.,3584./890.)).rgb;
    if(lum(c)<.045)c=vec3(.212,.215,.24);
    c*=.89+.11*abs(N.z);
 }else if(group==3){
    float a=pos.y<28.98?1.:-1.;
    vec2 A=frontUV(vec2(36,-7.28),77.8,3072./304.,pos.xz,a);
    vec2 B=frontUV(vec2(28.98,-7.28),63.5,8.,pos.yz,pos.x<36.?-1.:1.);
    vec3 ca=a>0.?texture(oaka,A).rgb:texture(oakb,A).rgb;
    vec3 cb=pos.x<36.?texture(oakl,B).rgb:texture(oakr,B).rgb;
    c=mix(ca,cb,smoothstep(.26,.77,abs(N.x)));
    if(abs(N.z)>.83||lum(c)<.033)c=vec3(.20,.096,.041)*(.67+.45*noise(pos.xy*vec2(.48,6.)));
    c+=vec3(.15,.082,.036)*(gleam+rim*.37);c*=vec3(1.,.92,.89);
 }else if(group==4){
    float a=pos.y<28.98?1.:-1.;
    vec2 A=frontUV(vec2(36,-6.602),24.6,1568./288.,pos.xz,a);
    c=a>0.?texture(signa,A).rgb:texture(signb,A).rgb;
    c*=vec3(.83,.825,.83)+.115*cos(refl.x*7.7+pos.x*.126);if(a<0.)c=pow(c,vec3(.68))*vec3(1.24,1.04,.76);
    if(id==53)c=vec3(.104,.049,.021);
    else c+=vec3(.158,.106,.042)*(gleam+rim*.59);
 }else if(group==5){
    vec2 p=frontUV(vec2(38.196,4.59),7.92*620./1024.,620./1024.,pos.xz,1.);
    c=texture(stone,p).rgb;
    if(pos.y>3.5||abs(N.x)>.84||lum(c)<.05)c=vec3(.557,.482,.42)*(.73+.35*noise(pos.xz*vec2(40.,3.))+.27*N.z);
 }else if(group==6){
    vec2 m=frontUV(vec2(28.98,10.38),16.9,1.,pos.yz,1.);
    vec2 u=frontUV(vec2(87.,10.38),17.2*.625,.625,pos.xz,1.);
    vec3 face=texture(stamp,m).rgb;
    vec3 side=texture(cork,u).rgb;
    side*=1.-.23*smoothstep(25.,34.,pos.y);
    vec2 grain=pos.yz+pos.x*vec2(1.,.51);
    float grit=.69+.22*noise(grain*9.8)+.19*noise(grain*3.17)-.48*smoothstep(.55,.81,noise(grain*5.61));
    vec3 under=vec3(.412,.21,.108)*grit;
    side=mix(under,side,smoothstep(81.63,82.05,pos.x)*smoothstep(.037,.129,lum(side)));
    c=mix(side,face,smoothstep(90.39,90.708,pos.x));
    if(id==61)c=vec3(.234,.086,.03);
 }else{
   vec3 normalFace=normalize(cross(dFdx(pos),dFdy(pos)));
   if(id==2||id==13||id==14||id==23||id==27||id==29||id==32||id==34||id==35||id==54||id==56)N=normalFace;
   float key=max(0.,dot(N,normalize(vec3(-.88,-.32,1.))));
   float blue=max(0.,dot(N,normalize(vec3(.52,1.,.91))));
   float front=max(0.,dot(N,normalize(vec3(.23,-1.,.53))));
   vec3 diffuse=vec3(.279,.312,.438)+key*vec3(.718,.537,.356)+blue*vec3(.234,.334,.516)+front*vec3(.122,.112,.093);
   vec3 power=base*diffuse;
   vec3 L=1.75*shade*shade;
   float k=lum(L)/max(lum(base),.008);
   float baked=smoothstep(.005,.25,k)*.70;
   if(id==2||id==27||id==29||id==34||id==35)baked*=.45;
   vec3 v=mix(power,max(.16*power,L),baked);
   c=pow(max(vec3(0.),v),vec3(.447))*.889;
   if(id==2)c*=.83;
   if(id==3||id==9)c=c*.893+vec3(.075,.072,.083);
   if(id==31)c=vec3(.616,.076,.031);
   if(id==3||id==9)c=mix(c,pow(base*diffuse,vec3(.45))*.904,.28);
   if(id==34&&pos.x>63.&&pos.y>22.&&pos.y<27.&&pos.z<3.56){
     c*=.95-.28*bell(3.39-pos.z,.68)-.14*bell(pos.z-.28,.69);
   }
   if(id==35||id==37)c*=.94;
   if(id==26&&pos.z>1.)c*=.81;
   if(id>=58&&id<=60)c*=vec3(1.18,1.08,1.018);
   if(id==48||id==49||id==54)c+=vec3(.21,.146,.085)*(gleam+.64*rim)+vec3(.055,.032,.01);
   if(id==51)c*=.72+.34*noise(pos.xz*vec2(.4,8.));if(id==49&&pos.z<-.9&&pos.z>-4.)c+=vec3(.32,.17,.02);
   if(id==57)c=vec3(1.,.885,.715)*(.837+.2*key);
   if(id>=62)c=vec3(.88,.92,1.);
 }
 frag=vec4(min(c,vec3(1.)),1.);
}`;

const crystal=`in vec3 pos,normal,shade;
uniform sampler2D scene;
out vec4 frag;
void main(){
 vec3 N=normalize(normal),V=normalize(cam-pos);
 float face=dot(N,V);
 if(face<0.)N=-N;
 float edge=sat(shade.r);
 float low=(shade.g*255.-128.)/127.;
 float side=(shade.b*255.-128.)/127.;
 edge*=1.-.998*smoothstep(.003,.315,max(low*V.y,side*V.x));
 vec3 R=reflect(-V,N);
 float f=pow(1.-abs(face),3.1);
 float glass=gl_FrontFacing?1.:.285;
 vec2 tc=gl_FragCoord.xy/sz;
 vec2 d=(view*N).xy*lens*.5;
 vec3 transmitted=texture(scene,clamp(tc-d*(.11+edge*(.47+1.35*f)),.0001,.9999)).rgb;
 float variation=.49+.86*noise((pos.xy+pos.z*vec2(.18,.48))*.142);
 vec3 glint=vec3(.38,.57,.71)*(.04+.48*f);
 glint+=vec3(1.,.57,.28)*bell(R.y+.389,.103)*.64;
 glint+=vec3(1.,.76,.47)*bell(R.y+.25,.038)*1.12;
 glint+=vec3(.55,.75,1.)*bell(R.y-.19,.048)*.77;
 glint+=vec3(.61,.79,1.)*bell(R.z-.296,.049)*.46;
 glint+=vec3(1.,.73,.49)*bell(R.z-.743,.042)*.48;
 glint+=vec3(.88,.96,1.)*bell(abs(R.x)-.62,.038)*.39;
 glint+=vec3(1.,.797,.495)*bell(abs(R.x)-.76,.073)*.45;
 float gold=max(bell(abs(R.x)-.925,.031)*bell(R.z+.017,.48),bell(R.z+.65,.064)*.97);
 float comb=bell(R.z-.015,.03)*.46+bell(R.z-.44,.033)*.35;
 float frost=bell(abs(R.x)-.448,.065)*bell(R.z,.36);
 float lower=bell(pos.z+2.86,.86);
 float top=bell(pos.z-23.47,.86);
 float sideband=bell(abs(pos.x-36.)-40.,1.1)*(.39+.61*bell(pos.z-6.,8.));
 float high=gold*(.65*sideband+.44)+comb*top;
 glint+=vec3(1.,.755,.51)*(high+lower*(bell(pos.z+2.23,.2)*1.5+.35));
 glint+=vec3(.93,.952,1.)*(.71*frost+.49*top*comb+.34*sideband*bell(R.y+.78,.129));
 glint*=.92+bell(pos.z-22.4,2.4)*.27;
 vec3 extra=texture(scene,clamp(tc+d*(2.4+3.*f),.0001,.9999)).rgb;
 vec3 opt=mix(mix(transmitted,extra,.23)*vec3(.72,.78,.88),vec3(.019,.033,.057),.27+.47*f);
 // Long narrow gallery lights caught by the two real bevels of the shell.
 float wing=smoothstep(35.7,38.,abs(pos.x-36.))*smoothstep(28.3,31.3,abs(pos.y-28.98));
 float onSide=wing*(1.-smoothstep(.17,.59,abs(N.z)))*smoothstep(.24,.71,abs(V.y));
 float s1=bell(abs(N.x)-.607-.072*V.x,.036);
 float s2=bell(abs(N.x)-.787-.051*V.x,.021);
 float s3=bell(abs(N.x)-.28+.06*V.x,.043);
 float skirt=(1.-smoothstep(.09,.42,abs(N.x)))*smoothstep(29.,32.,abs(pos.y-28.98))*smoothstep(.42,.82,abs(V.y));
 vec3 lights=onSide*(vec3(1.,.696,.43)*(1.34*s1+.79*s2)*bell(pos.z-6.7,8.6)+vec3(.66,.824,1.)*s3*.76);
 lights+=skirt*(vec3(1.,.732,.474)*1.28*bell(N.z+.629+.067*V.z,.071)*bell(pos.z+.89,3.8)+
     vec3(.837,.907,1.)*.94*bell(N.z-.702-.08*V.z,.037)*bell(pos.z-22.5,2.8));
 glint+=lights;
 vec3 color=opt+glint*variation;
 float amt=sat((.64+.49*f+.43*lum(glint))*edge+.006);
 frag=vec4(color,amt*glass);
}`;
const snowVS=`layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in vec4 c;
uniform float time,density;
out vec2 sprite;
out float intensity,depth;
void main(){
 float f=fract(b.y+time*c.y/48.);
 float t=f*c.x;
 vec3 p=vec3(a.xy+vec2(a.w*(.65*sin(a.z+t*5.1)+.3*sin(2.2*a.z+t*12.7)),b.x*(.62*cos(a.z*.74+t*6.45)+.37*sin(1.6*a.z+t*10.3))),b.w-t*23.6);
 vec3 d=max(abs(p-vec3(36.,28.98,10.38))-vec3(35.8,27.24,7.12),0.);
 float gap=4.22-length(vec2(d.x,max(0.,length(d.yz)-1.26)));
 float r=b.z;
 float flutter=.5+.5*cos(6.283185*(c.z+f*3.));
 intensity=smoothstep(.0,.071,f)*(1.-smoothstep(.904,1.,f))*(.67+.33*c.w)*(.76+flutter*.24)*smoothstep(.0,.14,gap-r);
 vec2 q=vec2(gl_VertexID==1||gl_VertexID==3?1.:-1.,gl_VertexID<2?-1.:1.);
 sprite=q;
 float angle=6.283185*(f+c.z);
 vec2 dir=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(q*vec2(1.,.71+.29*flutter));
 vec4 P=project(p);
 float pix=lens.x*sz.x*.5/P.w;
 // Bound even the antialiased sprite footprint by the rounded inner wall.
 float rr=min(max(.87,r*pix*1.54),max(0.,gap-.035)*pix*.85);
 P.xy+=dir*rr*2.*P.w/sz;
 depth=P.z/P.w*.5+.5;
 intensity*=min(1.,.31+r*pix*1.08)*density;
 gl_Position=P;
}`;
const snowFS=`in vec2 sprite;in float intensity,depth;uniform highp sampler2D opaqueZ;
out vec4 frag;
void main(){
 float z=texture(opaqueZ,gl_FragCoord.xy/sz).r;
 float k=1.-smoothstep(.14,1.,length(sprite));
 frag=vec4(.979,.988,1.,intensity*k*smoothstep(.0,.00034,z-depth));
}`;
const imageFS=`in vec2 uv;uniform sampler2D base;uniform vec2 stepPx;
uniform highp sampler2D zs;
uniform float unit;
float slope(vec2 p,float z,float gap){
 float q=(z-texture(zs,p).r)*376.;
 return q*inversesqrt(gap*gap+q*q)*(1.-smoothstep(.4,1.62,abs(q)));
}
float crevice(){
 float z=texture(zs,uv).r;
 if(z>.995||unit==0.)return 0.;
 float halo=0.;
 float theta=hash(gl_FragCoord.xy)*1.57;
 vec2 d=vec2(cos(theta),sin(theta));
 for(int i=0;i<7;i++){
   float r=(.087+float(i)*.081);
   vec2 q=round(d*r*unit)*stepPx;
   float g=length(q/stepPx)/unit;
   halo+=max(0.,slope(uv+q,z,g+.025)+slope(uv-q,z,g+.025)-.085);
   d=mat2(.36236,.93204,-.93204,.36236)*d;
 }
 return min(.32,halo*.030);
}
out vec4 frag;
void main(){
 vec3 center=texture(base,uv).rgb;
 vec3 a=texture(base,uv+stepPx*vec2(.42,.42)).rgb;
 vec3 b=texture(base,uv+stepPx*vec2(-.42,.42)).rgb;
 vec3 c=texture(base,uv+stepPx*vec2(.42,-.42)).rgb;
 vec3 d=texture(base,uv-stepPx*vec2(.42,.42)).rgb;
 vec3 rgb=.2*(center+a+b+c+d);
 frag=vec4(rgb*(1.-vec3(1.,.95,.85)*crevice()),1.);
}`;
function raw(text){
 const bin=atob(text),bytes=new Uint8Array(bin.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=bin.charCodeAt(i);
 return bytes;
}
async function unpack(src){
 const stream=new Blob([raw(src)]).stream().pipeThrough(new DecompressionStream('gzip'));
 const buffer=await new Response(stream).arrayBuffer();
 const h=new Uint32Array(buffer,0,10),n=h[0],k=h[1];
 const qp=new Uint16Array(buffer,40,n*3),attrs=new Uint8Array(buffer,40+n*6,n*6);
 const vi=new Uint8Array(buffer,40+n*12);
 const verts=new Uint8Array(n*12),u16=new Uint16Array(verts.buffer),ix=new Uint32Array(k);
 if(vi.length!==4*k)throw Error('模型数据未完整解压');
 for(let c=0;c<3;c++){
  let p=0;
  for(let j=0;j<n;j++){p+=qp[c*n+j];u16[j*6+c]=p;}
 }
 for(let j=0;j<n;j++)for(let c=0;c<6;c++)verts[12*j+6+c]=attrs[c*n+j];
 let sum=0;
 for(let i=0;i<k;i++){
  let v=vi[i]|vi[i+k]<<8|vi[i+2*k]<<16|vi[i+3*k]<<24;
  sum+=(v>>>1)^-(v&1);
  ix[i]=sum;
 }
 return {h,verts,ix};
}
const uniforms=(p)=>new Proxy({}, {get:(obj,name)=>name in obj?obj[name]:(obj[name]=p.gl.getUniformLocation(p,name))});
async function create(canvas,onStatus){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!gl)throw Error('需要 WebGL 2。请开启浏览器的图形加速，并更新显卡驱动。');
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 const dbg=gl.getExtension('WEBGL_debug_renderer_info');
 const sw=/swiftshader|llvmpipe|software/i.test(dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'');
 function shader(type,code){
   const s=gl.createShader(type);gl.shaderSource(s,header+code);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s;
 }
 function program(v,f){
   const p=gl.createProgram();p.gl=gl;
   gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,funcs+f));gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   p.u=uniforms(p);return p;
 }
 const floor=program(triangle,room),surface=program(mesh,body),wall=program(mesh,crystal),dust=program(snowVS,snowFS),photo=program(triangle,imageFS);
 const show=program(triangle,`in vec2 uv;uniform sampler2D picture;out vec4 frag;void main(){frag=vec4(texture(picture,uv).rgb,1.);}`);
 const use=p=>gl.useProgram(p);
 const bind=(id,t)=>{gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(gl.TEXTURE_2D,t);};
 const paint=(p,id,k,t)=>{bind(id,t);gl.uniform1i(p.u[k],id);};
 const disk=[],palette=new Float32Array(window.JLpalette.flatMap(m=>m.slice(1,4)));
 use(surface);gl.uniform3fv(surface.u.palette,palette);
 const bokeh=[[-.007,.905,.071],[.067,.88,.039],[.113,.936,.041],[.146,.871,.019],[.226,.905,.03],[.175,.917,.031],[.264,.956,.028],[.289,.928,.018],[.88,.896,.051],[.957,.941,.059],[.993,.864,.029],[.985,.766,.038],[.923,.818,.041],[.021,.961,.06],[.046,.82,.046],[.106,.879,.019],[.847,.933,.04],[.99,.687,.029]];
 use(floor);gl.uniform3fv(floor.u.lights,bokeh.flat());
 async function loadTexture(key,i){
   const pic=new Image();pic.src=window.JLmaps[key];await pic.decode();
   const t=gl.createTexture();bind(i,t);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   for(const x of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,x,gl.CLAMP_TO_EDGE);
   if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(sw?2:8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   gl.generateMipmap(gl.TEXTURE_2D);
   disk[i]={t,key};
 }
 function buffer(target,data){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
 function attrib(i,width,format,stride,offset,norm=false,div=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,width,format,norm,stride,offset);if(div)gl.vertexAttribDivisor(i,div);}
 async function geometry(src){
   const {h,verts,ix}=await unpack(src);
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   buffer(gl.ARRAY_BUFFER,verts);buffer(gl.ELEMENT_ARRAY_BUFFER,ix);
   attrib(0,3,gl.UNSIGNED_SHORT,12,0,true);attrib(1,2,gl.BYTE,12,6,true);attrib(2,3,gl.UNSIGNED_BYTE,12,8,true);attrib(3,1,gl.UNSIGNED_BYTE,12,11);
   gl.bindVertexArray(null);return {vao,counts:h.slice(2)};
 }
 const snowVA=gl.createVertexArray();gl.bindVertexArray(snowVA);
 const tracks=raw(window.JLpaths);buffer(gl.ARRAY_BUFFER,tracks);
 for(let i=0;i<3;i++)attrib(i,4,gl.FLOAT,48,i*16,false,1);
 gl.bindVertexArray(null);
 onStatus(38);
 const normals=await Promise.all([geometry(window.JLdrift),Promise.all(Object.keys(window.JLmaps).map(loadTexture))]);
 const draft=normals[0];onStatus(73);
 const full=await geometry(window.JLstill);
 window.JLstill=window.JLdrift=window.JLmaps=null;
 onStatus(95);



 // Persistent color/depth buffers let snowfall run independently of geometry updates.
 function target(withZ,copy){
   const fb=gl.createFramebuffer();
   function layer(z,attach){
     const t=gl.createTexture();bind(0,t);
     for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,z?gl.NEAREST:gl.LINEAR);
     for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
     if(attach)gl.framebufferTexture2D(gl.FRAMEBUFFER,z?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
     return t;
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   const rgb=layer(false,true),depth=withZ?layer(true,true):null,snap=copy?layer(false,false):null;
   let w=0,h=0;
   function start(W,H){
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
     gl.viewport(0,0,W,H);
     if(w===W&&h===H)return;
     w=W;h=H;
     for(const t of [rgb,snap])if(t){bind(0,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);}
     if(depth){bind(0,depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);}
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('显卡无法分配画面缓存，请缩小窗口并刷新。');
   }
   return {fb,rgb,depth,snap,start};
 }
 const stage=target(true,true),result=target(false,false);
 let W,H,mat,lens,eye,focus,origin;
 function setup(p,w,h){
   use(p);
   gl.uniformMatrix3fv(p.u.view,false,mat);
   gl.uniform3fv(p.u.aim,origin);
   gl.uniform3fv(p.u.cam,eye);
   gl.uniform2fv(p.u.lens,lens);
   gl.uniform2f(p.u.sz,w,h);
   gl.uniform1f(p.u.focal,focus);
 }
 function scene(state,moving){
   let {yaw,pitch,aim,width,focal}=state;
   const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.sin(pitch),u=Math.cos(pitch);
   mat=[c,-s*t,s*u,s,c*t,-c*u,0,u,t];
   origin=aim;focus=focal;eye=[aim[0]+s*u*focal,aim[1]-c*u*focal,aim[2]+t*focal];
   W=canvas.width;H=canvas.height;
   lens=[2/width,2*W/(width*H)];
   const scale=Math.min(moving?(sw?.70:1.13):1.72,Math.sqrt((moving?(sw?580000:2500000):6860000)/(W*H)),6060/Math.max(W,H));
   const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
   stage.start(w,h);
   gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.bindVertexArray(null);setup(floor,w,h);
   gl.uniform1f(floor.u.yaw,yaw);gl.uniform1f(floor.u.pitch,pitch);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);
   const model=moving?draft:full;
   setup(surface,w,h);
   disk.forEach(({key,t},i)=>paint(surface,i,key,t));
   gl.bindVertexArray(model.vao);
   let offset=0;
   for(let group=0;group<7;group++){
     const n=model.counts[group];gl.uniform1i(surface.u.group,group);
     if(n)gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,offset);
     offset+=4*n;
   }
   bind(0,stage.snap);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
   setup(wall,w,h);paint(wall,0,'scene',stage.snap);
   gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.drawElements(gl.TRIANGLES,model.counts[7],gl.UNSIGNED_INT,offset);
   gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
   result.start(W,H);
   gl.bindVertexArray(null);use(photo);
   paint(photo,0,'base',stage.rgb);paint(photo,1,'zs',stage.depth);
   gl.uniform1f(photo.u.unit,moving?0:Math.min(95,w/width));gl.uniform2f(photo.u.stepPx,1/w,1/h);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 function frame(seconds){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.viewport(0,0,W,H);gl.disable(gl.BLEND);use(show);paint(show,0,"picture",result.rgb);
   gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
   gl.viewport(0,0,W,H);
   gl.enable(gl.BLEND);
   setup(dust,W,H);paint(dust,0,'opaqueZ',stage.depth);
   gl.uniform1f(dust.u.time,seconds%48);gl.uniform1f(dust.u.density,1.);
   gl.bindVertexArray(snowVA);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,tracks.length/48);
   gl.bindVertexArray(null);gl.disable(gl.BLEND);
 }
 return {scene,frame,sw};
}
return {create};
})();





