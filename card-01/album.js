import { createScene, createStudio } from './scene.js?v=42';

// One visible renderer, one active binding and one RAF for the whole book.
// An unfinished load is never allowed to take control after a newer request.
export function createAlbum(canvas,reduced) {
  const studio=createStudio(canvas);
  const {renderer,turns}=studio;
  const host=canvas.parentElement;
  const report=document.querySelector('#performance');
  const measure=new URLSearchParams(location.search).get('perf')==='1';
  if (measure) report.hidden=false;
  let active, pending, request=0, disposed=false, paused=false, raf=0;
  let start=-1, dir=0, last=0, cold=true, needsSize=false;
  let refresh=0, draw=0, version=0, cost=0, samples=[], slow=0, stable=0;
  let skipped=0, drawn=0;
  let source='', maxGap=0;
  let lead=0, drift=0, layoutTime=0;
  const staged=new Map();
  const owners=new WeakMap();
  const compact=matchMedia('(max-width:680px)');
  function retire(view) {
    if(!view||!owners.has(view))return;
    const assets=owners.get(view);
    owners.delete(view);
    try {view.dispose();} finally {assets.release();}
  }
  // Keep the two directions ready. Small-memory devices retain one GPU
  // neighbour, but both compressed files stay hot in the asset shelf.
  const limit=navigator.deviceMemory && navigator.deviceMemory<=2 ? 1 : 2;
  let wanted=[];
  let interactionUntil=0;
  const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let requested=null;
  // Nothing speculative joins the animation loop. Split surface drawing and
  // upload into separate turns, promote an in-flight job on a real selection.
  function build(assets,background) {
    const job={background,cancelled:false};
    job.promise=(async()=>{
      const cancelled=()=>job.cancelled || disposed;
      let sliceStart=performance.now();
      const pause=async()=>{
        if(cancelled()) return;
        // Give a flip its frame budget. A foreground selection can promote
        // its already-running job without waiting for the idle queue.
        while(job.background && !cancelled() && !document.hidden &&
          (performance.now()<interactionUntil || (!paused && active?.isTurning?.()))) {
          await paint();
        }
        if(cancelled())return;
        if(performance.now()-sliceStart<(job.background?2.5:5))return;
        if(job.background && window.requestIdleCallback) {
          await new Promise(resolve=>window.requestIdleCallback(resolve,{timeout:34}));
        } else await new Promise(resolve=>setTimeout(resolve,0));
        sliceStart=performance.now();
      };
      assets.retain();
      let view;
      try {
        if(job.background) await pause();
        if(cancelled()){assets.release();return null;}
        view=await createScene(canvas,assets.card,{
          studio,assets,prepare:true,breathe:active ? pause : null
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
    retire(job.view);
  }
  function keep(ids) {
    wanted=ids;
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
  function resize() {needsSize=true; resetMeter(); wake();}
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
    if(measure) {
      const info=renderer.info;
      report.textContent='WebGL · '+Math.round(samples.length*1000/samples.reduce((sum,t)=>sum+t,0))+
        ' fps · median '+median.toFixed(1)+' / p95 '+p95.toFixed(1)+' ms · >40ms '+skipped+'/'+drawn+
        ' · '+canvas.width+'×'+canvas.height+' · textures '+info.memory.textures+
        ' · meshes '+info.memory.geometries+' · programs '+info.programs.length+
        ' · '+source+' '+version+' ('+cost+' ms) · max '+Math.round(maxGap)+' ms'+
        (active?.activeCutout?' · '+active.activeCutout:'');
    }
    // A single slow flip or resize should never lower image quality. React
    // only to sustained pressure, and never reallocate during a transition.
    slow=median>21 && !transit ? slow+1 : 0;
    stable=median<17.7 && p95<20 && !transit ? stable+1 : 0;
    if((slow>=2 || stable>=5) && !reduced.matches) {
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
      active?.resize();needsSize=false;
      layoutTime=time+180;
    }
    // Reuse the ordinary outgoing frame. Capturing and drawing the new
    // volume on separate repaints avoids two lit scenes on the same frame.
    const capturing=pending && active && !reduced.matches && pending.dir && !pending.captured;
    if(pending && !capturing) {
      const next=pending; pending=null;
      const old=active;
      dir=old?next.dir:0;
      lead=drift=0;
      active=next.view;
      active.activate(next.readOpen());
      start=next.captured || time;
      render(time);
      version++;
      cost=Math.round(performance.now()-next.timestamp);
      source=next.source;
      const oldId=owners.get(old)?.id;
      if(oldId && wanted.includes(oldId) && !staged.has(oldId) && staged.size<limit) {
        // A reversal should cost one activation, not a second scene build.
        staged.set(oldId,{view:old,promise:Promise.resolve(old)});
      } else retire(old);
      next.resolve(active);
      if (cold) {
        layoutTime=time+48;
        refresh=time+620;draw=refresh;cold=false;
      }
    } else if(active) {
      render(time);
      if(capturing) {
        turns.capture(pending.dir);
        pending.captured=time;
      } else if(layoutTime && time>=layoutTime && !reduced.matches && !active.isTurning?.()) {
        turns.prepare();
        layoutTime=0;
      }
    }
    if (active && last>0) meter(time,time-last,time-start<650);
    last=time;
    if(active) wake();
  }
  function render(time) {
    const t=reduced.matches?1:Math.max(0,Math.min(1,(time-start)/520));
    const u=1-t;
    const slip=t===1 ? 0 : (compact.matches?.76:.94)*u*u*(.68+.32*u);
    const dt=last ? Math.max(0,Math.min(50,time-last)) : 0;
    drift=reduced.matches ? 0 : drift+(lead-drift)*(1-Math.exp(-dt*.013));
    active.frame(time,dir*slip+drift);
    if(dir && t<.74) turns.draw(t/.74);
  }
  function cancel() {
    lead=0;
    request++;
    if(requested) {discard(requested);requested=null;}
    if (pending) {
      retire(pending.view);pending.resolve(null);pending=null;
    }
  }
  return {
    cancel,keep,prime,
    interact() {interactionUntil=performance.now()+390;},
    anticipate(direction) {lead=-direction*.16;},
    ready(id) {return !!staged.get(id)?.view;},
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
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('resize',resize);
      observer?.disconnect();
      retire(active);
      studio.dispose();
      samples=[];
    }
  };
}
