import { heartWelcome } from './heart.js?v=40';
import { foldedPaper } from './paper3d.js?v=40';
import { createSfx } from './sfx.js?v=40';
import { assetShelf, folderFor } from './assets.js?v=40';
import { bindDock } from './dock.js?v=40';
import { paperAir } from './petals.js?v=40';

const $ = selector=>document.querySelector(selector);
const main=$('main'), stage=$('#stage'), proof=$('.proof'), splash=$('#splash');
const paper=$('canvas'), retry=$('#retry-3d');
const toggle=$('#toggle'), read=$('#read'), recenter=$('#recenter');
const surprise=$('#surprise'), toast=$('#fortune-toast'), statusLine=$('#status');
const reader=$('#reader'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const links=Array.from(document.querySelectorAll('.mini'));
const ids=links.map(a=>a.dataset.card);
const cache=assetShelf();
const sfx=createSfx('wedding',$('#music-toggle'));
const air=paperAir($('.petals'),reduced);
const engine=import('./album.js?v=40');
const dock=bindDock(links,choose,reduced);
const resetGestures=bindStage();
let album,scene,open=false,fortunes=[],index=0,timer,noticeTimer;
let currentPrint=null;
let current=-1, generation=0, warmTimer, flat=false, entered=false, restored=false;
const direct=/\/card-\d\d\/(?:index\.html)?$/.test(location.pathname);


function syncControls() {
  main.dataset.open=String(open);
  $('#letter').hidden=!open;
  toggle.setAttribute('aria-label',open?'合上贺卡':'翻开贺卡');
  toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('span').textContent=open?'合上':'翻开';
  read.hidden=!open;
  surprise.hidden=!open||!scene||!fortunes.length;
  $('#card-name').hidden=!surprise.hidden;
  recenter.disabled=!scene || !scene.isTurned();
  retry.hidden=!flat||open||!!scene;
}
function hideFortune() {
  clearTimeout(timer);
  toast.classList.remove('show');
  $('.caption').classList.remove('has-fortune');
}
function flip() {
  if(toggle.disabled) return;
  if(open && (document.activeElement===read||document.activeElement===surprise)) toggle.focus();
  open=!open;
  hideFortune();
  resetGestures();
  scene?.setPointer(0,0,false);
  scene?.setOpen(open);
  syncControls();
  $('.writing').scrollTop=0;
  if(open) {sfx.playOpen();air.celebrate();}
  else {
    sfx.playClose();
    if(restored)recover3D();
  }
}
function showFortune() {
  if(!fortunes.length) return;
  sfx.playSurprise();
  air.celebrate(.54);
  toast.textContent=fortunes[index++%fortunes.length];
  toast.classList.add('show');
  $('.caption').classList.add('has-fortune');
  clearTimeout(timer);
  timer=setTimeout(hideFortune,3600);
}
function showReader() {
  if(!open||reader.open) return;
  hideFortune();
  reader.showModal();
  $('.reader-copy').scrollTop=0;
  album?.pause(true);air.pause(true);
}
function notice(text) {
  clearTimeout(noticeTimer);
  statusLine.textContent=text;
  statusLine.hidden=!text;
  if(text) noticeTimer=setTimeout(()=>{statusLine.hidden=true;},3300);
}
function recover3D() {
  if(!flat||open||reader.open||current<0||dock.index!==current||document.hidden)return;
  restored=false;
  choose(current,0,true);
}
function wireControls() {
  const diagnostic=$('#performance');
  const measure=new URLSearchParams(location.search).get('perf')==='1';
  paper.addEventListener('webglcontextcreationerror',e=>{
    if(measure){diagnostic.hidden=false;diagnostic.textContent=e.statusMessage;}
  });
  // Keep the current letter readable if the OS evicts this WebGL context.
  // Rebuild the lighting targets on restoration, using the same canvas.
  paper.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    if(measure)diagnostic.textContent+=' · reset '+Math.round(performance.now())+' ms '+(event.statusMessage||'');
    if(flat||!album)return;
    generation++;
    clearTimeout(warmTimer);
    album.dispose();album=null;scene=null;flat=true;
    resetGestures();hideFortune();
    if(current<0){choose(dock.index);return;}
    dock.mark(current);
    proof.src=new URL('art/preview.webp?v='+main.dataset.version,folderFor(ids[current])).href;
    scene=foldedPaper(stage,currentPrint,reduced,0,open);
    main.dataset.renderer=scene?'css3d':'flat';
    syncControls();
    if(!scene)notice('正在恢复立体效果，可继续翻阅');
  });
  paper.addEventListener('webglcontextrestored',()=>{restored=true;recover3D();});
  document.addEventListener('visibilitychange',()=>{if(entered&&!document.hidden&&(!scene||restored))recover3D();});
  retry.addEventListener('click',recover3D);
  toggle.addEventListener('click',flip);
  read.addEventListener('click',showReader);
  $('#dismiss').addEventListener('click',()=>reader.close());
  reader.addEventListener('close',()=>{album?.pause(false);air.pause(false);});
  reader.addEventListener('click',event=>{
    if(event.target!==reader) return;
    const rect=reader.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) reader.close();
  });
  recenter.addEventListener('click',()=>{
    scene?.recenter(); recenter.disabled=true;
  });
  surprise.addEventListener('click',()=>{
    if(open && scene?.surprise()) showFortune();
  });
  document.addEventListener('keydown',event=>{
    if(!entered||!splash.hidden||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||reader.open||event.repeat) return;
    if(event.key==='Escape') {
      if(toast.classList.contains('show')) hideFortune();
      else if(scene?.isTurned()) recenter.click();
      else if(open) flip();
    } else if(event.key==='ArrowLeft'||event.key==='ArrowRight') {
      event.preventDefault();
      dock.step(event.key==='ArrowLeft'?-1:1);
    } else if(event.key==='Home'||event.key==='End') {
      event.preventDefault();
      dock.move(event.key==='Home'?0:links.length-1);
      if($('#film').contains(document.activeElement)) links[dock.index].focus({preventScroll:true});
    } else if((event.code==='Space'||event.key==='Enter')&&event.target===document.body) {
      event.preventDefault();flip();
    }
  });
  window.addEventListener('hashchange',()=>{
    const target=ids.indexOf(location.hash.slice(1));
    if(target!==-1) dock.move(target);
  });
  window.addEventListener('pagehide',event=>{
    if(event.persisted) {album?.pause(true);air.pause(true);return;}
    generation++;
    clearTimeout(warmTimer);
    cache.clear();
    album?.dispose();
    if(scene?.css3d)scene.dispose();
    currentPrint=null;
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted && entered && !reader.open) {album?.pause(false);air.pause(false);}
  });
}

// Taps, turning and reading are distinct gestures. Track one captured pointer,
// ignore incidental movement and never fling from a stale velocity sample.
function bindStage() {
  let drag = null;
  let lastX = 0, lastY = 0, lastT = 0, vx = 0, vy = 0;
  const resetPointer = () => {clearPointer();scene?.setPointer(0,0,false);};
  let moving=null, pointerFrame=0;
  const sendPointer = () => {
    pointerFrame=0;
    if(moving===scene && scene && !open) scene.setPointer(lastX,lastY,true,vx,vy);
    moving=null;
  };
  const clearPointer=()=>{
    cancelAnimationFrame(pointerFrame);
    pointerFrame=0;
    moving=null;
  };
  const reading = event => Boolean(event.target.closest('#letter'));
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || reading(event) || toggle.disabled) return;
    const base = scene?.getOrbit() || {x: 0, y: 0};
    lastX = event.clientX;
    lastY = event.clientY;
    lastT = performance.now();
    drag = {id: event.pointerId, x: lastX, y: lastY, time: lastT, base, moved: false};
    vx = vy = 0;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!event.isPrimary || (drag && drag.id !== event.pointerId) || !scene) return;
    const now = performance.now();
    const dt = Math.max(.004, (now-lastT)/1000);
    vx = dt > .12 ? 0 : .4*vx + .6*(event.clientX-lastX)/dt;
    vy = dt > .12 ? 0 : .4*vy + .6*(event.clientY-lastY)/dt;
    lastX = event.clientX;
    lastY = event.clientY;
    lastT = now;
    if (drag) {
      const dx = lastX-drag.x, dy = lastY-drag.y;
      if (Math.hypot(dx,dy) >= 7) drag.moved = true;
      if (drag.moved) {
        scene.setOrbit(drag.base.x + dy*.005, drag.base.y + dx*.0065);
        recenter.disabled = !scene.isTurned();
      }
    }
    if (!reduced.matches && !open && (drag || event.pointerType === 'mouse')) {
      moving=scene;
      if(!pointerFrame) pointerFrame=requestAnimationFrame(sendPointer);
    }
  });
  stage.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const prev = drag;
    drag = null;
    const now = performance.now();
    const x = event.clientX, y = event.clientY;
    if (event.pointerType !== 'mouse' || open) resetPointer();
    if (prev.moved || Math.hypot(x-prev.x,y-prev.y) >= 7) {
      if (reduced.matches || now-lastT > 85) vx = vy = 0;
      const speed = Math.hypot(vx, vy);
      if (speed > 420) sfx.playWhoosh(speed/1400);
      scene?.releaseOrbit(vx,vy);
      recenter.disabled = !scene || !scene.isTurned();
      return;
    }
    if (now-prev.time > 650) return;
    if (open && scene?.tapInside(x,y)) {
      showFortune();
    } else if (open && scene?.hitLetter(x,y)) {
      showReader();
    } else if (!open && scene?.tapCutout(x,y)) {
      sfx.playWhoosh(.34);
    } else if (!scene || (!open && scene.hitCard(x,y))) {
      flip();
    }
  });
  const cancel = event => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    scene?.releaseOrbit();
    resetPointer();
  };
  stage.addEventListener('pointercancel',cancel);
  stage.addEventListener('lostpointercapture',cancel);
  stage.addEventListener('pointerleave', () => { if (!drag) resetPointer(); });
  return ()=>{drag=null;clearPointer();};
}

function address(i) {
  const url=new URL(location.href);
  if(direct) url.pathname=new URL(links[i].href).pathname;
  url.hash=direct||!i?'':ids[i];
  url.searchParams.delete('season');
  if(url.href!==location.href) history.replaceState(null,'',url);
}
function applyCard(i,card,direction) {
  // Only a new card changes the reading state. Restoring a lost graphics
  // context and cancelling a slow selection keep the current page intact.
  if(i!==current)open=false;
  if(reader.open) reader.close();
  const theme=card.insideTheme;
  const caption=$('#card-name');
  document.title=card.title+' · 四时喜笺';
  caption.querySelector('h2').textContent=card.title;
  caption.setAttribute('aria-label',card.title);
  if(direction && !reduced.matches) {
    caption.getAnimations().forEach(a=>a.cancel());
    caption.animate([{opacity:0,transform:'translateX('+direction*12+'px)'},{opacity:1,transform:'none'}],
      {duration:330,easing:'cubic-bezier(.2,.7,.24,1)'});
  }
  $('.reader-copy').replaceChildren();
  for(const key of ['greeting','message','signature']) {
    $('#'+key).textContent=card[key];
    const p=document.createElement('p');
    p.textContent=card[key];
    $('.reader-copy').append(p);
  }
  $('#reader-title').textContent=card.title;
  $('.endmark').textContent=theme.sealChar;
  surprise.textContent=theme.insideCue.split(' · ').pop();
  surprise.setAttribute('aria-label',theme.insideCue);
  fortunes=theme.fortunes;
  index=0;
  sfx.setTheme(card.sfxTheme);
  main.style.setProperty('--accent',theme.insideInk);
  main.style.setProperty('--border',theme.insideBorder);
  main.style.setProperty('--sheet',theme.sheetPaper);
  main.style.setProperty('--tint',theme.glowColor);
  main.dataset.card=ids[i];
  main.dataset.renderer=scene?.css3d?'css3d':scene?'webgl':'flat';
  proof.alt=card.title+' · 纸雕贺卡封面';
  if(!scene) proof.src=new URL('art/preview.webp?v='+main.dataset.version,folderFor(ids[i])).href;
  hideFortune();
  current=i;
  toggle.disabled=false;
  syncControls();
  address(i);
}
function reveal() {
  entered=true;
  main.inert=false;
  main.dataset.ready='true';
  // The first complete GPU frame is already on screen. On compact displays
  // let the compositor handle the landing before starting the idle loop.
  if(matchMedia('(max-width:740px)').matches&&!reduced.matches) {
    const resume=()=>{
      window.removeEventListener('pointerdown',resume);
      if(!reader.open)album?.pause(false);
    };
    window.addEventListener('pointerdown',resume,{once:true});
    setTimeout(resume,900);
  }else album?.pause(false);
  air.pause(false);
  air.celebrate(.65);
  if(flat&&!scene)recover3D();
  else if(current>=0) prepareNeighbours(current,1);
}
function prepareNeighbours(i,direction) {
  if(navigator.connection?.saveData || flat) return;
  const priority=direction||1;
  const neighbours=[ids[(i+priority+ids.length)%ids.length]];
  album?.keep(neighbours);
  cache.keep([ids[i],...neighbours]);
  const warm=async n=>{
    if(current!==i || document.hidden || dock.index!==i) return;
    try {
      const assets=await cache.get(neighbours[n],true);
      if(current===i && dock.index===i && !document.hidden && !matchMedia('(max-width:680px)').matches) {
        album?.prime(assets,n);
      }
    } catch { /* A real selection can retry a failed prediction. */ }
  };
  warmTimer=setTimeout(()=>warm(0),splash.hidden?470:2240);
}

// Late decodes can fill the three-item shelf, never the on-screen title or
// message. Only commit the selected card after its first real GPU frame.
async function choose(i,direction=0,restore=false) {
  const stamp=performance.now(),token=++generation;
  clearTimeout(warmTimer);
  album?.cancel();
  dock.mark(i,current<0);
  if(current===i&&!restore) {
    if(scene?.isTurned()) recenter.click();
    notice('');
    prepareNeighbours(i,direction);
    return;
  }
  dock.busy();
  notice('');
  album?.anticipate(direction);
  if(reader.open) reader.close();
  if(current>=0&&!restore) sfx.turnPage();
  if(open) hideFortune();
  if(current<0 && ids[i]!==main.dataset.initial) {
    proof.src=new URL('art/preview.webp?v='+main.dataset.version,folderFor(ids[i])).href;
  }
  let card,print;
  try {
    // Coalesce very quick adjacent selections before starting expensive work.
    if(current>=0 && !album?.ready(ids[i])) await new Promise(resolve=>requestAnimationFrame(resolve));
    if(token!==generation) return;
    const images=cache.get(ids[i],false,value=>card=value);
    const [assets,api]=await Promise.all([images,engine]);
    if(token!==generation) return;
    card=assets.card;
    print=assets;
    let useWebGL=!flat||restore;
    if(useWebGL) {
      // Probe once. If the browser has no available graphics device, don't
      // make Three request multiple contexts on the same unavailable canvas.
      if(!album && paper.getContext){
        // Keep the same GPU for the whole album, including the first frame.
        // High-density mobile canvases already supersample the paper edge.
        const gl=paper.getContext('webgl2',{
          alpha:true,depth:true,antialias:!matchMedia('(max-width:680px)').matches,
          powerPreference:'high-performance'
        });
        if(!gl||gl.isContextLost()) {
          flat=true;useWebGL=false;
          if(restore&&scene?.css3d)return;
        }
      }
    }
    if(useWebGL) {
      if(!album) album=api.createAlbum(paper,reduced);
      album.keep([ids[i]]);
      const next=await album.present(assets,direction,stamp,()=>i===current && open);
      if(token!==generation || !next) return;
      resetGestures();
      if(scene?.css3d)scene.dispose();
      scene=next;flat=false;restored=false;
    } else {
      const next=foldedPaper(stage,print,reduced,direction,i===current && open);
      if(scene?.css3d)scene.dispose();
      scene=next;
    }
    currentPrint=print;
    notice('');
    applyCard(i,card,direction);
    if(entered)prepareNeighbours(i,direction);
    else album?.pause(true);
  } catch(error) {
    if(token!==generation) return;
    album?.cancel();
    if(restore) {
      album?.dispose();album=null;flat=true;
      if(!scene)notice('暂未恢复立体效果，可继续阅读');
    } else if(current>=0) {
      dock.mark(current);
      notice('这张暂未载入，轻点缩略图重试');
      console.warn('Card unavailable',error);
    } else if(card) {
      album?.dispose();album=null;flat=true;
      currentPrint=print;
      scene=foldedPaper(stage,print,reduced,direction,i===current && open);
      applyCard(i,card,direction);
      if(!scene)notice('3D 暂不可用，可翻开阅读平面贺卡');
      console.warn('WebGL unavailable',error);
    } else {
      notice('载入失败，请点缩略图重试');
      console.error(error);
    }
  } finally {
    if(token===generation) {
      dock.idle();
    }
  }
}

wireControls();
if(location.protocol==='file:') {
  splash.hidden=true;reveal();notice('请从本地 HTTP 服务打开贺卡');
} else {
  const target=ids.indexOf(location.hash.slice(1));
  air.pause(true);
  heartWelcome(splash,reduced,reveal,sfx);
  const wings=$('.flight'), ripple=$('.ripple');
  const placid=()=>reduced.matches||!entered;
  document.addEventListener('pointermove',e=>{
    if(placid()||e.pointerType!=='mouse')return;
    const x=(e.clientX/innerWidth-.5)*38,y=(e.clientY/innerHeight-.5)*30;
    wings.style.transform='translate3d('+x+'px,'+y+'px,0)';
  },{passive:true});
  main.addEventListener('pointerdown',e=>{
    if(placid()||e.target.closest('button,nav,article,dialog'))return;
    ripple.style.left=e.clientX+'px';ripple.style.top=e.clientY+'px';
    ripple.getAnimations().forEach(a=>a.cancel());
    ripple.animate([{transform:'scale(.1)',opacity:.9},{transform:'scale(1)',opacity:0}],
      {duration:900,easing:'cubic-bezier(.12,.62,.23,1)'});
  });
  choose(target>=0?target:dock.index);
}
