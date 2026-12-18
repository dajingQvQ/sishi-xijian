import {place,printFace,bowCut} from './cuts.js?v=40';
import { loadCardFonts } from './slotText.js?v=40';

// Public links can point at either the album or an individual chapter.
// Resolve every art URL against that chapter, once, independent of the URL bar.
const revision = new URL(import.meta.url).search;
export function folderFor(id) {
  if (!/^card-(0[1-9]|1[0-4])$/.test(id)) throw new Error('无效的贺卡编号');
  return new URL('../' + id + '/',import.meta.url);
}
async function json(url) {
  const response=await fetch(url,{cache:'no-store'});
  if (!response.ok) throw new Error(url+' HTTP '+response.status);
  return response.json();
}

async function unpack(folder,background) {
  const url=new URL('art/press.bin'+revision,folder);
  const res=await fetch(url,{priority:background?'low':'high'});
  if(!res.ok) throw new Error('装帧文件 HTTP '+res.status);
  const data=await res.arrayBuffer();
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

async function prepare(folder, background, onMetadata) {
  const path = name => folder ? new URL(name,folder).href : name;
  const [card,packed]=await Promise.all([
    json(path('./card.json')).then(card=>{onMetadata?.(card);return card;}),
    folder ? unpack(folder,background).catch(()=>null) : null
  ]);
  const [layout,manifest]=packed ? [packed.layout,packed.manifest] :
    await Promise.all([json(path('./art/layout.json')),json(path('./art/baked/manifest.json'))]);
  for (const key of ['title','greeting','message','signature']) {
    if(typeof card[key]!=='string') throw new Error('缺少贺卡文字 '+key);
  }
  const ready=packed?.print===JSON.stringify(card);
  const fonts=ready?null:loadCardFonts(card);
  const entries=new Map(manifest.entries.map(entry=>[entry.name,entry]));
  const cache=new Map();
  function image(name) {
    if (cache.has(name)) return cache.get(name);
    if (packed) {
      const task=decode(new Blob([packed.part(name)],{type:'image/webp'}),name);
      cache.set(name,task);
      return task;
    }
    cache.set(name,new Promise((resolve,reject)=>{
      const img=new Image();
      img.decoding='async';
      if (background) img.fetchPriority='low';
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
  ]);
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

export function assetShelf() {
  // Keep at most three sets of decoded art. The album owns any GPU resources.
  const cache=new Map();
  function drop(id) {
    const entry=cache.get(id);
    cache.delete(id);
    entry?.then(assets=>assets.release(),()=>{});
  }
  function get(id, background=false, onMetadata) {
    if (cache.has(id)) {
      const entry=cache.get(id);
      cache.delete(id); cache.set(id,entry);
      return entry;
    }
    const promise=prepare(folderFor(id),background,onMetadata);
    cache.set(id,promise);
    promise.catch(()=>{if (cache.get(id)===promise) cache.delete(id);});
    if (cache.size>3) drop(cache.keys().next().value);
    return promise;
  }
  return {get,clear:()=>{for(const id of cache.keys())drop(id);},get size(){return cache.size;},
    keep(ids) {
      for(const key of cache.keys()) if (!ids.includes(key)) drop(key);
    }
  };
}

export const localAssets = () => prepare(null,false);
