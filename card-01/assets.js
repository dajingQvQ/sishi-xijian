import {place,printFace,bowCut} from './cuts.js?v=43';
import { loadCardFonts } from './slotText.js?v=43';

// Public links can point at either the album or an individual chapter.
// Resolve every art URL against that chapter, once, independent of the URL bar.
const revision = new URL(import.meta.url).search;
export function folderFor(id) {
  if (!/^card-(0[1-9]|1[0-4])$/.test(id)) throw new Error('无效的贺卡编号');
  return new URL('../' + id + '/',import.meta.url);
}
// Include body transfer in the timeout. Retry a broken network connection
// once, but never restart a request superseded by a more recent tap.
async function fetchCardFile(url,options,read) {
  const {signal}=options;
  for(let attempt=0;attempt<2;attempt++) {
    const request=new AbortController();
    const abort=()=>request.abort();
    signal.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,12000);
    try {
      const res=await fetch(url,{...options,signal:request.signal,cache:attempt?'reload':'default'});
      if(!res.ok)throw Object.assign(new Error(url+' HTTP '+res.status),{status:res.status});
      return await read(res);
    } catch(error) {
      if(signal.aborted||attempt||error.status===404)throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort',abort);
    }
  }
}
async function json(url) {
  const response=await fetch(url+revision);
  if (!response.ok) throw new Error(url+' HTTP '+response.status);
  return response.json();
}

async function unpack(folder,options,artRevision) {
  const url=new URL('art/press.bin'+artRevision,folder);
  const data=await fetchCardFile(url,options,res=>res.arrayBuffer());
  const size=new DataView(data).getUint32(0,true);
  if(size>data.byteLength-4) throw new Error('贺卡文件不完整');
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  if(info.format!==1 || info.id!==info.manifest.card || !folder.pathname.endsWith('/'+info.id+'/')) {
    throw new Error('页码不匹配');
  }
  const part=name=>{
    const [start,length]=info.table[name];
    return new Uint8Array(data,4+size+start,length);
  };
  return {...info,part};
}

async function decode(blob,name) {
  if (typeof createImageBitmap==='function') {
    try {
      const opt={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'};
      // An open page occupies under half of a phone's width. Decode the
      // inserts at twice their displayed density, keeping portraits intact.
      if(matchMedia('(max-width: 620px)').matches && (name==='left'||name==='sheet')){
        opt.resizeWidth=name==='sheet'?720:660;
        opt.resizeHeight=name==='sheet'?1043:924;
        opt.resizeQuality='high';
      }
      return await createImageBitmap(blob,opt);
    } catch { /* Older mobile WebKit may not support these options. */ }
  }
  const objectURL=URL.createObjectURL(blob);
  try {
    const image=new Image();
    image.src=objectURL;
    await image.decode();
    return image;
  } finally {URL.revokeObjectURL(objectURL);}
}

// Start a bounded number of decodes. Rapid taps can then cancel a job before
// it has submitted an entire card's bitmaps to the browser's decoder pool.
function decoder(job) {
  const queue=[];
  let active=0;
  job.promote=drain;
  function drain() {
    while(queue.length && active<(job.background?2:6)){
      const {name,packed,resolve,reject}=queue.shift();
      if(job.cancelled){reject(new Error('已切换贺卡'));continue;}
      active++;
      Promise.resolve().then(()=>decode(new Blob([packed.part(name)],{type:'image/webp'}),name))
        .then(resolve,reject).finally(()=>{active--;drain();});
    }
  }
  return (packed,name)=>new Promise((resolve,reject)=>{
    queue.push({packed,name,resolve,reject});
    drain();
  });
}

async function prepare(folder, job, onMetadata, transfer) {
  const path = name => folder ? new URL(name,folder).href : name;
  const [card,packed]=transfer ? await transfer : [await json(path('./card.json')),null];
  if(job.cancelled)throw new Error('已切换贺卡');
  onMetadata?.(card);
  // The glow's adjusted coordinates belong to this decode, not the archive.
  const [layout,manifest]=packed ? [{...packed.layout},packed.manifest] :
    await Promise.all([json(path('./art/layout.json')),json(path('./art/baked/manifest.json'))]);
  if(job.cancelled)throw new Error('已切换贺卡');
  if(layout.glow)layout.glow={...layout.glow,at:[...layout.glow.at]};
  for (const key of ['title','greeting','message','signature']) {
    if(typeof card[key]!=='string') throw new Error('缺少贺卡文字 '+key);
  }
  const ready=packed?.print===JSON.stringify(card);
  const fonts=ready?null:loadCardFonts(card);
  const entries=new Map(manifest.entries.map(entry=>[entry.name,entry]));
  const cache=new Map();
  const decodeImage=decoder(job);
  function image(name) {
    if (cache.has(name)) return cache.get(name);
    if (packed) {
      const task=decodeImage(packed,name);
      cache.set(name,task);
      return task;
    }
    cache.set(name,new Promise((resolve,reject)=>{
      const img=new Image();
      img.decoding='async';
      if (job.background) img.fetchPriority='low';
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(new Error('无法读取 '+path(name)));
      img.src=path(name)+revision;
    }).then(async img => {
      if (img.decode) await img.decode();
      return img;
    }));
    return cache.get(name);
  }
  async function relief(name) {
    const entry=entries.get(name);
    if (!entry) throw new Error('缺少纸纹 '+name);
    const [normal,surface]=await Promise.all([
      image('./art/baked/'+entry.normal),image('./art/baked/'+entry.surface)
    ]);
    return {normal,surface};
  }
  const [baseImg,coverReliefImgs,itemImages,motifImg,backMotifImg,prints] = await Promise.all([
    image(layout.base),relief('base'),
    Promise.all(layout.items.map(async spec=>{
      const [original,reliefImgs]=await Promise.all([image(spec.src),relief('layer-'+spec.id)]);
      const img=!packed&&spec.id==='gift-br'?bowCut(original):original;
      return {spec:place(manifest.card,spec,img),img,reliefImgs,mask:packed?.part('mask/'+spec.id).slice()};
    })),
    image(layout.motifs[0].src), image(layout.motifs[1].src),
    ready?Promise.all(['left','right','sheet','back'].map(image)):null,fonts
  ]).catch(error=>{
    job.cancelled=true;
    for(const task of cache.values())task.then(img=>img.close?.(),()=>{});
    throw error;
  });
  const id=manifest.card;
  const face=packed?.trimmed ? baseImg : printFace(baseImg,id);
  if(!packed?.trimmed)for(const key of ['normal','surface'])coverReliefImgs[key]=printFace(coverReliefImgs[key],id,key);
  const glow=layout.glow;
  if(glow){
    const [gx,gy]=glow.at;
    const j=layout.items.findIndex(it=>gx>it.box[0]&&gx<it.box[0]+it.box[2]&&Math.abs(gy-it.box[1])<it.box[2]);
    if(j>=0){
      const [x,y,w]=layout.items[j].box,[nx,ny,nw]=itemImages[j].spec.box;
      glow.at=[nx+(gx-x)*nw/w,ny+(gy-y)*nw/w];
    }
  }
  // The shelf and each built scene own separate references. Release native
  // bitmaps as soon as both have let go, even during rapid cancelled swaps.
  const pictures=await Promise.all(cache.values());
  let owners=1;
  function retain(){if(!owners)throw new Error('已释放的纸张');owners++;}
  function release(){
    if(--owners!==0)return;
    for(const img of pictures)img.close?.();
    pictures.length=0;
  }
  const artBlob=ready?name=>new Blob([packed.part(name)],{type:'image/webp'}):null;
  return {id,card,layout,baseImg:face,coverReliefImgs,itemImages,motifImg,backMotifImg,prints,retain,release,artBlob};
}

export function assetShelf({bound=false,artRevision=revision,reuse,ahead=false}={}) {
  // One active set, both neighbours, and optionally a second in the lead direction.
  const limit=ahead?4:3;
  const cache=new Map();
  // Only the 14 validated ids can enter this map (~22 MB total). Settled
  // transfers contain compressed bytes only, never bitmaps or GPU objects.
  const transfers=new Map();
  function transfer(id,background) {
    const folder=folderFor(id);
    if(transfers.has(id))return transfers.get(id).promise;
    const controller=new AbortController();
    const options={priority:background?'low':'high',signal:controller.signal};
    const entry={controller};
    transfers.set(id,entry);
    const forget=()=>{if(transfers.get(id)===entry)transfers.delete(id);};
    // Published pages already contain the exact text in the archive header.
    // Local edits to card.json still take precedence on the development server.
    const metadata=()=>fetchCardFile(new URL('card.json'+revision,folder),options,res=>res.json());
    const archive=unpack(folder,options,artRevision).catch(error=>{
      if(controller.signal.aborted||error.status!==404||bound)throw error;
      return null;
    });
    const pair=bound ? archive.then(async pack=>[pack.print?JSON.parse(pack.print):await metadata(),pack])
                     : Promise.all([metadata(),archive]);
    entry.promise=pair.then(result=>{
      entry.controller=null;
      if(!result[1])forget();
      return result;
    },error=>{
      controller.abort();forget();throw error;
    });
    return entry.promise;
  }
  async function prefetch(id) {
    if(document.hidden||navigator.connection?.saveData)return false;
    try {return !!(await transfer(id,true))[1];}
    catch {return false;}
  }
  function drop(id) {
    const entry=cache.get(id);
    if(!entry)return;
    cache.delete(id);
    entry.cancelled=true;
    entry.promise.then(assets=>assets.release(),()=>{});
    const tx=transfers.get(id);
    if(tx?.controller){transfers.delete(id);tx.controller.abort();}
  }
  let selected;
  function get(id, background=false, onMetadata) {
    if(!background) {
      if(selected!==id && cache.get(selected)?.loading)drop(selected);
      selected=id;
    }
    if (cache.has(id)) {
      const entry=cache.get(id);
      if(!background){entry.background=false;entry.promote?.();}
      cache.delete(id); cache.set(id,entry);
      return entry.promise;
    }
    const job={background,loading:true,cancelled:false};
    const art=reuse?.(id);
    if(art) {
      art.retain();
      job.promise=Promise.resolve(art);
    } else job.promise=prepare(folderFor(id),job,onMetadata,transfer(id,background));
    cache.set(id,job);
    job.promise.then(()=>{job.loading=false;},()=>{
      if(cache.get(id)===job)cache.delete(id);
    });
    if (cache.size>limit) drop(cache.keys().next().value);
    return job.promise;
  }
  return {get,prefetch,clear(){
      for(const id of cache.keys())drop(id);
      for(const entry of transfers.values())entry.controller?.abort();
      transfers.clear();
    },get size(){return cache.size;},
    keep(ids) {
      for(const key of cache.keys()) if (!ids.includes(key)) drop(key);
    }
  };
}

export const localAssets = () => prepare(null,{background:false});
