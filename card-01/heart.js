import { makeLagoon } from './lagoon.js?v=52';

const {min,max,sin,cos,PI,exp}=Math;
const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
function ease(x){x=clamp(x);return x*x*(3-2*x);}
const bell=(x,center,duration)=>exp(-(((x-center)/duration)**2));

// Clone independent neck/wing rigs per swan in real browsers so the pair can
// tilt heads, pause curiously, and flutter wings asynchronously during their
// playful water-chase, while converging smoothly to the mirrored heart pose.
function swans(svg) {
  const get=id=>svg.querySelector('#'+id);
  const left=get('swan-left'),right=get('swan-right');
  const baseArt=get('swan-art'),baseHalf=get('floating-pair-half');
  const defs=svg.querySelector('defs');

  function makeRig(host,suffix){
    if(baseArt?.cloneNode && baseHalf?.cloneNode && defs?.append && host?.replaceChildren){
      const art=baseArt.cloneNode(true);
      art.setAttribute('id','swan-art-'+suffix);
      const pick=id=>{
        const el=art.querySelector('#'+id);
        el?.removeAttribute('id');
        return el;
      };
      const rig={
        neck:pick('swan-neck'),shade:pick('neck-shade'),shine:pick('neck-light'),
        edge:pick('neck-filigree'),head:pick('swan-head'),plume:pick('plume'),
        posed:NaN,folded:NaN
      };
      defs.append(art);
      const half=baseHalf.cloneNode(true);
      half.removeAttribute('id');
      for(const u of half.querySelectorAll('use')){
        if(u.getAttribute('href')==='#swan-art')u.setAttribute('href','#swan-art-'+suffix);
      }
      host.replaceChildren(half);
      return rig;
    }
    return {
      neck:get('swan-neck'),shade:get('neck-shade'),shine:get('neck-light'),
      edge:get('neck-filigree'),head:get('swan-head'),plume:get('plume'),
      posed:NaN,folded:NaN
    };
  }

  const rigL=makeRig(left,'l');
  const rigR=rigL.neck===get('swan-neck')?rigL:makeRig(right,'r');

  function bend(rig,q) {
    if(Math.abs(q-rig.posed)<1e-4)return;
    rig.posed=q;
    const up=1-q,angle=-51*up,cs=cos(angle*PI/180),sn=sin(angle*PI/180);
    const hx=-36-55*up,hy=-113-50*up;
    const pt=(x,y)=>[hx+cs*(x+36)-sn*(y+113),hy+sn*(x+36)+cs*(y+113)].join(' ');
    const joint=(x,y,dx,dy)=>[x+dx*up,y+dy*up].join(' ');
    rig.head.setAttribute('transform','translate('+hx+' '+hy+') rotate('+angle+') translate(36 113)');
    // The control points on both sides of each joint are collinear even
    // halfway through the bow. No hinge appears at the base of the skull.
    const nape=joint(-90,-129,-58,-27);
    const outside='C'+joint(-140,-46,50,-2)+' '+joint(-129,-103.5,-37,-1.5)+' '+nape;
    rig.neck.setAttribute('d',
      'M-303 -5Q-274 13 -232 14C-198 0 -154 4 -120 16Q'+joint(-86.7,24.2,-15,0)+' -99 8'+
      outside+'C'+joint(-64,-146,-72,-44)+' '+pt(-25,-146)+' '+pt(-9,-119)+
      'Q'+pt(-1,-112)+' '+pt(-.5,-103)+'L'+pt(-16,-92)+
      'C'+pt(-25,-89)+' '+pt(-31,-96)+' '+pt(-44,-99)+
      'C'+pt(-90,-116)+' '+joint(-103,-72,34,-16)+' '+joint(-79,-32,12,-16)+
      'C'+joint(-55,8,-10,-16)+' -1.4 19 -.65 65'+
      'C0 107 -39 121 -106 119C-198 117 -252 93 -282 40Q-288 29 -303 -5Z');
    rig.shade.setAttribute('d','M-99 8'+outside+
      'C'+joint(-123,-82,-18,-26)+' '+joint(-79,-2,4,-38)+' -69 13Q-40 47 -90 63Q-61 36 -99 8Z');
    rig.shine.setAttribute('d','M'+pt(-47,-104)+'C'+pt(-91,-119)+' '+joint(-109,-70,35,-16)+' '+joint(-83,-30,11,-16)+
      'C'+joint(-57,10,-13,-16)+' -5 23 -6 60');
    rig.edge.setAttribute('d','M-88 13C'+joint(-129,-41,52,-7)+' '+joint(-138,-88,-19,-17)+' '+joint(-98,-119,-44,-23));
  }

  function wing(rig,fold){
    if(Math.abs(fold-rig.folded)<1e-3)return;
    rig.folded=fold;
    rig.plume.setAttribute('transform','rotate('+fold+' -79 62)');
  }

  return function draw(t,fly,world) {
    // Settle smoothly reaches 1.0 by t = 2.65s so both swans lock into the crisp heart.
    const settle=ease((t-1.94)/.70);
    const play=1-settle;
    const depart=ease((fly-.14)/.85),idle=sin(t*1.86);

    // Independent neck curiosity, playful nods, and staggered mutual bow!
    const bowL=ease((t-1.84)/.72);
    const bowR=ease((t-1.96)/.69);
    const qL=clamp(bowL+play*(-.15*bell(t,.78,.24)+.18*bell(t,1.42,.21)),-.16,1);
    const qR=clamp(bowR+play*(.22*bell(t,1.18,.23)-.14*bell(t,.66,.20)),-.16,1);
    if(rigL===rigR){
      bend(rigL,ease((t-1.90)/.70));
    } else {
      bend(rigL,qL);
      bend(rigR,qR);
    }

    // Playful asymmetric wing flutters during approach + joyful mutual wing-fan on meeting.
    const greetFan=9.2*bell(t,1.92,.25)*(.45+.55*sin(t*24));
    const flutterL=7.2*bell(t,.80,.21)*sin(t*22);
    const flutterR=7.6*bell(t,1.20,.22)*sin(t*23+1.1);
    const baseFoldL=3.9*(1-qL)+sin(t*1.65)*1.35+play*(flutterL+greetFan)-6.5*depart;
    const baseFoldR=3.9*(1-qR)+sin(t*1.65+.4*play)*1.35+play*(flutterR+greetFan)-6.5*depart;
    if(rigL===rigR) wing(rigL,baseFoldL);
    else { wing(rigL,baseFoldL); wing(rigR,baseFoldR); }

    const bob=idle*3.5-7*bell(fly,.21,.085)*(fly>=0?1:0);
    const outside=world.width/2+76;

    function move(node,side,q) {
      const isLeft=side===1;
      const start=isLeft?0:.15;
      const span=isLeft?1.96:1.90;
      const p0=clamp((t-start)/span);
      // Irregular burst-pause-surge tempo: groom pauses curiously mid-lake; bride coyly hesitates then darts in.
      const tempo=isLeft
        ? clamp(p0+.092*sin(p0*PI*2)+.044*sin(p0*PI*3))
        : clamp(p0-.072*sin(p0*PI*2)+.058*sin(p0*PI*3));
      const glide=(1-tempo)**2*(1+.44*tempo);

      // Playful lateral teasing (slight pull-back / hesitation before meeting), decaying to 0 as settle -> 1.
      const teaseX=play*(isLeft
        ? 24*sin(tempo*PI*2.35)-16*bell(t,1.58,.21)
        : -20*sin(tempo*PI*1.95)+18*bell(t,1.20,.22));
      const x=outside*glide+17*(1-q)+teaseX+depart*(outside*.54+80);

      // Independent S-curve weaving across the water rather than stiff linear mirror tracks.
      const weaveY=isLeft
        ? glide*124+play*(48*sin(tempo*PI*2.15)+7*sin(t*4.5))
        : -glide*138+play*(56*sin(tempo*PI*1.85+.48)-8*cos(t*4.1));
      const meetHop=-9*play*bell(t,1.92,.19);
      const y=bob+weaveY+meetHop+side*depart*24;

      const bank=play*(isLeft
        ? 5.0*cos(tempo*PI*2.15)-3.4*bell(t,.80,.22)
        : -5.4*cos(tempo*PI*1.85+.48)+3.6*bell(t,1.20,.22));
      const tilt=side*(glide*2.4+depart*3)+bank;

      node.setAttribute('transform','translate('+(-x*side)+' '+y+') scale('+side+' 1) rotate('+tilt+' -140 89)');
      node.setAttribute('visibility','visible');
      return {x:-x*side,y,side,q};
    }
    return [move(left,1,qL),move(right,-1,qR)];
  };
}

export function heartWelcome(root,reduced,enter,sfx) {
  const svg=root.querySelector('.courtship'),trigger=root.querySelector('#heart-open');
  const sound=root.querySelector('#swan-sound'),replay=root.querySelector('#swan-replay');
  const skip=root.querySelector('#swan-skip');
  const water=document.createElement('canvas');
  const ctx=water.getContext('2d',{alpha:true});
  if(!svg||!ctx||!trigger){root.hidden=true;enter();return;}
  const swim=swans(svg),lagoon=makeLagoon(ctx);
  water.setAttribute('aria-hidden','true');
  root.prepend(water);
  let world,raf=0,last=-1,time=0,leaving=-1,formed=false,done=false,entered=false;
  let px=0,py=0,over=false,hover=0,tapStep=0;
  const pointer={x:0,y:0,a:0};
  const frame=root.querySelector('.gilding');
  let audible=false,streamStarted=false;
  function lockWeChatFont(){
    const bridge=window.WeixinJSBridge;
    if(!bridge)return;
    bridge.invoke?.('setFontSizeCallback',{fontSize:0});
    bridge.on?.('menu:setfont',()=>bridge.invoke?.('setFontSizeCallback',{fontSize:0}));
  }
  if(window.WeixinJSBridge)lockWeChatFont();
  else document.addEventListener?.('WeixinJSBridgeReady',lockWeChatFont,{once:true});

  function soundState(enabled){
    audible=enabled;
    sound.setAttribute('aria-pressed',String(enabled));
    const name=enabled?'静音':'开启喜乐';
    sound.setAttribute('aria-label',name);
    sound.querySelector('span').textContent=name;
  }
  function beginMusic(seek=0){
    if(done||leaving>=0||sfx.isMuted())return false;
    if(reduced.matches)return false;
    const ok=seek<2.45?sfx.startSwim(max(0,seek),false,true):sfx.startSwim(2.25,false,true);
    if(ok){streamStarted=true;soundState(true);}
    return ok;
  }
  function autoUnlock(e){
    if(done||leaving>=0||streamStarted||sfx.isMuted())return;
    if(e?.target && (e.target===sound||e.target.closest?.('#swan-sound')))return;
    if(time<2.62){
      beginMusic(time);
    } else {
      // Unlock audio after heart formed so taps/open chime immediately work on iOS/Android
      if(sfx.startSwim(2.25,false,true)){streamStarted=true;soundState(true);}
    }
  }
  function rewind(e){
    e.stopPropagation();
    if(done||leaving>=0||reduced.matches)return;
    time=0;last=-1;formed=false;tapStep=0;replay.hidden=true;
    if(skip)skip.hidden=false;
    root.classList.remove('formed');
    lagoon.rewind();
    streamStarted=sfx.startSwim();
    soundState(!sfx.isMuted());
    request();
  }
  function skipEarly(e){
    e.stopPropagation();
    launch();
  }
  function listen(e){
    e.stopPropagation();
    if(done||leaving>=0)return;
    // If OS autoplay blocked initial playback so sound hasn't actually started yet, start it now instead of muting silence!
    if(audible && !streamStarted && !sfx.isMuted()){
      soundState(true);
      streamStarted=sfx.startSwim(reduced.matches?0:formed?2.22:min(2.2,time),false,true);
      return;
    }
    const nextMuted=audible;
    sfx.setMuted(nextMuted);
    if(nextMuted){streamStarted=false;soundState(false);return;}
    soundState(true);
    if(!reduced.matches&&!formed&&time>.85)rewind(e);
    else {
      streamStarted=sfx.startSwim(reduced.matches?0:formed?2.22:min(2.2,time),false,true);
    }
  }
  function resize(){
    const w=max(1,root.clientWidth),h=max(1,root.clientHeight);
    const density=min(window.devicePixelRatio||1,3,Math.sqrt(3100000/(w*h)));
    const safe=frame?.getBoundingClientRect?.();
    const top=safe?.top||0,bottom=safe?.bottom||h;
    const room=bottom-top,ratio=clamp((room/w-1.05)*1.2);
    const short=room<500,wide=ratio<.15;
    const stretch=1+.17*ratio;
    const scale=min((safe?.width||w)/966,room*(short?.54:wide?.60:.68)/625/stretch);
    const center=top+room*(short?.48:wide?.452:.414+.006*ratio);
    const base=min(bottom-(h<=480?56:87),center+scale*316*stretch+min(.084*room,scale*85+(short?24:42)));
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
    document.removeEventListener('pointerdown',autoUnlock,true);
    document.removeEventListener('touchstart',autoUnlock,true);
    document.removeEventListener('touchend',autoUnlock,true);
    document.removeEventListener('click',autoUnlock,true);
    document.removeEventListener('keydown',autoUnlock,true);
    root.removeEventListener('click',tap);
    root.removeEventListener('pointerdown',aim);
    root.removeEventListener('pointermove',aim);
    root.removeEventListener('pointerup',releaseTouch);
    root.removeEventListener('pointercancel',releaseTouch);
    root.removeEventListener('pointerleave',leave);
    sound.removeEventListener('click',listen);
    replay.removeEventListener('click',rewind);
    skip?.removeEventListener('click',skipEarly);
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
    if(document.hidden){cancelAnimationFrame(raf);raf=0;sfx.stopSwim();streamStarted=false;}
    else {
      if(leaving<0&&!reduced.matches&&!sfx.isMuted()){
        soundState(true);
        if(time<2.55)streamStarted=sfx.startSwim(min(2.4,time));
      }
      request();
    }
  }
  function aim(e) {
    if(reduced.matches||leaving>=0||!world||e.clientX==null)return;
    px=(e.clientX/root.clientWidth-.5)*world.width;
    py=e.clientY/root.clientHeight*world.height-world.origin;
    over=e.pointerType==='mouse'
      ? (px/499)**2+(py/(365*world.stretch))**2<1
      : true;
    request();
  }
  function releaseTouch(e){if(e.pointerType!=='mouse')over=false;}
  function leave(){over=false;}
  function tap(e){
    if(leaving>=0||done)return;
    if(!formed&&!reduced.matches){
      const rx=world&&e?.clientX!=null?(e.clientX/root.clientWidth-.5)*world.width:0;
      const ry=world&&e?.clientY!=null?e.clientY/root.clientHeight*world.height-world.origin:40;
      lagoon.ripple(rx,ry,time);
      if(!sfx.isMuted()){
        sfx.playWaterDrop();
        sfx.playSplashTap?.(tapStep++);
      }
      request();
      return;
    }
    launch();
  }
  function key(e){
    if(e.target===sound||e.target===replay||e.target===skip)return;
    if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)launch();
    }
  }
  function launch(){
    if(leaving>=0||done)return;
    trigger.disabled=true;
    sound.disabled=replay.disabled=true;
    if(skip)skip.disabled=true;
    sfx.stopSwim();
    if(!sfx.isMuted()){
      sfx.playWaterDrop();
      sfx.playWeddingOpen?.();
    }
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
    time=still?5.6:time+elapsed;
    const fly=leaving<0?-1:time-leaving;
    if(fly>=1.55){finish();return;}
    if(fly>=.32)show();
    if(!formed&&time>=2.68&&leaving<0){
      root.classList.add('formed');formed=true;replay.hidden=still;
      if(skip)skip.hidden=true;
      if(!still&&!sfx.isMuted())sfx.playHeartBloom?.();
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
  skip?.addEventListener('click',skipEarly);
  root.addEventListener('click',tap);
  root.addEventListener('pointerdown',aim,{passive:true});
  root.addEventListener('pointermove',aim,{passive:true});
  root.addEventListener('pointerup',releaseTouch,{passive:true});
  root.addEventListener('pointercancel',releaseTouch,{passive:true});
  root.addEventListener('pointerleave',leave);
  document.addEventListener('keydown',key);
  document.addEventListener('pointerdown',autoUnlock,{capture:true,passive:true});
  document.addEventListener('touchstart',autoUnlock,{capture:true,passive:true});
  document.addEventListener('touchend',autoUnlock,{capture:true,passive:true});
  document.addEventListener('click',autoUnlock,{capture:true,passive:true});
  document.addEventListener('keydown',autoUnlock,{capture:true,passive:true});
  window.addEventListener('resize',queueSize);
  window.visualViewport?.addEventListener('resize',queueSize);
  water.addEventListener('contextrestored',refresh);
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',request);
  resize();
  // Always default to enabled ("静音" toggle ready) when not explicitly muted!
  soundState(!sfx.isMuted());
  if(!document.hidden&&!reduced.matches&&!sfx.isMuted()){
    streamStarted=sfx.startAutoplaySwim
      ? sfx.startAutoplaySwim(0,()=>{if(!done&&leaving<0){streamStarted=true;soundState(true);}})
      : sfx.startSwim();
  }
}
