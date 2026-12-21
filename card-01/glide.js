import { folderFor } from './assets.js?v=51';

// A baked cover can travel independently of the GPU. Use it only on a
// cold jump, then align the live canvas with the *same* motion timeline.
export function coverGlide(stage,canvas,links,reduced,version) {
  const hot=new Map();
  const jump=330;
  const motion={duration:jump,easing:'cubic-bezier(.18,.72,.2,1)',fill:'both'};
  let current=null;
  function prefetch(id) {
    if(typeof Image==='undefined'||reduced.matches)return;
    let pic=hot.get(id);
    if(!pic) {
      pic=new Image();
      pic.decoding='async';
      pic.fetchPriority='low';
      pic.src=new URL('art/preview.webp?v='+version,folderFor(id)).href;
      pic.decode?.().catch(()=>{if(hot.get(id)===pic)hot.delete(id);});
    }
    hot.delete(id);hot.set(id,pic);
    if(hot.size>5)hot.delete(hot.keys().next().value);
    return pic;
  }
  function reset(){
    const job=current;
    if(!job)return;
    current=null;
    for(const a of job.animations)a.cancel();
    job.layer.remove();
  }
  function start(id,dir) {
    if(!dir || !canvas.animate || reduced.matches || typeof Image==='undefined')return false;
    const pic=prefetch(id);
    const small=links.find(a=>a.dataset.card===id)?.querySelector('img');
    const src=pic.naturalWidth?pic:small;
    if(!src?.naturalWidth)return false;
    const layer=document.createElement('div');
    layer.className='incoming-cover';
    layer.setAttribute('aria-hidden','true');
    const image=src.cloneNode(false);
    image.removeAttribute('height');image.removeAttribute('width');
    layer.append(image);
    stage.append(layer);
    const travel=[
      {transform:'perspective(950px) translate3d('+dir*54+'%,0,0) rotateY('+-dir*24+'deg) scale(.92)',opacity:0},
      {transform:'perspective(950px) translate3d(0,0,0) rotateY(0deg) scale(1)',opacity:1}
    ];
    const exit=canvas.animate([{opacity:1,transform:'none'},
      {opacity:0,transform:'translate3d('+-dir*40+'%,0,0) scale(.92) rotate('+-dir*3+'deg)'}],
      {duration:214,easing:'cubic-bezier(.33,.05,.37,.98)',fill:'both'});
    const entry=layer.animate(travel,motion);
    const job=current={layer,entry,exit,travel,animations:[exit,entry]};
    if(pic!==src && pic.decode)pic.decode().then(()=>{
      if(current!==job)return;
      const sharp=pic.cloneNode(false);
      layer.append(sharp);
      const fade=sharp.animate([{opacity:0},{opacity:1}],{duration:110});
      fade.onfinish=()=>image.remove();
      job.animations.push(fade);
    }).catch(()=>{});
    return true;
  }
  function commit(){
    const job=current;
    if(!job)return;
    const elapsed=job.entry.currentTime||0;
    // Crossfade only the opacity the travelling preview has actually reached.
    // Multiplying it by a second hard-coded ramp made the card blink on
    // quick decodes, especially when opening during the landing.
    const opacity=job.entry.effect?.getComputedTiming?.().progress ?? Math.min(1,elapsed/140);
    job.exit.cancel();
    if(elapsed<jump) {
      const landing=canvas.animate(job.travel,{...motion,fill:'none'});
      landing.currentTime=elapsed;
      job.animations.push(landing);
    }
    const fade=job.layer.animate([{opacity},{opacity:0}],
      {duration:95,easing:'ease-out',fill:'forwards'});
    job.animations.push(fade);
    fade.onfinish=()=>{
      if(current!==job)return;
      job.layer.remove();
      current=null;
    };
  }
  return {start,commit,reset,prefetch,finish:reset};
}
