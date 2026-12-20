'use strict';
(async()=>{
const $=id=>document.getElementById(id),canvas=$('lake');
const viewButtons=[...document.querySelectorAll('.views button')];
function error(ex){
  $('loading').classList.remove('done');$('msg').textContent=ex.message||String(ex);
  console.error(ex);
}
canvas.addEventListener('webglcontextlost',()=>error(Error('图形设备连接中断，请刷新网页。')));
try{
  if(!window.JLpaths||!window.JLstill||!window.JLmaps||!window.JLdrift||!window.JLpalette)throw Error('资源未完整加载。请解压整个文件夹，并保留 assets 目录。');
  if(!window.DecompressionStream)throw Error('浏览器版本过旧。请用新版 Edge 或 Chrome 打开。');
  const engine=await JLRenderer.create(canvas,n=>$('bar').style.width=n+'%');
  const rad=Math.PI/180;
  const preset=[
   [0,20.45,108.8,42,28.85,6.6,1130],
   [-17,28.8,141,41.5,29,4.38,390],
   [180,19,109,42.1,29,6.7,890],
   [0,90,136,42.1,29,6,2400],
   [25,10,50,80,22,9,202],
   [10,20,44,54.2,15.8,4.36,178]
  ];
  function pose(i){const [a,b,w,x,y,z,l]=preset[i];return [a*rad,b*rad,w,x,y,z,1/l,i<4?w:400]}
  let now=pose(0),target=now.slice(),auto=false,snow=true,drag=false,updated=true,settle=true,active=0;
  let start=0,ms=0,last=0,elapsed=0,lastDraw=-1000,from=null;
  const clamp=(x,l,h)=>Math.min(h,Math.max(x,l));
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const scale=Math.min(2.5,devicePixelRatio||1,Math.sqrt(3700000/(w*h)),5480/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    updated=true;settle=true;
  }
  window.addEventListener('resize',resize);resize();
  function width(p){
    const H=canvas.clientHeight;
    const aspect=canvas.width/canvas.height, safe=H<565?.78:H<740?.676:.625;
    // Fit the projected extents through a full revolution. A manual zoom or pan
    // remains independent of these bounds, even when crossing the rear view.
    const ca=Math.abs(Math.cos(p[0])),sa=Math.abs(Math.sin(p[0])),sb=Math.sin(p[1]),cb=Math.cos(p[1]);
    const widescreen=Math.max(1,aspect*safe);
    let fitted=108.8*widescreen;
    for(const [x,y,z] of [[45.75,32.5,16.55],[43.84,30.84,17.19]]){
       const across=ca*x+sa*y,along=sa*x+ca*y;
       const vert=(sb*along+cb*z)/Math.max(.62,1-Math.abs(cb*along-sb*z)*p[6]);
       fitted=Math.max(fitted,across*2.28,vert*2.46*aspect*safe/.625);
    }
    return p[2]*Math.max(widescreen,fitted/p[7]);
  }
  function highlight(id){
    active=id;viewButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(id===j)));
  }
  function orbit(ok){auto=ok;$('orbit').setAttribute('aria-pressed',String(auto));}
  function manual(){
    if(auto)orbit(false);
    if(active!==-1)highlight(-1);
    if(from){from=null;target=now.slice();}
  }
  function choose(id){
    orbit(false);highlight(id);
    target=pose(id);from=now.slice();
    target[0]=now[0]+Math.atan2(Math.sin(target[0]-now[0]),Math.cos(target[0]-now[0]));
    start=performance.now();ms=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.min(1270,620+210*Math.abs(target[0]-now[0]));
    updated=true;
  }
  viewButtons.forEach(b=>b.onclick=()=>choose(+b.dataset.id));
  $('snow').onclick=()=>{
    snow=!snow;
    const b=$('snow'),label=snow?'暂停飘雪':'继续飘雪';
    b.classList.toggle('stopped',!snow);b.title=label+'（空格）';b.setAttribute('aria-label',label);
    b.querySelector('span').textContent=label;last=performance.now();
  };
  $('orbit').onclick=()=>{
    if(auto){orbit(false);return;}
    manual();orbit(true);
    target[2]=Math.max(target[2],150);target[7]=150;target[1]=clamp(target[1],15*rad,21*rad);
    target[3]=40;target[4]=28.98;target[5]=5.68;target[6]=1/520;
  };
  if(!document.fullscreenEnabled)$('fs').hidden=true;
  $('fs').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen()?.catch(()=>{});};
  document.addEventListener('fullscreenchange',()=>{
    const t=document.fullscreenElement?'退出全屏':'全屏';
    $('fs').setAttribute('aria-label',t);$('fs').title=t+'（F）';resize();
  });
  function zoom(k){manual();target[2]=clamp(target[2]*k,9,214);}
  function rotate(x,y){manual();target[0]-=x;target[1]=clamp(target[1]+y,.045,Math.PI/2);}
  function pan(dx,dy){
    manual();
    const a=target[0],b=target[1],k=width(target)/canvas.clientWidth;
    target[3]=clamp(target[3]-k*(dx*Math.cos(a)+dy*Math.sin(a)*Math.sin(b)),-12,101);
    target[4]=clamp(target[4]-k*(dx*Math.sin(a)-dy*Math.cos(a)*Math.sin(b)),-12,72);
    target[5]=clamp(target[5]+k*dy*Math.cos(b),-12,30);
  }
  $('in').onclick=()=>zoom(.79);$('out').onclick=()=>zoom(1/.79);
  $('reset').onclick=()=>choose(0);
  canvas.addEventListener('wheel',ev=>{
    ev.preventDefault();zoom(Math.exp(clamp(ev.deltaY*(ev.deltaMode?.04:.00135),-.52,.52)));
  },{passive:false});
  canvas.oncontextmenu=e=>e.preventDefault();
  const pts=new Map();
  let touchTap=0,travel=0,panning=false;
  canvas.onpointerdown=e=>{
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId,[e.clientX,e.clientY]);drag=true;travel=pts.size===1?0:100;
    panning=e.shiftKey||e.button===2||e.button===1;
    if(auto)manual();
  };
  canvas.onpointermove=e=>{
    if(!pts.has(e.pointerId))return;
    const [x,y]=pts.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y;
    pts.set(e.pointerId,[e.clientX,e.clientY]);travel+=Math.hypot(dx,dy);
    if(pts.size===2){
      const [a,b]=[...pts.entries()].find(([id])=>id!==e.pointerId)[1];
      zoom(Math.max(6,Math.hypot(a-x,b-y))/Math.max(6,Math.hypot(a-e.clientX,b-e.clientY)));
      pan(dx/2,dy/2);
    }else if(pts.size===1){
      const k=4.35/Math.max(410,canvas.clientWidth);
      if(panning||e.shiftKey)pan(dx,dy);else rotate(k*dx,k*dy*.72);
    }
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if(!pts.delete(e.pointerId))return;
    drag=pts.size>0;
    if(!drag&&e.pointerType==='touch'&&travel<5){
      if(performance.now()-touchTap<340)choose(0);
      touchTap=performance.now();
    }
  };
  canvas.ondblclick=()=>choose(0);
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
    const map={ArrowLeft:()=>rotate(.14,0),ArrowRight:()=>rotate(-.14,0),ArrowUp:()=>rotate(0,.09),ArrowDown:()=>rotate(0,-.09),
    Equal:()=>zoom(.83),Minus:()=>zoom(1/.83),KeyR:()=>choose(0),KeyA:()=>$('orbit').click(),KeyF:()=>$('fs').click(),Space:()=>$('snow').click(),
    KeyH:()=>$('hud').classList.toggle('hide'),Escape:()=>$('hud').classList.remove('hide')};
    if(map[e.code]){e.preventDefault();map[e.code]();}
    if(/^Digit[1-6]$/.test(e.code))choose(Number(e.key)-1);
  });
  document.addEventListener('visibilitychange',()=>last=performance.now());
  function render(t){
    const dt=last?clamp(t-last,0,250):0;last=t;
    if(snow)elapsed=(elapsed+dt*.001)%48;
    if(auto)target[0]+=dt*.000105;
    let moving=false;
    if(from){
      let f=ms?clamp((t-start)/ms,0,1):1;
      f=f*f*(3-2*f);now=from.map((v,i)=>v+(target[i]-v)*f);
      if(f>=1)from=null;else moving=true;
      updated=true;
    }else{
      const a=1-Math.exp(-dt/(drag?24:65));
      now=now.map((v,i)=>{
        let diff=target[i]-v;
        if(diff===0)return v;
        updated=true;
        if(Math.abs(diff)<[.00021,.00021,.014,.008,.008,.008,.000001,.01][i])return target[i];
        moving=true;
        return v+diff*a;
      });
    }
    moving=moving||auto;
    if(moving&&t-lastDraw<(engine.sw?60:12)){requestAnimationFrame(render);return;}
    if(updated||(!moving&&settle)){
      engine.scene({yaw:now[0],pitch:now[1],width:width(now),aim:now.slice(3,6),focal:1/now[6]},moving);
      updated=false;settle=moving;lastDraw=t;
      engine.frame(elapsed);
    }else if(snow)engine.frame(elapsed);
    requestAnimationFrame(render);
  }
  render(performance.now());
  $('bar').style.width='100%';
  requestAnimationFrame(()=>{$('hud').hidden=false;$('loading').classList.add('done');document.body.dataset.ready='true';});
}catch(e){error(e);}
})();


