import { createScene, createStudio } from './scene.js?v=52';

// One visible renderer, one active binding and one RAF for the whole book.
// An unfinished load is never allowed to take control after a newer request.
export function createAlbum(canvas,reduced,ahead=false,callbacks={}) {
  let studio=null;
  const ensureStudio=()=>{studio||=createStudio(canvas);return studio;};
  const host=canvas.parentElement;
  const report=document.querySelector('#performance');
  const measure=new URLSearchParams(location.search).get('perf')==='1';
  if (measure) report.hidden=false;
  let active, pending, request=0, disposed=false, paused=false, raf=0;
  let start=-1, dir=0, last=0, cold=true, needsSize=false;
  let refresh=0, draw=0, version=0, cost=0, samples=[], slow=0, stable=0;
  let skipped=0, drawn=0;
  let source='', maxGap=0;
  const recent=[];
  let flipAt=0, flipCost=0;
  let lead=0, drift=0, layoutTime=0;
  const staged=new Map();
  const owners=new WeakMap();
  let pressed=0, snapshot=null;
  let cleanup=0;
  let spare=null;
  // WebGL disposal deletes dozens of textures and buffers. Do it outside
  // the input event, retaining at most one stale view between frames.
  function flush() {
    clearTimeout(cleanup);
    retire(spare);
    spare=null;
  }
  function recycle(view) {
    if(!view)return;
    if(disposed || limit===1)return retire(view);
    flush();
    spare=view;
    cleanup=setTimeout(flush,850);
  }
  const compact=matchMedia('(max-width:680px)');
  function retire(view) {
    if(!view||!owners.has(view))return;
    const assets=owners.get(view);
    owners.delete(view);
    try {view.dispose();} finally {assets.release();}
  }
  // Keep GPU VRAM modest on touch/mobile devices to avoid WebGL context eviction.
  const mobile = Boolean(window.matchMedia?.('(pointer:coarse)')?.matches || navigator.maxTouchPoints > 0);
  const limit = ahead && !mobile ? 3 : (mobile || (navigator.deviceMemory && navigator.deviceMemory <= 2)) ? 1 : 2;
  let wanted=[];
  let interactionUntil=0;
  const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let requested=null;
  // Nothing speculative joins the animation loop. Split surface drawing and
  // upload into separate turns, promote an in-flight job on a real selection.
  function build(assets,background) {
    const job={background,cancelled:false};
    const splashBusy=()=>!document.hidden && Boolean(callbacks?.splashActive?.());
    job.promise=(async()=>{
      const cancelled=()=>job.cancelled || disposed;
      let sliceStart=performance.now();
      const pause=async()=>{
        if(cancelled()) return;
        while(job.background && !cancelled() && !document.hidden && !paused &&
          (splashBusy() || performance.now()<interactionUntil || active?.isTurning?.())) {
          await paint();
        }
        if(cancelled())return;
        const duringSplash=splashBusy();
        const budget=duringSplash ? 2.0 : (job.background ? 2.5 : 5);
        if(performance.now()-sliceStart<budget)return;
        if(duringSplash) {
          await paint();
        } else if(job.background && window.requestIdleCallback) {
          await new Promise(resolve=>window.requestIdleCallback(resolve,{timeout:34}));
          if(!cancelled() && job.background && !paused &&
            (performance.now()<interactionUntil || active?.isTurning?.()))return pause();
        } else await new Promise(resolve=>setTimeout(resolve,0));
        sliceStart=performance.now();
      };
      assets.retain();
      let view;
      try {
        if(job.background || splashBusy()) await pause();
        if(cancelled()){assets.release();return null;}
        const sharedStudio=ensureStudio();
        if(splashBusy()) { await paint(); sliceStart=performance.now(); }
        if(cancelled()){assets.release();return null;}
        view=await createScene(canvas,assets.card,{
          studio:sharedStudio,assets,prepare:true,breathe:(active || splashBusy()) ? pause : null,
          onSealStamp:callbacks?.onSealStamp
        });
        owners.set(view,assets);
        if(!cancelled()) await view.upload(cancelled,pause);
        if(cancelled()) {retire(view);return null;}
        job.view=view;
        return view;
      } catch(error) {
        if(view)retire(view);else assets.release();
        throw error;
      }
    })();
    return job;
  }
  function discard(job) {
    job.cancelled=true;
    recycle(job.view);
  }
  function keep(ids) {
    wanted=ids;
    // A quick A → B → C → B reversal can still use the original A.
    // Rescue it before evicting the far neighbour in the other direction.
    const id=owners.get(spare)?.id;
    if(id && ids.includes(id) && !staged.has(id) &&
       [...staged.keys()].filter(key=>ids.includes(key)).length<limit) {
      clearTimeout(cleanup);
      staged.set(id,{view:spare,promise:Promise.resolve(spare)});
      spare=null;
    }
    for(const [id,job] of staged) if(!ids.includes(id)){
      staged.delete(id); discard(job);
    }
  }
  function prime(assets,rank) {
    if(disposed || staged.has(assets.id) || rank>=limit || staged.size>=limit) return;
    const job=build(assets,true);
    staged.set(assets.id,job);
    job.promise.catch(()=>{
      if(staged.get(assets.id)===job) staged.delete(assets.id);
    });
  }
  function resetMeter() {last=slow=stable=draw=maxGap=0; samples.length=0;}
  function resize() {snapshot=null;needsSize=true;resetMeter();wake();}
  const observer = typeof ResizeObserver==='function' ? new ResizeObserver(resize) : null;
  observer?.observe(host);
  window.addEventListener('resize',resize);
  function wake() {
    if(!raf && !disposed && !document.hidden && (!paused || pending)) raf=requestAnimationFrame(frame);
  }
  function visibility() {
    if(document.hidden) {cancelAnimationFrame(raf);raf=0;}
    else {resetMeter();wake();}
  }
  document.addEventListener('visibilitychange',visibility);
  function meter(time,dt,transit) {
    if (time<refresh || document.hidden || paused || dt<=0) return;
    // Throttled, minimised windows can have one frame per second. They
    // tell us nothing about GPU speed in the foreground.
    if (dt>250) {resetMeter();return;}
    samples.push(dt);
    maxGap=Math.max(maxGap,dt);
    if(dt>40) skipped++;
    drawn++;
    if(time-draw<1100 || samples.length<10) return;
    samples.sort((a,b)=>a-b);
    const p95=samples[Math.floor(samples.length*.95)];
    const median=samples[Math.floor(samples.length*.5)];
    if(measure && studio) {
      const info=studio.renderer.info;
      report.textContent='WebGL · '+Math.round(samples.length*1000/samples.reduce((sum,t)=>sum+t,0))+
        ' fps · median '+median.toFixed(1)+' / p95 '+p95.toFixed(1)+' ms · >40ms '+skipped+'/'+drawn+
        ' · '+canvas.width+'×'+canvas.height+' · textures '+info.memory.textures+
        ' · meshes '+info.memory.geometries+' · programs '+info.programs.length+
        ' · '+source+' '+version+' ('+cost+' ms) · max '+Math.round(maxGap)+' ms'+
        ' · switch '+recent.join('/')+' · hinge '+flipCost+' ms · ready '+
        [...staged.values()].filter(job=>job.view).length+'/'+limit+
        (active?.activeCutout?' · '+active.activeCutout:'');
    }
    // A single slow flip or resize should never lower image quality. React
    // only to sustained pressure, and never reallocate during a transition.
    slow=median>21 && !transit ? slow+1 : 0;
    stable=median<17.7 && p95<20 && !transit ? stable+1 : 0;
    if((slow>=2 || stable>=5) && studio && !reduced.matches && !active?.isTurning?.() && time>=interactionUntil) {
      if(studio.tune(slow ? .83 : 1.12)) needsSize=true;
      slow=stable=0;
    }
    maxGap=0;
    draw=time;samples.length=0;
  }
  function frame(time) {
    raf=0;
    if(disposed || document.hidden || paused&&!pending) return;
    if(needsSize) {
      snapshot=null;
      active?.resize();needsSize=false;
      layoutTime=time+180;
    }
    // Reuse the ordinary outgoing frame. Capturing and drawing the new
    // volume on separate repaints avoids two lit scenes on the same frame.
    const reuse=pending && snapshot && snapshot.view===active && snapshot.dir===pending.dir &&
      time-snapshot.time<105 && !reduced.matches;
    const capturing=pending && active && !reduced.matches && pending.dir && !pending.captured && !reuse;
    if(pending && !capturing) {
      const next=pending; pending=null;
      const old=active;
      dir=old?next.dir:0;
      lead=drift=0;
      active=next.view;
      active.activate(next.readOpen());
      snapshot=null;
      start=reuse ? time-Math.min(24,Math.max(8,time-last)) : next.captured || time;
      if(old) interactionUntil=Math.max(interactionUntil,performance.now()+85);
      render(time);
      version++;
      cost=Math.round(performance.now()-next.timestamp);
      if(measure && old) {
        recent.push(cost);
        if(recent.length>6)recent.shift();
      }
      source=next.source;
      const oldId=owners.get(old)?.id;
      if(oldId && wanted.includes(oldId) && !staged.has(oldId) && staged.size<limit) {
        // A reversal should cost one activation, not a second scene build.
        staged.set(oldId,{view:old,promise:Promise.resolve(old)});
      } else recycle(old);
      next.resolve(active);
      if (cold) {
        layoutTime=time+48;
        refresh=time+620;draw=refresh;cold=false;
      }
    } else if(active) {
      render(time);
      if(capturing) {
        studio?.turns.capture(pending.dir);
        pending.captured=time;
      } else if(pressed && !reduced.matches) {
        studio?.turns.capture(pressed);
        snapshot={view:active,dir:pressed,time};
        pressed=0;
      } else if(layoutTime && time>=layoutTime && !reduced.matches && !active.isTurning?.()) {
        studio?.turns.prepare();
        layoutTime=0;
      }
    }
    if (active && last>0) meter(time,time-last,time-start<650);
    last=time;
    if(active) wake();
  }
  function render(time) {
    const t=reduced.matches?1:Math.max(0,Math.min(1,(time-start)/440));
    const u=1-t;
    const slip=t===1 ? 0 : (compact.matches?.76:.94)*u*u*(.68+.32*u);
    const dt=last ? Math.max(0,Math.min(50,time-last)) : 0;
    drift=reduced.matches ? 0 : drift+(lead-drift)*(1-Math.exp(-dt*.013));
    active.frame(time,dir*slip+drift);
    if(flipAt) {flipCost=Math.round(performance.now()-flipAt);flipAt=0;}
    if(dir && t<.74) studio?.turns.draw(t/.74);
  }
  function cancel() {
    pressed=lead=0;
    request++;
    if(requested) {discard(requested);requested=null;}
    if (pending) {
      recycle(pending.view);pending.resolve(null);pending=null;
    }
  }
  return {
    cancel,keep,prime,
    press(direction) {
      if(!active||paused||reduced.matches)return;
      interactionUntil=performance.now()+85;
      pressed=direction;
      lead=-direction*.075;
    },
    releasePress(){pressed=lead=0;},
    interact(flip=true) {
      snapshot=null;
      if(measure && flip)flipAt=performance.now();
      interactionUntil=performance.now()+390;
    },
    anticipate(direction) {lead=-direction*.16;},
    ready(id) {return !!staged.get(id)?.view || owners.get(spare)?.id===id;},
    art(id) {return owners.get(staged.get(id)?.view);},
    pause(state) {paused=state;resetMeter();if(!paused)wake();},
    async present(assets,direction,timestamp,readOpen=()=>false) {
      if(disposed) return null;
      const intent=lead;
      cancel();
      lead=intent;
      const token=request;
      const cancelled=()=>disposed || token!==request;
      const cached=staged.get(assets.id);
      const source=!active?'initial':cached?.view?'warm':cached?'preparing':'cold';
      const job=cached||build(assets,false);
      staged.delete(assets.id);
      job.background=false;
      requested=job;
      let view;
      try {view=await job.promise;}
      finally {if(requested===job) requested=null;}
      if(cancelled() || !view) return null;
      return new Promise(resolve=>{
        pending={view,dir:direction,timestamp,resolve,source,readOpen};
        wake();
      });
    },
    dispose() {
      if(disposed) return;
      disposed=true;
      cancel();
      keep([]);
      snapshot=null;
      flush();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('resize',resize);
      observer?.disconnect();
      retire(active);
      studio?.dispose();
      samples=[];
    }
  };
}
