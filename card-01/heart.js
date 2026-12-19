import { makeLagoon } from './lagoon.js?v=43';

const {min,max,sin,cos,PI,exp}=Math;
const clamp=x=>min(1,max(0,x));
function ease(x){x=clamp(x);return x*x*(3-2*x);}
const bell=(x,center,duration)=>exp(-(((x-center)/duration)**2));

// Both sides reference the very same drawing. The bill, eye and two ends
// of the neck all rotate about the skull with the exact same transform.
function swans(svg) {
  const get=id=>svg.querySelector('#'+id);
  const left=get('swan-left'),right=get('swan-right'),plume=get('plume');
  const neck=get('swan-neck'),shade=get('neck-shade'),shine=get('neck-light');
  const edge=get('neck-filigree'),head=get('swan-head');
  let posed=-1;
  function bend(q) {
    if(q===posed)return;
    posed=q;
    const up=1-q,angle=-51*up,cs=cos(angle*PI/180),sn=sin(angle*PI/180);
    const hx=-36-55*up,hy=-113-50*up;
    const pt=(x,y)=>[hx+cs*(x+36)-sn*(y+113),hy+sn*(x+36)+cs*(y+113)].join(' ');
    const joint=(x,y,dx,dy)=>[x+dx*up,y+dy*up].join(' ');
    head.setAttribute('transform','translate('+hx+' '+hy+') rotate('+angle+') translate(36 113)');
    // The control points on both sides of each joint are collinear even
    // halfway through the bow. No hinge appears at the base of the skull.
    const nape=joint(-90,-129,-58,-27);
    const outside='C'+joint(-140,-46,50,-2)+' '+joint(-129,-103.5,-37,-1.5)+' '+nape;
    neck.setAttribute('d',
      'M-303 -5Q-274 13 -232 14C-198 0 -154 4 -120 16Q'+joint(-86.7,24.2,-15,0)+' -99 8'+
      outside+'C'+joint(-64,-146,-72,-44)+' '+pt(-25,-146)+' '+pt(-9,-119)+
      'Q'+pt(-1,-112)+' '+pt(-.5,-103)+'L'+pt(-16,-92)+
      'C'+pt(-25,-89)+' '+pt(-31,-96)+' '+pt(-44,-99)+
      'C'+pt(-90,-116)+' '+joint(-103,-72,34,-16)+' '+joint(-79,-32,12,-16)+
      'C'+joint(-55,8,-10,-16)+' -1.4 19 -.65 65'+
      'C0 107 -39 121 -106 119C-198 117 -252 93 -282 40Q-288 29 -303 -5Z');
    shade.setAttribute('d','M-99 8'+outside+
      'C'+joint(-123,-82,-18,-26)+' '+joint(-79,-2,4,-38)+' -69 13Q-40 47 -90 63Q-61 36 -99 8Z');
    shine.setAttribute('d','M'+pt(-47,-104)+'C'+pt(-91,-119)+' '+joint(-109,-70,35,-16)+' '+joint(-83,-30,11,-16)+
      'C'+joint(-57,10,-13,-16)+' -5 23 -6 60');
    edge.setAttribute('d','M-88 13C'+joint(-129,-41,52,-7)+' '+joint(-138,-88,-19,-17)+' '+joint(-98,-119,-44,-23));
  }
  return function draw(t,fly,world) {
    const q=ease((t-2.4)/.9);
    bend(q);
    const depart=ease((fly-.14)/.85),idle=sin(t*1.86);
    const rise=(1-q)*sin(3.7*t)*4;
    const fold=3.9*(1-q)+sin(t*1.65)*1.35-6.5*depart;
    plume.setAttribute('transform','rotate('+fold+' -79 62)');
    const bob=idle*3.5-7*bell(fly,.21,.085)*(fly>=0?1:0);
    const outside=world.width/2+74;
    function move(node,side) {
      const start=side===1?0:.115;
      const p=clamp((t-start)/(2.4-start));
      const glide=(1-p)**2*(1+.4*p);
      const x=outside*glide+17*(1-q)+depart*(outside*.54+80);
      const y=bob+side*(glide*(side===1?137:159)+sin(p*PI)*(side===1?27:40)+rise+depart*24);
      const tilt=side*(glide*2.6+depart*3);
      node.setAttribute('transform','translate('+(-x*side)+' '+y+') scale('+side+' 1) rotate('+tilt+' -140 89)');
      node.setAttribute('visibility','visible');
      return {x:-x*side,y,side};
    }
    return [move(left,1),move(right,-1)];
  };
}

export function heartWelcome(root,reduced,enter,sfx) {
  const svg=root.querySelector('.courtship'),trigger=root.querySelector('#heart-open');
  const sound=root.querySelector('#swan-sound'),replay=root.querySelector('#swan-replay');
  const water=document.createElement('canvas');
  const ctx=water.getContext('2d',{alpha:true});
  if(!svg||!ctx||!trigger){root.hidden=true;enter();return;}
  const swim=swans(svg),lagoon=makeLagoon(ctx);
  water.setAttribute('aria-hidden','true');
  root.prepend(water);
  let world,raf=0,last=-1,time=0,leaving=-1,formed=false,done=false,entered=false;
  let px=0,py=0,over=false,hover=0;
  const pointer={x:0,y:0,a:0};
  const frame=root.querySelector('.gilding');
  let audible=false;
  function soundState(playing){
    audible=playing;
    sound.setAttribute('aria-pressed',String(playing));
    const name=playing?'静音':'听水声';
    sound.setAttribute('aria-label',name);
    sound.querySelector('span').textContent=name;
  }
  function rewind(e){
    e.stopPropagation();
    if(done||leaving>=0||reduced.matches)return;
    time=0;last=-1;formed=false;replay.hidden=true;
    root.classList.remove('formed');
    lagoon.rewind();
    soundState(sfx.startSwim());
    request();
  }
  function listen(e){
    e.stopPropagation();
    if(done||leaving>=0)return;
    sfx.setMuted(audible);
    if(audible){soundState(false);return;}
    if(!reduced.matches&&!formed&&time>.85)rewind(e);
    else soundState(sfx.startSwim(reduced.matches?0:formed?2.22:time));
  }
  function resize(){
    const w=max(1,root.clientWidth),h=max(1,root.clientHeight);
    const density=min(window.devicePixelRatio||1,3,Math.sqrt(3100000/(w*h)));
    const safe=frame?.getBoundingClientRect?.();
    const top=safe?.top||0,bottom=safe?.bottom||h;
    const room=bottom-top,ratio=clamp((room/w-1.05)*1.2);
    const stretch=1+.17*ratio;
    const scale=min((safe?.width||w)/966,room*.68/625/stretch);
    const center=top+room*(.414+.006*ratio);
    const base=min(bottom-(h<=480?60:87),center+scale*316*stretch+min(.084*room,scale*85+42));
    root.style.setProperty('--heart-base',base+'px');
    water.width=Math.round(w*density);water.height=Math.round(h*density);
    world={width:w/scale,height:h/scale,origin:center/scale,stretch,unit:scale*density};
    svg.setAttribute('viewBox',[-world.width/2,-world.origin,world.width,world.height].join(' '));
    svg.setAttribute('preserveAspectRatio','none');
    lagoon.resize(world);
    request();
  }
  function show(){if(!entered){entered=true;enter();}}
  function finish(){
    if(done)return;
    done=true;
    root.hidden=true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize',queueSize);
    window.visualViewport?.removeEventListener('resize',queueSize);
    water.removeEventListener('contextrestored',refresh);
    document.removeEventListener('visibilitychange',resume);
    document.removeEventListener('keydown',key);
    root.removeEventListener('click',launch);
    root.removeEventListener('pointermove',aim);
    root.removeEventListener('pointerleave',leave);
    sound.removeEventListener('click',listen);
    replay.removeEventListener('click',rewind);
    reduced.removeEventListener('change',request);
    lagoon.dispose();
    water.width=water.height=1;
    water.remove();
    show();
  }
  function request(){if(!done&&!raf&&!document.hidden)raf=requestAnimationFrame(render);}
  let needsSize=false;
  function queueSize(){needsSize=true;request();}
  function refresh(){lagoon.resize(world);request();}
  function resume(){
    last=-1;
    if(document.hidden){cancelAnimationFrame(raf);raf=0;sfx.stopSwim();}
    else {
      if(leaving<0&&time<2.75&&!reduced.matches)soundState(sfx.startSwim(time));
      request();
    }
  }
  function aim(e) {
    if(e.pointerType!=='mouse'||reduced.matches||leaving>=0)return;
    px=(e.clientX/root.clientWidth-.5)*world.width;
    py=e.clientY/root.clientHeight*world.height-world.origin;
    over=(px/499)**2+(py/(365*world.stretch))**2<1;
    request();
  }
  function leave(){over=false;}
  function key(e){
    if(e.target===sound||e.target===replay)return;
    if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)launch();
    }
  }
  function launch(){
    if(leaving>=0||done)return;
    trigger.disabled=true;
    sound.disabled=replay.disabled=true;
    sfx.stopSwim();
    if(!sfx.isMuted())sfx.playWaterDrop();
    root.classList.add('released');
    leaving=time;
    if(reduced.matches){finish();return;}
    request();
  }
  function render(now){
    raf=0;
    const still=reduced.matches;
    if(needsSize){needsSize=false;resize();}
    if(still&&leaving>=0){finish();return;}
    const elapsed=last<0?0:(now-last)*.001;
    if(!still&&last>=0&&elapsed<.014){request();return;}
    last=now;
    time=still?5.2:time+elapsed;
    const fly=leaving<0?-1:time-leaving;
    if(fly>=1.55){finish();return;}
    if(fly>=.32)show();
    if(!formed&&time>=3.68&&leaving<0){
      root.classList.add('formed');formed=true;replay.hidden=still;
    }
    const mix=1-exp(-elapsed*11);
    hover+=((over?1:0)-hover)*mix;
    pointer.x+=(px-pointer.x)*mix;
    pointer.y+=(py-pointer.y)*mix;
    pointer.a=hover;
    const positions=swim(time,fly,world);
    if(fly>=0){
      svg.style.opacity=String(1-ease((fly-.18)/.65));
      if(fly>=.22) water.style.zIndex='1';
    }
    lagoon.paint(time,fly,positions,pointer);
    if(!still)request();
  }
  sound.addEventListener('click',listen);
  replay.addEventListener('click',rewind);
  root.addEventListener('click',launch);
  root.addEventListener('pointermove',aim,{passive:true});
  root.addEventListener('pointerleave',leave);
  document.addEventListener('keydown',key);
  window.addEventListener('resize',queueSize);
  window.visualViewport?.addEventListener('resize',queueSize);
  water.addEventListener('contextrestored',refresh);
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',request);
  resize();
  if(!document.hidden&&!reduced.matches)soundState(sfx.startSwim());
}
