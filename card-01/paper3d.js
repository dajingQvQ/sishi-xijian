// The same cuts and original layered print can also fold along a CSS 3D
// hinge. No second GL context, external images or screen captures.
import {cut,angleFor} from './cuts.js?v=52';

function silhouette(id,insert=false) {
  const pts=[];
  for(let edge=0;edge<2;edge++)for(let i=0;i<=88;i++){
    const u=edge?1-i/88:i/88;
    pts.push((100*u).toFixed(3)+'% '+(100*cut(id,u,insert)[edge]/1316).toFixed(3)+'%');
  }
  return 'polygon('+pts.join(',')+')';
}
function node(parent,cls,tag='div') {
  const el=document.createElement(tag);
  el.className=cls;
  parent.append(el);
  return el;
}
function within(el,x,y) {
  const b=el.getBoundingClientRect();
  return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
}

// Distances are hundredths of a page width. On a full turn the centre
// clears the paper by more than half the cutout width at both quarter turns.
const reactions={
  spin:[
    {offset:.28,y:-3,z:19,yaw:88},{offset:.47,y:-4,z:17,yaw:180},
    {offset:.65,y:-3,z:19,yaw:272},{offset:.86,y:1,yaw:368},{offset:1,yaw:360}
  ],
  hop:[
    {offset:.32,y:-10,z:13,pitch:-16,yaw:19,roll:-10},
    {offset:.55,y:1,pitch:6,roll:5},{offset:.74,y:-4,z:6,pitch:-9,roll:-3}
  ],
  rise:[
    {offset:.4,y:-10,z:14,pitch:-14,yaw:-18,roll:5,zoom:1.06},
    {offset:.62,y:-8,z:12,pitch:-7,yaw:14,roll:-4},{offset:.88,y:1,pitch:5}
  ],
  sway:[
    {offset:.29,y:-3,z:11,yaw:-28,roll:-16},{offset:.53,y:-2,z:7,yaw:20,roll:11},
    {offset:.73,z:3,yaw:-12,roll:-6},{offset:.88,yaw:5,roll:2}
  ],
  flare:[
    {offset:.33,y:-4,z:14,pitch:-18,yaw:20,roll:-6,zoom:1.13},
    {offset:.61,y:1,z:2,pitch:8,roll:4,zoom:.96},{offset:.8,y:-1,z:4,pitch:-4,zoom:1.03}
  ],
  accent:[
    {offset:.37,y:-6,z:10,pitch:-18,yaw:-23,roll:15},
    {offset:.64,y:1,pitch:9,roll:-7},{offset:.81,y:-2,z:3,roll:3}
  ]
};

function react({stack,cast,face},kind) {
  const poses=[{offset:0},{offset:.09,y:1,z:-3,pitch:6,zoom:.96},...reactions[kind]];
  if(kind!=='spin')poses.push({offset:1});
  const body=[],shade=[];
  const length=n=>'calc(var(--paper-unit) * '+n+')';
  for(const {offset,y=0,z=0,pitch=0,yaw=0,roll=0,zoom=1} of poses){
    const easing=kind==='spin'&&offset>=.28&&offset<.65?'linear':'ease-in-out';
    body.push({offset,easing,transform:
      `translate3d(0,${length(y)},${length(z)}) rotateX(${pitch}deg) rotateY(${yaw}deg) rotateZ(${roll}deg) scale(${zoom})`});
    // The silhouette stays on the leaf. A higher pop-up throws a longer
    // shadow and a sideways turn presents only the edge to the light.
    const span=Math.max(.1,Math.abs(Math.cos(yaw*Math.PI/180)));
    shade.push({offset,easing,transform:
      `translate(${length(z*.17)},${length(y+z*.36)}) rotate(${roll}deg) scale(${span*zoom},${zoom})`});
  }
  const timing={duration:kind==='rise'?1340:1070,delay:kind==='accent'?60:0};
  return [stack.animate(body,timing),cast.animate(shade,timing),
    face.animate([{filter:'brightness(1)'},{filter:kind==='flare'?'brightness(1.25)':'brightness(1.12)',offset:.35},
      {filter:'brightness(1)'}],timing)];
}

export function foldedPaper(stage,assets,reduced,direction=0,startOpen=false) {
  if(!assets?.artBlob||!stage.insertBefore)return null;
  const {id,layout,itemImages}=assets;
  const mount=document.createElement('div');
  mount.className='paper-view';mount.setAttribute('aria-hidden','true');
  const turn=node(mount,'paper-turn');
  const volume=node(turn,'paper-volume');
  const right=node(volume,'paper-side paper-right');
  const flap=node(volume,'paper-hinge');
  const front=node(flap,'paper-side paper-front');
  const left=node(flap,'paper-side paper-left');
  const srcs=new Map();
  function add(host,cls,key) {
    const el=node(host,cls,'img');
    el.draggable=false;el.alt='';
    if(!srcs.has(key))srcs.set(key,URL.createObjectURL(assets.artBlob(key)));
    el.src=srcs.get(key);
    return el;
  }
  const clip=silhouette(id);
  add(front,'leaf-print',layout.base).style.clipPath=clip;
  add(node(volume,'paper-side paper-back'),'leaf-print','back').style.clipPath=clip;
  add(node(left,'paper-stock'),'leaf-print','left').style.clipPath=clip;
  add(right,'leaf-print','right').style.clipPath=clip;
  add(right,'leaf-sheet','sheet').style.clipPath=silhouette(id,true);
  function relief(cls,{src}) {
    const anchor=node(left,cls);
    const cast=add(anchor,'paper-cast',src);
    const stack=node(node(anchor,'paper-rise'),'paper-stack');
    add(stack,'paper-backing',src);
    add(stack,'paper-edge',src);
    const face=add(stack,'paper-face',src);
    return {stack,cast,face};
  }
  const pop=relief('paper-pop',layout.motifs[0]);
  const accent=relief('paper-accent',layout.motifs[1]);
  const reaction=assets.card?.insideTheme?.reaction;
  let active=[];
  function stopReaction(){
    for(const animation of active)animation.cancel();
    active=[];
  }
  reduced.addEventListener?.('change',stopReaction);
  const ornaments=itemImages.map(({spec},i)=>{
    const {box:[x,y,w]}=spec;
    const el=add(front,'paper-piece',spec.src);
    el.style.left=x/9.4+'%';el.style.top=y/13.16+'%';el.style.width=w/9.4+'%';
    const flying=/^(butterfly|swallow|magpie|rabbit)/.test(spec.id);
    const pendant=/^(lantern|knot|bells|sachet|fan)/.test(spec.id);
    const twig=/^(peach|plum|bamboo|ginkgo|lotus|willow|peony|holly)/.test(spec.id);
    el.style.transformOrigin=pendant?'50% 7%':twig?(x<470?'10% 87%':'90% 87%'):'center';
    el.style.setProperty('--swing',(flying?6:pendant?4:twig?2.8:1.45)+'deg');
    el.style.setProperty('--lift',(flying?11:pendant?1.8:3)+'%');
    el.style.animationDuration=(flying?1.7:2.6+(i%4)*.52)+'s';
    el.style.animationDelay=(-.63*i)+'s';
    if(/^(star|rings|lantern|crest|moon)/.test(spec.id)){
      const light=node(front,'paper-shine','i');
      light.style.left=(x+w*.54)/9.4+'%';light.style.top=(y+w*.28)/13.16+'%';
      light.style.animationDelay=(-.92*i)+'s';
    }
    return el;
  });
  let open=startOpen,rx=0,ry=0,dead=false;
  function layoutBook() {
    const w=stage.clientWidth,h=stage.clientHeight;
    stage.dataset.stacked='false';
    mount.classList.toggle('unfolded',open);
    const width=open?Math.min(w*.471,h*.88/1.4):Math.min(w*.85,h*.88/1.4);
    turn.style.width=width+'px';
    left.style.setProperty('--paper-unit',width*.01+'px');
    turn.style.setProperty('--lean',open?'0deg':angleFor(id)*1.17+'deg');
    stage.querySelector('.writing').tabIndex=-1;
  }
  function orient(x,y) {
    turn.style.setProperty('--rx',x+'rad');
    turn.style.setProperty('--ry',y+'rad');
  }
  function respond(el) {
    if(!reduced.matches)el.animate([
      {scale:'1',rotate:'0deg'},{scale:'1.21',rotate:'-6deg',offset:.28},
      {scale:'.96',rotate:'3deg',offset:.65},{scale:'1',rotate:'0deg'}],
      {duration:790,easing:'ease-out'});
    return true;
  }
  stage.insertBefore(mount,stage.querySelector('#letter'));
  layoutBook();
  const observer=new ResizeObserver(layoutBook);observer.observe(stage);
  if(direction&&!reduced.matches)mount.animate([
    {opacity:0,translate:direction*15+'% 0',scale:'.92'},
    {opacity:1,translate:'0 0',scale:'1'}],{duration:490,easing:'cubic-bezier(.21,.8,.2,1)'});
  const scene={
    css3d:true,
    dispose(){
      if(dead)return;dead=true;observer.disconnect();mount.remove();
      reduced.removeEventListener?.('change',stopReaction);
      stopReaction();
      for(const url of srcs.values())URL.revokeObjectURL(url);
      srcs.clear();
    },
    setOpen(value){open=value;if(!open)stopReaction();scene.recenter();layoutBook();},
    getOrbit(){return {x:rx,y:ry};},
    setOrbit(x,y){
      const maxY=open?1.22:Math.PI;
      rx=Math.max(-.5,Math.min(.5,x));ry=Math.max(-maxY,Math.min(maxY,y));
      turn.classList.add('moving');orient(rx,ry);
    },
    isTurned(){return Math.abs(rx)+Math.abs(ry)>.02;},
    recenter(){rx=ry=0;turn.classList.remove('moving');orient(0,0);},
    releaseOrbit(){turn.classList.remove('moving');},
    setPointer(x,y,over){
      if(reduced.matches||open||scene.isTurned()||turn.classList.contains('moving'))return;
      if(!over){orient(0,0);return;}
      const b=stage.getBoundingClientRect();
      orient(-.12*((y-b.top)/b.height-.5),.28*((x-b.left)/b.width-.5));
    },
    hitCard(x,y){
      const b=front.getBoundingClientRect(),[a,z]=cut(id,(x-b.left)/b.width);
      const t=(y-b.top)/b.height*1316;
      return within(front,x,y)&&t>=a&&t<=z;
    },
    tapCutout(x,y){
      const el=ornaments.findLast(item=>within(item,x,y));
      return !!el&&respond(el);
    },
    surprise(){
      if(!open||dead)return false;
      stopReaction();
      if(!reduced.matches){
        active=[...react(pop,reactions[reaction]?reaction:'flare'),...react(accent,'accent')];
      }
      return true;
    },
    tapInside(x,y){
      return open&&(within(left,x,y)||within(pop.face,x,y)||within(accent.face,x,y))&&scene.surprise();
    },
    hitLetter(x,y){return open&&within(right,x,y);}
  };
  return scene;
}
