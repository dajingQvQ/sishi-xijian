import { heartWelcome } from './heart.js?v=52';
import { foldedPaper } from './paper3d.js?v=52';
import { createSfx } from './sfx.js?v=52';
import { assetShelf, folderFor } from './assets.js?v=52';
import { bindDock } from './dock.js?v=52';
import { paperAir } from './petals.js?v=52';
import { coverGlide } from './glide.js?v=52';
import { createFinale } from './finale.js?v=52';
import { interactiveButterflies } from './butterflies.js?v=52';

const $ = selector=>document.querySelector(selector);
const main=$('main'), stage=$('#stage'), proof=$('.proof'), splash=$('#splash');
const paper=$('canvas'), retry=$('#retry-3d');
const toggle=$('#toggle'), read=$('#read'), recenter=$('#recenter'), focusBtn=$('#focus-page');
const surprise=$('#surprise'), toast=$('#fortune-toast'), statusLine=$('#status');
const chapterNote=$('#chapter-note'), finaleEntry=$('#finale-entry');
const reader=$('#reader'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const CHAPTERS=['壹','贰','叁','肆','伍','陆','柒','捌','玖','拾','拾壹','拾贰 · 独寄浩伦','拾叁 · 偏爱秋慧','拾肆 · 团圆'];
const WASHES={
  'card-01':['#f4b8a472','#fde5b294'],'card-02':['#fbd0d385','#ffe9cf8c'],'card-03':['#fad2c880','#fdebbe8e'],
  'card-04':['#c6e2db82','#e2f0e488'],'card-05':['#cae4d482','#e9f2d88a'],'card-06':['#c2dfd680','#f4e6be88'],
  'card-07':['#c5e5df84','#e6f4ec8c'],'card-08':['#d6d5f286','#fae3bd8a'],'card-09':['#dad6ef82','#fce2b494'],
  'card-10':['#fae0ae8e','#f7d5b282'],'card-11':['#f8cfb886','#fde4be8c'],'card-12':['#d8daf082','#fbd9b48c'],
  'card-13':['#f6baa87c','#fde2ac96'],'card-14':['#e2d2ee86','#fde1b494']
};
const links=Array.from(document.querySelectorAll('.mini'));
const ids=links.map(a=>a.dataset.card);
const artVersion=main.dataset.artVersion||main.dataset.version;
const glide=coverGlide(stage,paper,links,reduced,artVersion);
const published=location.hostname.endsWith('.github.io');
// A roomy desktop may omit the memory hint. Keep the phone budget
// conservative and respect explicit limits on data usage.
const roomyDesktop=matchMedia('(min-width:900px) and (pointer:fine)').matches &&
  (navigator.deviceMemory||4)>=4;
const ahead=(navigator.deviceMemory>=8 || roomyDesktop) && !navigator.connection?.saveData &&
  !/2g/.test(navigator.connection?.effectiveType||'');
const cache=assetShelf({ahead,bound:published,artRevision:published?'?v='+artVersion:undefined,
  reuse:id=>album?.art(id)});
const sfx=createSfx('wedding',$('#music-toggle'));
const air=paperAir($('.petals'),reduced);
const wings=interactiveButterflies($('.flight'),reduced,sfx);
const engine=import('./album.js?v=52');
let album,scene,open=false,fortunes=[],index=0,timer,noticeTimer;
let currentPrint=null;
let current=-1, generation=0, warmTimer, flat=false, entered=false, restored=false;
let flipPending=false, greetPending=false, focusMode=0;
let focusHintShown=false, focusHintTimer=0;
const OPENED_KEY='wedding-cards:opened';
const openedCards=new Set();
try {
  const saved=JSON.parse(sessionStorage.getItem(OPENED_KEY)||'[]');
  if(Array.isArray(saved)) for(const id of saved) if(ids.includes(id)) openedCards.add(id);
} catch { /* storage optional */ }
const direct=/\/card-\d\d\/(?:index\.html)?$/.test(location.pathname);

const finale=createFinale($('#finale'),reduced,{
  sfx,
  ids,
  onBack(){
    delete main.dataset.finale;
    if(!reader.open){album?.pause(false);air.pause(false);wings.pause(false);}
  },
  onRestart(){
    delete main.dataset.finale;
    album?.pause(false);air.pause(false);wings.pause(false);
    dock.move(0,1);
  },
  onSelect(targetIdx){
    delete main.dataset.finale;
    album?.pause(false);air.pause(false);wings.pause(false);
    dock.move(targetIdx,targetIdx>=current?1:-1);
  }
});
function openFinale() {
  if(!entered) return;
  if(reader.open) reader.close();
  hideFortune();
  finale.setOpened?.(openedCards);
  main.dataset.finale='true';
  album?.pause(true);air.pause(true);wings.pause(true);
  finale.open();
}
finale.setOpened?.(openedCards);
const dock=bindDock(links,choose,reduced,openFinale,(i,dir)=>{
  if(!dir){album?.releasePress();return;}
  if(!entered||flat||!album)return;
  album.press(dir);
  if(!album.ready(ids[i])) {
    glide.prefetch(ids[i]);
    cache.prefetch(ids[i]);
  }
});
const resetGestures=bindStage();


function clearFocusHint() {
  clearTimeout(focusHintTimer);
  focusHintTimer=0;
  focusBtn?.classList.remove('hint-glow');
}
function maybeShowFocusHint() {
  if(focusHintShown||!entered||!open||!focusBtn||focusBtn.hidden) return;
  focusHintShown=true;
  clearFocusHint();
  if(reduced.matches) return;
  focusBtn.classList.add('hint-glow');
  focusHintTimer=setTimeout(clearFocusHint,4200);
}
function recordOpened(i) {
  const id=ids[i];
  if(!id||openedCards.has(id)) return;
  openedCards.add(id);
  try { sessionStorage.setItem(OPENED_KEY,JSON.stringify([...openedCards])); } catch { /* private browsing */ }
  finale.setOpened?.(openedCards);
}
function syncFocusLabel() {
  if(!focusBtn) return;
  const label=focusMode===1?'赏雕':focusMode===-1?'全景':'推近';
  const full=focusMode===1?'推近欣赏左侧立体纸雕':focusMode===-1?'回到双页全景':'推近阅读右侧手写贺词';
  focusBtn.textContent=label;
  focusBtn.title=full;
  focusBtn.setAttribute('aria-label',full);
}
function syncControls() {
  main.dataset.open=String(open);
  $('#letter').hidden=!open;
  toggle.setAttribute('aria-label',open?'合上贺卡':'翻开贺卡');
  toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('span').textContent=open?'合上':'翻开';
  read.hidden=!open;
  surprise.hidden=!open||!scene||!fortunes.length;
  if(focusBtn) {
    focusBtn.hidden=!open||!scene?.setFocus;
    if(!open) focusMode=0;
    syncFocusLabel();
  }
  $('#card-name').hidden=!surprise.hidden;
  if(finaleEntry) finaleEntry.hidden=!surprise.hidden || current!==ids.length-1;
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
  if(dock.index!==current) {
    flipPending=!flipPending;
    toggle.classList.toggle('queued',flipPending);
    return;
  }
  album?.interact();
  quietInk(650);
  if(open && (document.activeElement===read||document.activeElement===surprise)) toggle.focus();
  open=!open;
  hideFortune();
  resetGestures();
  scene?.setPointer(0,0,false);
  scene?.setOpen(open);
  syncControls();
  $('.writing').scrollTop=0;
  if(open) {
    recordOpened(current);
    maybeShowFocusHint();
    sfx.playOpen();air.celebrate(.58);
  }
  else {
    clearFocusHint();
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
  album?.pause(true);air.pause(true);wings.pause(true);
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
    glide.reset();
    album.dispose();album=null;scene=null;flat=true;
    resetGestures();hideFortune();
    if(current<0){choose(dock.index);return;}
    dock.mark(current);
    proof.src=new URL('art/preview.webp?v='+artVersion,folderFor(ids[current])).href;
    scene=foldedPaper(stage,currentPrint,reduced,0,open);
    main.dataset.renderer=scene?'css3d':'flat';
    syncControls();
    if(!scene)notice('正在恢复立体效果，可继续翻阅');
  });
  paper.addEventListener('webglcontextrestored',()=>{restored=true;recover3D();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden || !entered)return;
    if(!scene||restored)recover3D();
    else if(current===dock.index)prepareNeighbours(current,1);
  });
  retry.addEventListener('click',recover3D);
  toggle.addEventListener('pointerdown',()=>album?.interact(false),{passive:true});
  toggle.addEventListener('click',flip);
  read.addEventListener('click',showReader);
  $('#dismiss').addEventListener('click',()=>reader.close());
  reader.addEventListener('close',()=>{album?.pause(false);air.pause(false);wings.pause(false);});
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
  focusBtn?.addEventListener('click',()=>{
    if(!open||!scene?.setFocus) return;
    clearFocusHint();
    focusMode=focusMode===0?1:focusMode===1?-1:0;
    scene.setFocus(focusMode);
    syncFocusLabel();
  });
  finaleEntry?.addEventListener('click',openFinale);
  document.addEventListener('keydown',event=>{
    if(!entered||!splash.hidden||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||reader.open||event.repeat) return;
    if(finale.isOpen()) {
      if(event.key==='Escape'||event.key==='ArrowLeft') {
        event.preventDefault();
        finale.close();delete main.dataset.finale;
        album?.pause(false);air.pause(false);wings.pause(false);
      } else if(event.key==='ArrowRight'||event.key==='Home'||event.key==='Enter'||event.code==='Space') {
        event.preventDefault();
        finale.close();delete main.dataset.finale;
        album?.pause(false);air.pause(false);wings.pause(false);
        dock.move(0,1);
      }
      return;
    }
    if(event.key==='Escape') {
      if(toast.classList.contains('show')) hideFortune();
      else if(focusMode!==0 && scene?.setFocus) {focusMode=0;scene.setFocus(0);syncFocusLabel();}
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
    if(event.persisted) {album?.pause(true);air.pause(true);wings.pause(true);return;}
    generation++;
    clearTimeout(warmTimer);
    clearTimeout(inkTimer);
    clearFocusHint();
    glide.reset();
    finale.dispose();
    wings.dispose();
    cache.clear();
    album?.dispose();
    if(scene?.css3d)scene.dispose();
    currentPrint=null;
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted && entered && !reader.open) {album?.pause(false);air.pause(false);wings.pause(false);}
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
    if(moving===scene && scene) scene.setPointer(lastX,lastY,true,vx,vy);
    moving=null;
  };
  const clearPointer=()=>{
    cancelAnimationFrame(pointerFrame);
    pointerFrame=0;
    moving=null;
  };
  const reading = event => Boolean(event.target?.closest?.('#letter'));
  // Guard mobile WebViews (WeChat XWeb / HyperOS / OriginOS / iOS WKWebView) from hijacking 3D card drags,
  // with a single-finger TouchEvent fallback in case any mobile WebView drops pointermove.
  let touchDrag = null;
  stage.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || reading(event) || toggle.disabled) { touchDrag = null; return; }
    const t = event.touches[0];
    const base = scene?.getOrbit() || {x: 0, y: 0};
    touchDrag = { id: t.identifier, x: t.clientX, y: t.clientY, lastX: t.clientX, lastY: t.clientY, lastT: performance.now(), vx: 0, vy: 0, base, moved: false };
  }, { passive: true });
  stage.addEventListener('touchmove', event => {
    if (reading(event) || toggle.disabled) return;
    if (event.touches.length === 1) event.preventDefault();
    if (drag || !touchDrag || !scene) return;
    const t = Array.from(event.touches).find(p => p.identifier === touchDrag.id);
    if (!t) return;
    const now = performance.now();
    const dt = Math.max(.004, (now - touchDrag.lastT) / 1000);
    touchDrag.vx = dt > .12 ? 0 : .4 * touchDrag.vx + .6 * (t.clientX - touchDrag.lastX) / dt;
    touchDrag.vy = dt > .12 ? 0 : .4 * touchDrag.vy + .6 * (t.clientY - touchDrag.lastY) / dt;
    touchDrag.lastX = t.clientX;
    touchDrag.lastY = t.clientY;
    touchDrag.lastT = now;
    const dx = t.clientX - touchDrag.x, dy = t.clientY - touchDrag.y;
    if (Math.hypot(dx, dy) >= 6) touchDrag.moved = true;
    if (touchDrag.moved) {
      scene.setOrbit(touchDrag.base.x + dy * .0052, touchDrag.base.y + dx * .0072);
      recenter.disabled = !scene.isTurned();
    }
  }, { passive: false });
  const endTouch = () => {
    if (!touchDrag) return;
    const prev = touchDrag;
    touchDrag = null;
    if (drag || !prev.moved) return;
    const stale = performance.now() - prev.lastT > 85;
    const tvx = reduced.matches || stale ? 0 : prev.vx;
    const tvy = reduced.matches || stale ? 0 : prev.vy;
    const speed = Math.hypot(tvx, tvy);
    if (speed > 420) sfx.playWhoosh(speed / 1400);
    scene?.releaseOrbit(tvx, tvy);
    recenter.disabled = !scene || !scene.isTurned();
  };
  stage.addEventListener('touchend', endTouch, { passive: true });
  stage.addEventListener('touchcancel', endTouch, { passive: true });
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0) || reading(event) || toggle.disabled) return;
    const base = scene?.getOrbit() || {x: 0, y: 0};
    lastX = event.clientX;
    lastY = event.clientY;
    lastT = performance.now();
    drag = {id: event.pointerId, x: lastX, y: lastY, time: lastT, base, moved: false};
    vx = vy = 0;
    if (event.pointerType === 'mouse') {
      try { stage.setPointerCapture?.(event.pointerId); } catch {}
    }
  });
  let lastEvt = null;
  const onMove = event => {
    if (event === lastEvt) return;
    if (!event.isPrimary || (drag && drag.id !== event.pointerId) || !scene) return;
    if (!drag && event.currentTarget === window) return;
    lastEvt = event;
    const now = performance.now();
    const dt = Math.max(.004, (now-lastT)/1000);
    vx = dt > .12 ? 0 : .4*vx + .6*(event.clientX-lastX)/dt;
    vy = dt > .12 ? 0 : .4*vy + .6*(event.clientY-lastY)/dt;
    lastX = event.clientX;
    lastY = event.clientY;
    lastT = now;
    if (drag) {
      const dx = lastX-drag.x, dy = lastY-drag.y;
      if (Math.hypot(dx,dy) >= 6) drag.moved = true;
      if (drag.moved) {
        scene.setOrbit(drag.base.x + dy*.0052, drag.base.y + dx*.0072);
        recenter.disabled = !scene.isTurned();
      }
    }
    if (!reduced.matches && (drag || event.pointerType === 'mouse')) {
      moving=scene;
      if(!pointerFrame) pointerFrame=requestAnimationFrame(sendPointer);
    }
  };
  const onUp = event => {
    if (event === lastEvt || !drag || event.pointerId !== drag.id) return;
    lastEvt = event;
    const prev = drag;
    drag = null;
    touchDrag = null;
    try { stage.releasePointerCapture?.(event.pointerId); } catch {}
    const now = performance.now();
    const x = event.clientX, y = event.clientY;
    if (event.pointerType !== 'mouse') resetPointer();
    if (prev.moved || Math.hypot(x-prev.x,y-prev.y) >= 6) {
      if (reduced.matches || now-lastT > 85) vx = vy = 0;
      const speed = Math.hypot(vx, vy);
      if (speed > 420) sfx.playWhoosh(speed/1400);
      scene?.releaseOrbit(vx,vy);
      recenter.disabled = !scene || !scene.isTurned();
      return;
    }
    if (now-prev.time > 650) return;
    if(dock.index!==current){flip();return;}
    if (open && scene?.tapInside(x,y)) {
      showFortune();
    } else if (open && scene?.hitLetter(x,y)) {
      showReader();
    } else if (!open && scene?.tapCutout(x,y)) {
      sfx.playWhoosh(.34);
    } else if (!scene || (!open && scene.hitCard(x,y))) {
      flip();
    }
  };
  const cancel = event => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    scene?.releaseOrbit();
    resetPointer();
  };
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', cancel);
  window.addEventListener?.('pointermove', onMove);
  window.addEventListener?.('pointerup', onUp);
  window.addEventListener?.('pointercancel', cancel);
  stage.addEventListener('pointerleave', () => { if (!drag) resetPointer(); });
  return ()=>{drag=null;touchDrag=null;clearPointer();};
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
  if(chapterNote) chapterNote.textContent=CHAPTERS[i]||String(i+1);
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
  const wash=WASHES[ids[i]];
  if(wash){main.style.setProperty('--wash-a',wash[0]);main.style.setProperty('--wash-b',wash[1]);}
  main.dataset.card=ids[i];
  main.dataset.renderer=scene?.css3d?'css3d':scene?'webgl':'flat';
  proof.alt=card.title+' · 纸雕贺卡封面';
  if(!scene) proof.src=new URL('art/preview.webp?v='+artVersion,folderFor(ids[i])).href;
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
  album?.pause(false);
  scene?.resize?.();
  if(scene?.greetEntry) scene.greetEntry();
  else greetPending=true;
  air.pause(false);
  wings.pause(false);
  air.celebrate(.65);
  if(current>=0)prepareNeighbours(current,1);
  if(flat&&!scene)recover3D();
}
const at=(i,delta)=>ids[(i+delta+ids.length)%ids.length];
function nearby(i,dir) {
  const list=[at(i,dir),at(i,-dir)];
  if(ahead)list.push(at(i,dir*2));
  return list;
}
let inkTimer;
function quietInk(ms) {
  clearTimeout(inkTimer);
  main.dataset.motion='true';
  inkTimer=setTimeout(()=>{delete main.dataset.motion;},ms);
}
function prepareNeighbours(i,direction) {
  if(navigator.connection?.saveData || flat || document.hidden) return;
  clearTimeout(warmTimer);
  const ticket=generation;
  const priority=direction||1;
  const neighbours=nearby(i,priority);
  album?.keep(neighbours);
  cache.keep([ids[i],...neighbours]);
  const here=()=>ticket===generation && current===i && !document.hidden && dock.index===i;
  const warm=async (id,n)=>{
    glide.prefetch(id);
    if(album?.art(id))return;
    try {
      const assets=await cache.get(id,true);
      if(here())album?.prime(assets,n);
    } catch { /* A real selection can retry a failed prediction. */ }
  };
  // Finish both neighbours before giving a third scene any decoder time.
  // All more distant cards stay compressed, one transfer at a time.
  warmTimer=setTimeout(async()=>{
    if(!here())return;
    await Promise.all(neighbours.slice(0,2).map(warm));
    if(!here())return;
    if(ahead)await warm(neighbours[2],2);
    if(/2g|3g/.test(navigator.connection?.effectiveType||''))return;
    const max=navigator.connection?.type==='cellular'?3:ids.length-2;
    for(let d=ahead?3:2;d<=max && here();d++){
      const id=at(i,d*priority);
      if(d<=3)glide.prefetch(id);
      await cache.prefetch(id);
    }
  },0);
}

// Late decodes can fill the three-item shelf, never the on-screen title or
// message. Only commit the selected card after its first real GPU frame.
async function choose(i,direction=0,restore=false) {
  const stamp=performance.now(),token=++generation;
  clearTimeout(warmTimer);
  if(finale.isOpen()){finale.close();delete main.dataset.finale;if(entered){album?.pause(false);air.pause(false);wings.pause(false);}}
  glide.reset();
  clearFocusHint();
  focusMode=0;
  flipPending=false;
  toggle.classList.remove('queued');
  album?.cancel();
  dock.mark(i,current<0);
  if(current===i&&!restore) {
    syncControls();
    $('#card-name').querySelector('h2').textContent=links[i].dataset.title;
    if(scene?.isTurned()) recenter.click();
    notice('');
    prepareNeighbours(i,direction);
    return;
  }
  dock.busy();
  notice('');
  const id=ids[i];
  const switching=current>=0 && !restore && i!==current;
  const ready=album?.ready(id);
  const preview=switching && !flat && !ready && glide.start(id,direction);
  if(switching) {
    quietInk(445);
    const keep=[id,...nearby(i,direction||1)];
    cache.keep(keep);
    album?.keep(keep);
    read.hidden=surprise.hidden=true;
    $('#card-name').hidden=false;
    $('#card-name').querySelector('h2').textContent=links[i].dataset.title;
    toggle.querySelector('span').textContent='翻开';
    toggle.setAttribute('aria-label','翻开贺卡');
    main.dataset.open='false';
  }
  if(!preview)album?.anticipate(direction);
  if(reader.open) reader.close();
  if(current>=0&&!restore) {sfx.turnPage();sfx.playJade?.(i);}
  if(open) hideFortune();
  if(current<0 && ids[i]!==main.dataset.initial) {
    proof.src=new URL('art/preview.webp?v='+artVersion,folderFor(ids[i])).href;
  }
  let card,print;
  try {
    // Overlap the adjacent downloads with the first GPU compilation.
    const images=cache.get(id,false,value=>{
      card=value;
      // Overlap the adjacent downloads only after splash completes so initial courtship never stutters!
      if(!splash.hidden && !entered) return;
      if(current>=0||token!==generation||navigator.connection?.saveData||
         /2g|3g/.test(navigator.connection?.effectiveType||''))return;
      for(const delta of [1,-1]){
        const neighbour=at(i,delta);
        glide.prefetch(neighbour);
        cache.prefetch(neighbour);
      }
    });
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
          alpha:true,depth:true,antialias:false,
          powerPreference:'high-performance'
        });
        if(!gl||gl.isContextLost()) {
          flat=true;useWebGL=false;
          if(restore&&scene?.css3d)return;
        }
      }
    }
    if(useWebGL) {
      if(!album) album=api.createAlbum(paper,reduced,ahead,{
        onSealStamp:()=>sfx.playSeal?.(),
        splashActive:()=>!entered && !splash.hidden && !reduced.matches
      });
      const next=await album.present(assets,preview?0:direction,stamp,()=>i===current && open);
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
    if(preview)glide.commit();
    notice('');
    applyCard(i,card,switching?0:direction);
    if(greetPending && scene?.greetEntry){greetPending=false;scene.greetEntry();}
    if(!entered)album?.pause(true);
    else prepareNeighbours(i,direction);
    if(flipPending) {
      flipPending=false;
      toggle.classList.remove('queued');
      flip();
    }
  } catch(error) {
    if(token!==generation) return;
    glide.reset();
    toggle.classList.remove('queued');
    flipPending=false;
    album?.cancel();
    if(restore) {
      album?.dispose();album=null;flat=true;
      if(!scene)notice('暂未恢复立体效果，可继续阅读');
    } else if(current>=0) {
      dock.mark(current);
      $('#card-name').querySelector('h2').textContent=links[current].dataset.title;
      syncControls();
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
  const ripple=$('.ripple');
  const placid=()=>reduced.matches||!entered;
  main.addEventListener('pointerdown',e=>{
    if(placid()||e.target.closest('button,nav,article,dialog,.butterfly'))return;
    ripple.style.left=e.clientX+'px';ripple.style.top=e.clientY+'px';
    ripple.getAnimations().forEach(a=>a.cancel());
    ripple.animate([{transform:'scale(.1)',opacity:.9},{transform:'scale(1)',opacity:0}],
      {duration:900,easing:'cubic-bezier(.12,.62,.23,1)'});
  });
  let gyroX=0,gyroY=0;
  window.addEventListener?.('deviceorientation',e=>{
    if(placid()||e.gamma==null||e.beta==null)return;
    const tx=Math.max(-.26,Math.min(.26,e.gamma/42));
    const ty=Math.max(-.22,Math.min(.22,(e.beta-46)/45));
    gyroX+=.09*(tx-gyroX);gyroY+=.09*(ty-gyroY);
    scene?.setTilt?.(gyroX,gyroY);
  },{passive:true});
  choose(target>=0?target:dock.index);
}
