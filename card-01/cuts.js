// Millimetre-like drawing units match the 940 x 1316 print. Each pair
// gives the top and bottom cuts of one vertical strip. The same curves
// drive the mesh, front foil, inner sheets, hit areas, shadow and miniatures.
const {sin,cos,PI,sqrt,max,min,abs}=Math;
const sq=x=>x*x;
const arc=u=>1-sqrt(max(0,1-u*u));
const step=(u,l,r)=>{const t=min(1,max(0,(u-l)/(r-l)));return t*t*(3-2*t);};
const petal=(u,k)=>sq(sin(u*k*PI));
const styles=[
  // Double heart, spring arch, blossom, raindrop.
  u=>[u<.49?103*(1-sqrt(max(0,1-sq(1-u/.49)))):268*arc((u-.49)/.51), 185*u**1.32+86*arc(u)],
  u=>[396*arc(u), 87*arc(u)+23*petal(u,3)],
  u=>[186*u*u+102*arc(u)+79*petal(u,2.35),108*u*u+68*arc(u)+46*petal(u,2.8)],
  u=>[80*(1-(1-u)**3)+230*arc(u),294*arc(u)],
  // Bamboo gate, faceted sachet, lotus, star bridge.
  u=>[40*u*u+88*step(u,.47,.76)+130*step(u,.82,1),162*arc(u)],
  u=>[121*max(0,(u-.62)/.38), 210*u+90*max(0,(u-.83)/.17)],
  u=>[198*u**2+60*arc(u)+66*petal(u,2.03),119*u*u+103*arc(u)+25*petal(u,2.35)],
  u=>[105*(1-(1-u)**4)+184*arc(u), 188*u**1.7+87*arc(u)],
  // Full moon, folding fan, winter clouds, cathedral arch.
  u=>[435*arc(u),345*arc(u)],
  u=>[184*arc(u)+23*petal(u,6),178*u**3+74*arc(u)],
  u=>[136*u**2+84*arc(u)+46*petal(u,3.45),122*arc(u)+39*petal(u,3.45)],
  u=>[160*step(u,0,.86)+132*arc(u),157*arc(u)+44*petal(u,1.55)],
  // Auspicious cloud and lantern.
  u=>[87*step(u,.21,.63)+102*step(u,.64,.88)+59*arc(u),112*arc(u)+65*step(u,.49,.87)],
  u=>[66*step(u,.28,.42)+246*arc(u),30*step(u,.35,.55)+132*arc(u)]
];
const tilts=[-1,.86,-.55,.58,-.76,.5,-.68,.86,-.54,.75,-.68,.53,-.86,.7];
const fit=[.927,.945,.92,.958,.965,.947,.943,.916,.934,.948,.965,.938,.905,.952];
export const indexOf=id=>parseInt(id.slice(-2),10)-1;
export const angleFor=id=>tilts[indexOf(id)]||0;
export function cut(id,t,insert=false) {
  const u=min(1,abs(t*2-1));
  const [top,bottom]=styles[indexOf(id || 'card-01')](u);
  const ratio=insert?.72:1;
  return [top*ratio,1316-bottom*ratio];
}
export function trim(geometry,id,insert=false) {
  const {width,height}=geometry.parameters;
  const {position:p,uv}=geometry.attributes;
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)/width+.5;
    const y=p.getY(i)>0?cut(id,t,insert)[0]:cut(id,t,insert)[1];
    p.setY(i,height*(.5-y/1316));
    uv.setY(i,1-y/1316);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
export function path(ctx,id,pad=0,insert=false) {
  const w=940-2*pad, h=1316-2*pad;
  ctx.beginPath();
  for(const s of [0,1])for(let k=0;k<=112;k++) {
    const t=s?1-k/112:k/112;
    const x=pad+w*t,y=pad+h*cut(id,t,insert)[s]/1316;
    if(!s&&!k)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();
}
export function border(ctx,id,color,pad,insert=false) {
  ctx.save();
  ctx.scale(ctx.canvas.width/940,ctx.canvas.height/1316);
  ctx.strokeStyle=color;
  ctx.lineJoin='round';
  for(const [off,lw] of [[0,2.4],[10,1.1]]) {
    path(ctx,id,pad+off,insert);ctx.lineWidth=lw;ctx.stroke();
  }
  ctx.restore();
}
export function artwork(id) {
  const k=fit[indexOf(id)];
  return {k,x:470*(1-k),y:658*(1-k)};
}
export function place(id,spec,img) {
  const {k,x,y}=artwork(id);
  const [u,v,w]=spec.box;
  let left=u*k+x, top=v*k+y;
  const bow=spec.id==='gift-br';
  const width=w*k*(bow?1.32:1),h=width*img.height/img.width;
  if(bow)left-=(width-w*k)*.5;
  const [a,b]=cut(id,(left+width/2)/940);
  // A flying wing or branch can extend slightly past the paper but
  // the centre of the ornament always has a physical anchor.
  if(v<300) {
    const bird=/^(butterfly|swallow|magpie)/.test(spec.id);
    top=max(top,a-h*(bird?.31:.15));
    if(/^(knot|lantern|sachet|bells)/.test(spec.id))top=max(top,a+5);
  }
  if(v>800) {
    const limit=min(b,cut(id,(left+.07*width)/940)[1],cut(id,(left+.93*width)/940)[1]);
    top=min(top,limit-h-31);
  }
  return {...spec,box:[left,top,width]};
}

// Follow the two loops, tails and knot of the original New Year bow.
// Preserve its UVs so the existing foil and relief maps still align.
export function bowCut(image) {
  const out=document.createElement('canvas');
  out.width=image.width;out.height=image.height;
  const c=out.getContext('2d');
  c.scale(out.width/211,out.height/205);
  c.beginPath();
  c.moveTo(93,86);c.bezierCurveTo(74,59,48,41,43,65);
  c.lineTo(38,85);c.bezierCurveTo(32,102,51,115,85,103);
  c.quadraticCurveTo(55,119,34,151);c.lineTo(54,150);c.lineTo(57,169);
  c.quadraticCurveTo(78,129,101,110);c.lineTo(112,110);
  c.quadraticCurveTo(133,129,155,169);c.lineTo(157,150);c.lineTo(177,151);
  c.quadraticCurveTo(158,122,127,103);c.bezierCurveTo(160,115,178,101,173,85);
  c.lineTo(168,65);c.bezierCurveTo(163,41,137,59,118,86);
  c.quadraticCurveTo(114,81,93,86);c.closePath();c.clip();
  c.drawImage(image,0,0,211,205);
  return out;
}

// Extend just the unprinted paper band to the new cut. The portrait and
// its aperture stay at the same aspect ratio, including on the curved faces.
export function printFace(image,id,mode='ink',clip=false) {
  const out=document.createElement('canvas');
  out.width=940;out.height=1316;
  const ctx=out.getContext('2d');
  if(clip){path(ctx,id);ctx.clip();}
  const {x,y,k}=artwork(id);
  ctx.save();
  ctx.translate(x,y);ctx.scale(k,k);
  ctx.imageSmoothingQuality='high';
  if(typeof ImageBitmap!=='undefined' && image instanceof ImageBitmap){
    ctx.translate(0,1316);ctx.scale(1,-1);
  }
  // Reflect narrow strips of unprinted paper at native grain scale. A
  // single stretched sample made long brush marks down the red edges.
  function band(n,m,q) {
    const rows=[[m,n-2*m,m,n-2*m,1]];
    const bleed=m+n*(1-k)/(2*k)+2;
    for(let d=0,dir=1;d<bleed;d+=q,dir=-dir) {
      rows.push([m-d-q,q,1,q,dir],[n-m+d,q,n-q-1,q,dir]);
    }
    return rows;
  }
  const safeEdge=id==='card-01'?84:61;
  const vertical=band(1316,43,16);
  for(const [dx,dw,sx,sw,fx] of band(940,safeEdge,34))for(const [dy,dh,sy,sh,fy] of vertical) {
    ctx.save();
    ctx.translate(dx+(fx<0?dw:0),dy+(fy<0?dh:0));ctx.scale(fx,fy);
    ctx.drawImage(image,sx,sy,sw,sh,-.35,-.35,dw+.70,dh+.70);
    ctx.restore();
  }
  ctx.restore();
  const gold=ctx.createLinearGradient(0,80,851,1257);
  const dark=[1,6,8,9,12,13,14].includes(indexOf(id)+1);
  const colors=dark?['#d09841','#fff4ac','#cc8b34','#ffeac0','#d59e55']:['#b88643','#f7dda1','#b17a38','#ffecb7','#af793b'];
  colors.forEach((v,i)=>gold.addColorStop(i*.25,v));
  if(mode!=='normal')border(ctx,id,mode==='ink'?gold:'#004ddd',16);
  return out;
}
