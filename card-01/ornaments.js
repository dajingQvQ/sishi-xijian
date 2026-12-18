/**
 * Articulate cut paper, in the coordinate system of each of the 104 cutouts.
 * x/y are local across/down the artwork. Movement is applied to real shared
 * face/backing vertices before page curl. Photographs never enter this rig.
 */
import * as THREE from './vendor/three.module.min.js';
import { layerZ } from './layout.js';

const {sin, cos, abs, max, min, exp, PI} = Math;
const sat = x => max(0, min(1, x));
function ramp(lo, hi, x) {
  const t = sat((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
const kindTable = {
  'pendant': ['lantern','lanterns','knot','sachet','bells','fan'],
  'twig': ['peach','plum','osmanthus','ginkgo','maple','bamboo','willow','persimmon','holly'],
  'bloom': ['peony','lotus','chrys'],
  'flight': ['swallow','magpie'], 'wing': ['butterfly'],
  'foil': ['rings','crest','star','snow','fullmoon'],
  'air': ['cloud','skylantern'], 'tie': ['ribbon'],
  'warm': ['teacup','stove','tangyuan'],
  'moon': ['moon'], 'hop': ['rabbit'], 'hinge': ['umbrella','gift','zongzi']
};
const families = new Map(Object.entries(kindTable).flatMap(([key, names]) => names.map(name => [name, key])));

// CPU-readable alpha only for tiny hit masks, built once, never read from WebGL.
function cutMask(image) {
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const ctx = c.getContext('2d', {willReadFrequently:true});
  if(typeof ImageBitmap!=='undefined' && image instanceof ImageBitmap) {
    ctx.translate(0,40);ctx.scale(1,-1);
  }
  ctx.drawImage(image,0,0,40,40);
  const data=ctx.getImageData(0,0,40,40).data;
  const pixels=new Uint8Array(1600);
  for(let i=0;i<1600;i++) pixels[i]=data[i*4+3];
  return pixels;
}

export function rigCutout(item, f, order, popup=false) {
  const {id, lift, box} = item.spec;
  const type = id.split('-')[0];
  const kind = families.get(type) || 'hinge';
  const flying = kind === 'flight' || kind === 'wing';
  const nx = popup ? 26 : flying ? 18 : kind === 'tie' ? 20 : 12;
  const ny = popup ? 26 : flying || kind === 'pendant' ? 14 : kind === 'tie' ? 5 : 10;
  const geo = new THREE.PlaneGeometry(f.w, f.h, nx, ny);
  const z0 = popup ? 0 : layerZ(lift);
  geo.translate(f.cx, f.cy, z0);
  const p = geo.attributes.position, n = geo.attributes.normal;
  p.setUsage(THREE.DynamicDrawUsage); n.setUsage(THREE.DynamicDrawUsage);
  const base = p.array.slice(), count = p.count;
  const mask = item.mask || cutMask(item.img);
  // Rounded relief: the centre is higher than the cut edges. Attenuating
  // the dome near transparent areas also rounds each small leaf or petal.
  if(popup){
    for(let i=0;i<count;i++){
      const u=(i%(nx+1))/nx,v=Math.floor(i/(nx+1))/ny;
      const x=Math.round(u*39),y=Math.round(v*39);
      let solid=0;
      for(let j=max(0,y-2);j<=min(39,y+2);j++)
        for(let k=max(0,x-2);k<=min(39,x+2);k++)solid+=mask[j*40+k];
      const z=.078*sin(PI*u)*sin(PI*v)+.034*solid/(25*255);
      p.array[3*i+2]=base[3*i+2]=z*min(f.w,f.h);
    }
    normals();
  }
  const phase = (order * 2.39996 + box[0] * .013 + box[1] * .0037) % (2 * PI);
  const mirror = /-\w*r$/.test(id);
  const sign = mirror ? -1 : 1, wide = type === 'lanterns';
  const wingAxis = kind === 'wing' ? .5 : .52;
  let ax = .5, ay = .5;
  if (kind === 'pendant') ay = type === 'fan' ? .62 : .055;
  if (kind === 'twig') {
    // The flowers are handed. The spring-rain sprig faces the opposite way.
    ax = (mirror && !(type === 'peach' && box[0] === 635)) || id === 'ginkgo-b' ? .9 : .1;
    ay = .94;
    if (type === 'willow') ay = .045;
    if (type === 'bamboo' || type === 'holly') ax = .45;
    if (type === 'maple' || type === 'persimmon') {ax=.9; ay=.085;}
  }
  if (kind === 'bloom') ay = .84;
  if (kind === 'hinge') { ay = .91; ax = type === 'umbrella' ? .2 : .5; }

  // Four continuous weight fields per vertex. Distal feathers, tassels and
  // stem tips follow their parent with a different phase and displacement.
  const a = new Float32Array(count), b = new Float32Array(count);
  const c = new Float32Array(count), d = new Float32Array(count);
  for (let i=0;i<count;i++) {
    const u = (i%(nx+1))/nx, v = Math.floor(i/(nx+1))/ny;
    const x=u-ax, y=ay-v;
    switch (kind) {
      case 'wing': {
        const span = max(0,abs(u-wingAxis)-.048);
        a[i] = Math.sign(x)*span;
        b[i] = span; c[i] = span*(v-.54); break;
      }
      case 'flight': {
        // Each bird has a different silhouette. Mask out the head, forked
        // tail and body so one can see the downstroke and trailing feathers.
        const line = type === 'magpie' ? (mirror ? .29 + .64*u : .93 - .56*u)
          : mirror ? .40 + .54*(u-.25) : .50 + .13*(u-.55);
        const side = line - v;
        // Use distance from the body as the lever arm of each wing. A
        // fixed displacement across the feather mask folds the triangles
        // near the shoulder inside out at the bottom of a downstroke.
        let upper = max(0,side-.049)*ramp(.035,.115,side);
        let lower = max(0,-side-.049)*ramp(.035,.115,-side);
        if (type === 'swallow' && !mirror) {
          upper *= ramp(.29,.49,u); lower *= ramp(.15,.32,u);
        } else if (type === 'swallow') {
          upper *= ramp(.05,.24,u);
          lower = 0;
        } else if (mirror) {
          upper *= ramp(.35,.6,u);
          lower *= 1-ramp(.44,.67,u);
        } else {
          upper *= 1-ramp(.56,.89,u); lower=0;
        }
        a[i] = upper; b[i] = lower;
        c[i] = (type === 'magpie' && !mirror) ? ramp(.63,.95,v)*(1-u)
          : mirror ? ramp(.58,1,u)*ramp(.61,.92,v) : 1-ramp(.04,.4,u);
        d[i] = upper*(u-.5);
        break;
      }
      case 'twig':
        a[i]=min(1.18,Math.hypot(x,y))**1.65;
        b[i]=a[i]*cos(u*8+v*2); c[i]=a[i]*sin(u*5-v*4); break;
      case 'bloom':
        a[i] = ramp(.07,.62,Math.hypot(x,v-.58));
        b[i] = x*a[i]; c[i] = (.58-v)*a[i]; d[i] = ramp(.62,.07,v); break;
      case 'pendant':
        a[i]=ramp(type==='bells'?.29:.61,1,v);
        b[i]=wide || type==='bells' ? (ramp(.42,.58,u)-.5)*2 : 0;
        c[i]=v*b[i]; d[i]=ramp(.06,.95,v); break;
      case 'tie':
        a[i]=ramp(.235,.46,abs(x)); b[i]=x>0?1:-1;
        c[i]=sin(x*PI*1.7); break;
      case 'warm':
        a[i]=type==='stove' ? ramp(.24,.015,Math.hypot(x,v-.70)) : ramp(.34,.03,v);
        b[i]=a[i]*sin(u*13); break;
      case 'hop':
        a[i]=ramp(.35,0,v)*ramp(.77,.44,u);
        b[i]=ramp(.65,.92,v)*(u-.5); break;
      case 'moon':
        a[i]=ramp(.54,.89,v); b[i]=a[i]*(u-.5); break;
      case 'hinge':
        a[i]=type==='gift' ? ramp(.2,.025,abs(u-.52))*ramp(.58,.19,v) :
          type==='zongzi' ? ramp(.52,.98,v)*ramp(.19,.02,abs(x+.07)) : ramp(.82,.21,v);
        break;
    }
  }

  let bounce = 0, velocity = 0, focus = 0, dirty = false;
  function normals() {
    const stride = (nx+1)*3;
    // Central differences on the regular grid preserve creases without
    // allocating adjacency lists or running computeVertexNormals every frame.
    const pos=p.array, nor=n.array;
    for(let row=0;row<=ny;row++){
      for(let col=0;col<=nx;col++){
        const k=row*stride+col*3;
        const l=col?k-3:k,r=col<nx?k+3:k,t=row?k-stride:k,bt=row<ny?k+stride:k;
        const ux=pos[r]-pos[l],uy=pos[r+1]-pos[l+1],uz=pos[r+2]-pos[l+2];
        const vx=pos[t]-pos[bt],vy=pos[t+1]-pos[bt+1],vz=pos[t+2]-pos[bt+2];
        const xx=uy*vz-uz*vy,yy=uz*vx-ux*vz,zz=ux*vy-uy*vx;
        const scale=1/Math.sqrt(xx*xx+yy*yy+zz*zz+1e-16);
        nor[k]=xx*scale; nor[k+1]=yy*scale; nor[k+2]=zz*scale;
      }
    }
    n.needsUpdate = true;
  }

  const pivotX=f.cx+(ax-.5)*f.w, pivotY=f.cy+(.5-ay)*f.h;
  const speed = .88+.22*(.5+.5*sin(phase*17));
  function pose(time,dt,fade,wind,impulse,spot,glint) {
    if (fade <= 0) {
      bounce=velocity=focus=0;
      p.array.set(base);
      n.array.fill(0);
      for(let i=2;i<n.array.length;i+=3) n.array[i]=1;
      p.needsUpdate = n.needsUpdate = true;
      dirty=false;
      return;
    }
    const influence=spot ? sat(1-((spot.x-f.cx)/(f.w*.86+.11))**2-((spot.y-f.cy)/(f.h*.86+.10))**2) : 0;
    focus+=(influence-focus)*(1-exp(-dt*12));
    velocity += (-148*bounce-10.2*velocity)*dt;
    bounce+=velocity*dt;
    const t=time*speed, w=sin(1.72*t+phase)+.37*sin(2.7*t+.7*phase);
    const q=cos(2.13*t+phase), wave=sin(t*3.1+phase);
    const excitement=focus+.48*impulse;
    const breeze=wind*.68 + impulse*sin(t*10+phase) + bounce*.95;
    const activity=1+excitement*.62;
    let angle=0, sx=1, sy=1, x=0, y=0, z=0;
    let s0=0,s1=0,s2=0;
    switch (kind) {
      case 'pendant':
        angle=(type==='bells' ? .088 : type==='fan' ? .091 : .079)*w*activity+.11*breeze;
        s0=.054*sin(t*2.84+phase-.9)+breeze*.07;
        s1=.032*cos(t*2.38+phase);
        break;
      case 'flight':
      case 'wing': {
        const moth=kind==='wing';
        const beat=sin(t*(moth?11.6:9.5)+phase+sin(2.8*t+phase)*1.5);
        const glide=ramp(-.93,.48,sin(t*1.85+phase));
        const fold=.10+(.42+.5*beat)*(.31+.69*glide)+.22*excitement;
        s0=sat(fold); s1=1-cos(s0*1.08); s2=sin(s0*1.08);
        x=sign*(.056*w+.042*focus);
        y=(moth?.083:.061)*q*activity+.023*beat*glide+.10*bounce+.045*focus;
        angle=sign*(.103*w+.11*breeze);
        z=.017+.01*q;
        break;
      }
      case 'twig':
        angle=(type==='willow'?.078:.048)*w*activity+.072*breeze;
        s0=.025*wave+.032*breeze; s1=.024*cos(2.5*t+phase-1.5);
        s2=.019*sin(3.9*t+phase-.9); break;
      case 'bloom':
        angle=.039*w+.096*breeze;
        s0=.073*q+.10*bounce+.065*focus; s1=.030*wave;
        s2=.016*(1+sin(2*t+phase)); break;
      case 'tie':
        s0=.079*w+.092*breeze; s1=.093*cos(2.8*t+phase);
        s2=.014*sin(2.45*t+phase); break;
      case 'air':
        x=(type==='cloud'?.082:.04)*w+.04*breeze;
        y=(type==='cloud'?.036:.079)*q+.082*bounce;
        angle=.047*w+.069*breeze; break;
      case 'moon':
        angle=.042*w+.064*breeze; y=.031*q;
        s0=.048*sin(2.57*t+phase-.64)+.055*breeze; s1=.069*q; break;
      case 'warm':
        s0=.043*sin(4.5*t+phase);s1=.022*sin(7.2*t+phase);
        angle=.016*w+.05*breeze; y=.011*q+.061*bounce; break;
      case 'hop': {
        const hop=max(0,sin(2.34*t+phase))**4;
        y=.105*hop+.16*bounce; angle=.063*q+.073*breeze;
        s0=.07*wave+.057*breeze; s1=.17*hop; break;
      }
      case 'foil': {
        const star=type==='star', snow=type==='snow';
        // Bounded angles avoid unwinding many revolutions when the hinge
        // attenuates motion, even after the album has sat open for hours.
        angle=star ? .38*w+.39*sin(.78*t+phase) : snow ? .51*sin(.64*t+phase)+.15*w : .045*w;
        angle+=breeze*(star||snow?.38:.116);
        const pulse=star?.12:snow?.043:.022;
        sx=sy=1+pulse*q+.057*bounce+.033*focus;
        y=(star || snow ? .057 : type==='rings'?.026:.009)*wave;
        z=.008*(1+q); break;
      }
      default:
        angle=.054*w+.10*breeze; s0=.05*wave; y=.019*q+.069*bounce;
    }
    const amp=fade*fade*(3-2*fade);
    sx=1+(sx-1)*amp; sy=1+(sy-1)*amp;
    const co=cos(angle*amp),si=sin(angle*amp);
    x=pivotX+x*f.w*amp; y=pivotY+y*f.h*amp;
    z=z0+(z+focus*.031+max(0,bounce)*.057+impulse*.014+.0025*wave)*amp;
    const pos=p.array;
    for(let i=0,k=0;i<count;i++,k+=3) {
      let dx=0, dy=0, dz=0;
      switch(kind) {
        case 'wing':
          dx=-a[i]*s1; dy=c[i]*s0*.39; dz=b[i]*s2*.62; break;
        case 'flight':
          dx=-d[i]*s0*.135; dy=(b[i]-a[i])*.84*s1+c[i]*.045*wave;
          dz=(a[i]*.84+b[i]*.68)*s2*f.h/f.w; break;
        case 'twig':
          dx=s0*a[i]+s1*b[i]; dy=s1*c[i]; dz=.021*a[i]+s2*b[i]; break;
        case 'bloom':
          dx=b[i]*s0+d[i]*s1; dy=c[i]*s0; dz=a[i]*s2; break;
        case 'pendant':
          dx=a[i]*s0*(1+.46*b[i])+s1*c[i]; dy=.013*b[i]*q*d[i];
          dz=.018*d[i]*(1+wave); break;
        case 'tie':
          dy=a[i]*(s0+s1*b[i])+s2*c[i]; dz=.023*a[i]*(1+wave*b[i]); break;
        case 'warm':
          dx=a[i]*s0+b[i]*s1; dy=b[i]*s0; dz=.02*a[i]; break;
        case 'moon': dx=s0*a[i]+s1*b[i]; break;
        case 'hop': dx=s0*a[i]+s1*b[i]; dy=.026*a[i]*w; break;
        case 'hinge': dx=s0*a[i];dy=.028*a[i]*q;dz=.018*a[i]*(1+wave); break;
      }
      const u=(base[k]-pivotX+f.w*dx*amp)*sx;
      const v=(base[k+1]-pivotY+f.h*dy*amp)*sy;
      pos[k]=x+u*co-v*si; pos[k+1]=y+u*si+v*co;
      pos[k+2]=z+dz*f.w*amp+(popup?base[k+2]:0);
    }
    p.needsUpdate = true;
    if (popup || (kind!=='foil' && kind!=='air' && kind!=='moon')) normals();
    if(glint?.visible) {
      const k=glint.userData.vertex;
      glint.position.set(pos[k],pos[k+1],pos[k+2]+.022);
    }
    dirty=true;
  }

  function pin(sprite, onRibbon) {
    // Only catch light on opaque paper. Avoid flashing across inscribed text.
    let u, v;
    for(let i=0;i<24;i++) {
      u=onRibbon ? (.065+Math.random()*.08)+(Math.random()<.5?.79:0) : .09+.82*Math.random();
      v=onRibbon ? .47+Math.random()*.25 : .1+.8*Math.random();
      if(mask[Math.floor(v*40)*40+Math.floor(u*40)]>152) break;
    }
    const k=(Math.round(v*ny)*(nx+1)+Math.round(u*nx))*3;
    sprite.userData.vertex=k;
    sprite.position.set(p.array[k],p.array[k+1],p.array[k+2]+.022);
  }
  function contains(uv) {
    const x=Math.floor(uv.x*39), y=Math.floor((1-uv.y)*39);
    for (let i=max(0,y-2);i<=min(39,y+2);i++) {
      for (let j=max(0,x-2);j<=min(39,x+2);j++) if(mask[40*i+j]>70) return true;
    }
    return false;
  }
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.25;
  return {geo,kind,id,pose,pin,contains, get dirty(){return dirty;},
    kick(force=1){ velocity=min(16,velocity+force*13.5); }};
}
