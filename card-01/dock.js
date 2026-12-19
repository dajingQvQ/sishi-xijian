// The film strip is the only swipe surface. A drag on the paper can always
// turn the 3D card without unexpectedly changing the couple's photograph.
export function bindDock(links, choose, reduced, onFinale, press) {
  const film=document.querySelector('#film');
  const prev=document.querySelector('#prev'), next=document.querySelector('#next');
  const total=links.length;
  let index=links.findIndex(link=>link.hasAttribute('aria-current'));
  let drag, suppressUntil=0, wheel=0, wheelTimer=0, wheelOrigin=0, waitTimer=0;
  const cycle=i=>(i+total)%total;
  const clamp=i=>Math.max(0,Math.min(total-1,i));
  const size=()=>links[0].getBoundingClientRect().width || 44;
  function center(instant=false) {
    if(!film.clientWidth || drag) return;
    const link=links[index];
    const left=link.offsetLeft+.5*(link.offsetWidth-film.clientWidth);
    film.scrollTo({left:Math.max(0,Math.min(film.scrollWidth-film.clientWidth,left)),behavior:instant||reduced.matches?'instant':'smooth'});
  }
  function idle() {
    clearTimeout(waitTimer);
    film.removeAttribute('aria-busy');
    links.forEach(a=>a.classList.remove('waiting'));
  }
  function mark(i, instant=false) {
    idle();
    index=i;
    for (let k=0;k<total;k++) {
      if(k===index) links[k].setAttribute('aria-current','true');
      else links[k].removeAttribute('aria-current');
    }
    for(const [button,dir,label] of [[prev,-1,'上一张'],[next,1,'下一张']]) {
      const toFinale=onFinale && dir===1 && i===total-1;
      const hint=label+' · '+(toFinale?'四时礼成':links[cycle(i+dir)].dataset.title);
      button.title=hint;
      button.setAttribute('aria-label',hint);
    }
    center(instant);
  }
  function cancelWheel() {
    clearTimeout(wheelTimer);wheel=0;
  }
  function move(i,dir=0) {
    cancelWheel();
    const target=cycle(i);
    const direction=dir || Math.sign(target-index);
    choose(target,direction);
  }
  function step(dir) {
    if(onFinale && dir>0 && index===total-1) {
      cancelWheel();
      onFinale();
      return;
    }
    move(index+dir,dir);
    if(film.contains(document.activeElement)) links[index].focus({preventScroll:true});
  }
  function snap(origin,dx) {
    const slots=Math.max(1,Math.round(Math.abs(dx)/size()));
    const target=clamp(origin+Math.sign(dx)*slots);
    if(target===index) center();
    else move(target,Math.sign(dx));
  }
  for(const [i,link] of links.entries()){
    link.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
      event.preventDefault();
      if (event.detail && performance.now()<suppressUntil) return;
      move(i);
    });
    link.addEventListener('dragstart',e=>e.preventDefault());
  }
  film.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    cancelWheel();
    suppressUntil=0;
    film.scrollTo({left:film.scrollLeft,behavior:'instant'});
    drag={id:e.pointerId,x:e.clientX,offset:film.scrollLeft,origin:index,moved:false};
  });
  film.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const delta=drag.x-e.clientX;
    if(!drag.moved && Math.abs(delta)<6) return;
    if(!drag.moved) {
      drag.moved=true;
      film.setPointerCapture(e.pointerId);
      film.classList.add('drag');
    }
    film.scrollLeft=drag.offset+delta;
  });
  function endDrag(e) {
    if(!drag || drag.id!==e.pointerId) return;
    const prev=drag;
    drag=null;
    film.classList.remove('drag');
    if(!prev.moved) return;
    suppressUntil=performance.now()+240;
    if(e.type!=='pointerup' || Math.abs(prev.x-e.clientX)<14) center();
    else snap(prev.origin,prev.x-e.clientX);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) film.addEventListener(event,endDrag);
  film.addEventListener('pointerleave',e=>{if(drag && !drag.moved && e.pointerType==='mouse') endDrag(e);});
  film.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||drag) return;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta) return;
    e.preventDefault();
    if (!wheel) wheelOrigin=index;
    const change=delta*(e.deltaMode===1 ? 14 : e.deltaMode===2 ? film.clientWidth : 1);
    wheel+=change;
    film.scrollLeft+=change;
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(()=>{
      const amount=wheel;
      wheel=0;
      if(Math.abs(amount)<9) return center();
      if(film.scrollWidth<=film.clientWidth+1) step(Math.sign(amount));
      else snap(wheelOrigin,amount);
    },116);
  },{passive:false});
  // Use the press interval to prepare the departing frame. Navigation
  // stays on click, so a cancelled touch can never turn a page.
  for(const [button,dir] of [[prev,-1],[next,1]]) {
    button.addEventListener('pointerdown',e=>{
      if(e.isPrimary && e.button===0 && !(dir>0 && index===total-1 && onFinale))
        press?.(cycle(index+dir),dir);
    },{passive:true});
    for(const type of ['pointercancel','pointerleave','pointerup'])
      button.addEventListener(type,()=>press?.(index,0),{passive:true});
    button.addEventListener('click',()=>step(dir));
  }
  function edges() {
    const left=film.scrollLeft>2,right=film.scrollLeft+film.clientWidth<film.scrollWidth-2;
    film.classList.toggle('soft-left',left);
    film.classList.toggle('soft-right',right);
  }
  film.addEventListener('scroll',edges,{passive:true});
  const observer=new ResizeObserver(()=>{center(true);edges();});
  observer.observe(film);
  mark(index,true);
  return {step,mark,idle,move, get index(){return index;},
    busy() {
      film.setAttribute('aria-busy','true');
      waitTimer=setTimeout(()=>links[index].classList.add('waiting'),180);
    }};
}
