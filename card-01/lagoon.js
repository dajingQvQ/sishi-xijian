// All coordinates are relative to the swans' shared centre, in the SVG's units.
const {sin,cos,exp,min,max,PI,atan2,hypot}=Math,TAU=PI*2;
const sat=x=>min(1,max(0,x));
const smooth=v=>{const x=sat(v);return x*x*(3-2*x);};
const bell=(x,m,d)=>exp(-(((x-m)/d)**2));
function tile(w,h=w){
  const el=document.createElement('canvas');
  el.width=Math.ceil(w);el.height=Math.ceil(h);
  return el;
}
// Cache source pixels outside the live GPU surface. A graphics-device reset
// during the album's first WebGL frame must not blank the gilding or petals.
const inkContext=el=>el.getContext('2d',{willReadFrequently:true});
function gradient(g,...stops){
  for(const [p,c] of stops)g.addColorStop(p,c);
  return g;
}
function pearl(){
  const el=tile(144),c=inkContext(el);
  c.fillStyle=gradient(c.createRadialGradient(72,72,0,72,72,72),
    [0,'#ffffed'],[.14,'#fff7c7e6'],[.34,'#ffdc8290'],[.64,'#ffc5743b'],[1,'#ffa44a00']);
  c.fillRect(0,0,144,144);
  return el;
}
// Warm wedding-silk shimmer curtain instead of cold cyan/violet bands.
function shaft(){
  const el=tile(48,192),c=inkContext(el);
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,192),
    [0,'#f29b9100'],[.28,'#ee8b8045'],[.58,'#f6bc88a8'],[.76,'#ffe39fdb'],
    [.88,'#fff9d6'],[.94,'#f5a48cbb'],[1,'#e26b6400']);
  c.fillRect(0,0,48,192);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=gradient(c.createLinearGradient(0,0,48,0),
    [0,'#fff0'],[.32,'#ffffff80'],[.52,'#fff'],[.67,'#ffffff80'],[1,'#fff0']);
  c.fillRect(0,0,48,192);
  return el;
}
function petals(){
  const t=tile(96*4,96),c=inkContext(t);
  const colors=[['#fff5ea','#f8bdb0','#d57472'],['#ffe4d6','#eb9894','#c55a6e'],
    ['#fffbe6','#ffd8ae','#df9e5c'],['#ffefe0','#f6a698','#d9646d']];
  for(const [i,[a,b,d]] of colors.entries()){
    c.save();c.translate(i*96+48,48);
    c.beginPath();c.moveTo(-41,18);
    c.bezierCurveTo(-37,-20,-8,-41,20,-27);
    c.quadraticCurveTo(24,-21,21,-18);c.quadraticCurveTo(37,-22,40,-13);
    c.bezierCurveTo(42,9,12,43,-41,18);c.closePath();
    c.fillStyle=gradient(c.createLinearGradient(24,-28,-20,26),[0,a],[.54,b],[1,d]);c.fill();
    c.beginPath();c.moveTo(-41,18);c.quadraticCurveTo(-3,12,28,-15);
    c.quadraticCurveTo(-5,4,-41,18);c.fillStyle='#fff3d4b0';c.fill();
    c.restore();
  }
  return t;
}
// Parametric silk outlines. Values 0..1 follow one lobe, cleft to tip.
function cubic(a,b,c,d,t){
  const u=1-t;
  return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;
}
function contour(u,side){
  const upper=u<.5,p=upper?u*2:2*u-1;
  return upper
    ?[side*cubic(0,157,428,430,p),cubic(-178,-401,-303,-105,p)]
    :[side*cubic(430,432,163,0,p),cubic(-105,81,204,316,p)];
}
function lace(c,offset,bend=0){
  c.beginPath();
  c.moveTo(0,-178+offset*.34);
  c.bezierCurveTo(-157,-401-offset,-428-offset,-303-bend,-430-offset,-105);
  c.bezierCurveTo(-432-offset,81+bend,-163,204+offset,0,316+offset);
  c.bezierCurveTo(163,204+offset,432+offset,81+bend,430+offset,-105);
  c.bezierCurveTo(428+offset,-303-bend,157,-401-offset,0,-178+offset*.34);
  c.closePath();
}
function silk(c){
  // Layer translucent watercolor blush & fine spun-gold filigree threads matching swan linework.
  const ink=gradient(c.createLinearGradient(-290,-310,210,337),
    [0,'#f2aaa6'],[.27,'#e5868a'],[.5,'#f8cfa4'],[.68,'#efa19a'],[1,'#e2838c']);
  const gold=gradient(c.createLinearGradient(-370,-260,385,260),
    [0,'#be843b'],[.13,'#fffbe0'],[.24,'#d9a556'],[.37,'#fff4ca'],[.54,'#c08032'],
    [.68,'#fffbe0'],[.84,'#c6853c'],[1,'#ffebb8']);
  lace(c,0);
  c.fillStyle=gradient(c.createLinearGradient(0,-298,0,308),
    [0,'#f8bab424'],[.36,'#fad0b822'],[.68,'#fff0ca26'],[1,'#f5b0a33b']);
  c.fill();
  c.lineJoin='round';c.lineCap='round';c.strokeStyle=ink;
  for(let i=28;i>0;i--){
    c.lineWidth=i*3.3;c.globalAlpha=.0012+.024*exp(-i*.125);c.stroke();
  }
  for(let i=0;i<10;i++){
    const s=sin(i*21.7),u=cos(i*4.63);
    c.globalAlpha=.028+.036*(.5+s*.5);
    c.lineWidth=1.1+2.2*(1+u);
    c.beginPath();c.moveTo(0,-178+s*4.5);
    c.bezierCurveTo(-162+u*10,-402+s*16,-430-u*9,-305-u*15,-429-8*s,-105);
    c.bezierCurveTo(-431+14*u,83+s*16,-164+u*15,204+5*u,0,315+s*7);
    c.bezierCurveTo(162+s*10,204+5*s,431-16*s,81+u*11,430+u*7,-105);
    c.bezierCurveTo(429+s*14,-306+6*s,158+u*2,-401+s*12,0,-178+s*4.5);
    c.stroke();
  }
  for(const [offset,bend,width,color,alpha] of [
    [-19,5,.85,gold,.60],[-9,3.5,1.15,'#fffef2',.76],[-1.6,.6,2.05,'#fffdf2',.88],
    [.6,0,1.55,gold,.96],[8.5,-3.5,1.05,'#fff6da',.74],[17,6.5,.82,gold,.54]]){
    lace(c,offset,bend);
    c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=alpha;c.stroke();
  }
  c.globalAlpha=1;
}
// Fine, shallow wavelets on warm paper. The water stays still under the wake.
function horizon(c,width,origin,height,unit,random){
  const x=width/2;
  c.save();c.scale(unit,unit);c.translate(x,origin);
  const y=98;
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,310),
    [0,'#efe0bb00'],[.35,'#fffcec90'],[.48,'#e4b79738'],[1,'#ffe7c500']);
  c.fillRect(-x,0,width,310);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let k=0;k<3;k++){
      const level=35+k*20;
      c.beginPath();c.moveTo(x+10,level-98+side*20);
      c.bezierCurveTo(x*.91,level-116-24*side,x*.86,level-36,x*.7,level-46);
      c.bezierCurveTo(x*.5,level-62,x*.48,level+17,x*.14,level+19);
      c.lineTo(x+10,level+38);c.closePath();
      c.fillStyle=gradient(c.createLinearGradient(0,level-145,0,level+25),
        [0,k===1?'#efd1a848':'#e1ad8842'],[1,'#f5d9bb00']);
      c.fill();
      if(k!==1){
        c.strokeStyle=gradient(c.createLinearGradient(x*.28,0,x,0),
          [0,'#c89e6200'],[.83,'#cb985651'],[1,'#c98d4555']);
        c.lineWidth=1.04;
        c.stroke();
      }
      c.translate(0,30);
    }
    c.restore();
  }
  for(let i=0;i<210;i++){
    const px=(random()-.5)*width,py=y+random()**2*207;
    const length=14+random()**3*145;
    c.lineWidth=.8+random()*2;
    c.strokeStyle=i%4?'#ffffef':'#d59b64';
    c.globalAlpha=(1-(py-y)/207)*(.09+random()*.43);
    c.beginPath();c.moveTo(px,py);
    c.quadraticCurveTo(px+length*.5,py+(random()-.5)*6,px+length,py);c.stroke();
  }
  c.restore();
}

export function makeLagoon(c){
  let seed=867311;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const light=pearl(),sheet=petals(),rayTile=shaft();
  let pigment,plane,world,oldT=0,tracks=[],ripples=[];
  const bits=Array.from({length:194},(_,i)=>{
    const side=i%2?1:-1,p=random(),[x,y]=contour(p,side);
    const a=TAU*random();
    return {x,y,p,a,depth:random(),v:random(),drift:random(),phase:random(),r:random(),color:i%4,
      far:cos(a),up:sin(a)};
  });
  // Five gentle floating lotus water-lamps scattered outside the central text lane.
  const lamps=[
    {ux:-.36,y:146,birth:.42,scale:.88,phase:.4},
    {ux:.34,y:168,birth:.78,scale:.95,phase:1.7},
    {ux:-.22,y:212,birth:1.18,scale:1.05,phase:2.9},
    {ux:.24,y:226,birth:1.56,scale:1.0,phase:4.1},
    {ux:-.42,y:238,birth:1.92,scale:.84,phase:5.3}
  ];
  function resize(next){
    const {width,height,origin,unit}=world=next;
    const resolution=min(2.35,max(.8,unit));
    if(!pigment||Math.abs(pigment.width-resolution*1040)>40){
      pigment=tile(1040*resolution,808*resolution);
      const ctx=inkContext(pigment);
      ctx.translate(pigment.width/2,pigment.height/2);
      ctx.scale(resolution,resolution);
      silk(ctx);
    }
    const d=min(unit,1.3,Math.sqrt(1400000/(width*height)));
    plane=tile(width*d,height*d);
    horizon(inkContext(plane),width,origin,height,d,random);
    tracks.length=0;
    ripples.length=0;
  }
  function ripple(x,y,t){
    ripples.push({x,y,start:t});
    if(ripples.length>12)ripples.shift();
  }
  function sun(x,y,r,a){
    if(a<.005)return;
    c.globalAlpha=sat(a);c.drawImage(light,x-r,y-r,r*2,r*2);
  }
  function star(x,y,r,a){
    if(a<.01)return;
    sun(x,y,r*2.3,a*.8);
    c.globalAlpha=sat(a);
    c.fillStyle='#fffde3';c.strokeStyle='#da9a47';c.lineWidth=.82;
    c.beginPath();c.moveTo(x,y-r*1.3);
    c.quadraticCurveTo(x+r*.07,y-r*.08,x+r,y);
    c.quadraticCurveTo(x+r*.07,y+r*.08,x,y+r*1.3);
    c.quadraticCurveTo(x-r*.07,y+r*.08,x-r,y);
    c.quadraticCurveTo(x-r*.07,y-r*.08,x,y-r*1.3);
    c.stroke();c.fill();
  }
  function petal(p,x,y,r,angle,fold,alpha){
    if(alpha<.01)return;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(fold,1);
    c.globalAlpha=sat(alpha);
    c.drawImage(sheet,p.color*96,0,96,96,-r/2,-r/2,r,r);
    c.restore();
  }
  function ellipse(x,y,w,h,a,col,line=1.7){
    if(a<.007)return;
    c.globalAlpha=sat(a);c.strokeStyle=col;c.lineWidth=line;
    c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.stroke();
  }

  // Delicate floating watercolor water-lily lantern ("步步生莲 · 浮水荷花灯").
  function lotusLamp(x,y,size,glow,alpha){
    if(alpha<.015||size<=0)return;
    ellipse(x,y+size*.20,size*1.85,size*.44,alpha*.42,'#d49b4e',1.15);
    ellipse(x,y+size*.20,size*1.25,size*.28,alpha*.55,'#fff9e4',1.25);
    sun(x,y-size*.05,size*2.5,alpha*.42*glow);
    // Thin celadon-sage lotus pad floating on water
    c.save();c.translate(x,y+size*.15);
    c.globalAlpha=sat(alpha*.46);
    c.fillStyle='#bdd1b6';
    c.beginPath();c.ellipse(0,0,size*1.28,size*.28,0,.15,TAU-.15);c.lineTo(0,0);c.closePath();c.fill();
    c.restore();

    c.save();c.translate(x,y);
    // Back & front blooming water-lily petals
    for(const [ang,spread,hScale,op] of [
      [-1.08,.34,.72,.68],[1.08,.34,.72,.68],
      [-.62,.38,.86,.80],[.62,.38,.86,.80],
      [-.24,.40,.96,.90],[.24,.40,.96,.90],
      [0,.42,1.02,.96]
    ]){
      const pw=size*spread,ph=size*hScale;
      c.save();
      c.rotate(ang*.72);
      c.globalAlpha=sat(alpha*op);
      c.beginPath();
      c.moveTo(0,size*.14);
      c.bezierCurveTo(-pw,-ph*.18,-pw*.74,-ph*.80,0,-ph);
      c.bezierCurveTo(pw*.74,-ph*.80,pw,-ph*.18,0,size*.14);
      c.closePath();
      c.fillStyle=gradient(c.createLinearGradient(0,-ph,0,size*.14),
        [0,'#fffaf0'],[.38,'#fbc2b8'],[1,'#d85856']);
      c.fill();
      c.strokeStyle='#ecc07ba8';c.lineWidth=.75;c.stroke();
      c.restore();
    }
    // Warm candle-gold stamen heart
    c.globalAlpha=sat(alpha*.96);
    c.fillStyle='#fff6c4';
    c.beginPath();c.ellipse(0,-size*.10,size*.26*glow,size*.18*glow,0,0,TAU);c.fill();
    c.restore();
  }

  // Five warm imperial wedding-silk ribbons anchored under each swan's wake.
  const hues=['#d84c45','#eb8173','#f2b168','#ffe196','#ee958e'];
  function aurora(t,positions,alpha){
    if(t<=0||t>3.05||alpha<=0)return;
    for(const {x,y,side} of positions){
      const age=t-(side<0?.15:0);
      if(age<=0)continue;
      const clear=smooth((age-1.56)/1.22);
      const fade=smooth(age/.46)*(1-clear)*alpha;
      const edgeX=world.width/2+side*x-139-clear*108;
      if(fade<.003||edgeX<0)continue;
      const phase=age*3.15+side*.78;
      const length=min(958,max(356,edgeX*1.13));
      const rise=-114+side*38+sin(phase)*21-54*clear;
      const wave=46*cos(phase*.67)+side*32;
      c.save();
      c.translate(x-side*(139+clear*108),y+73-35*clear);c.scale(-side,1);
      const limit=min(edgeX+36,length);
      c.save();c.transform(1,0,-.14,1,0,0);
      for(let i=1;i<120;i++){
        const part=i/36,near=part<1,u=near?part:(i-36)/84;
        const xx=near?cubic(0,78,121,222,u):cubic(222,328,length*.75,length+70,u);
        if(xx>limit)break;
        const yy=near?cubic(0,7,rise+19,rise*.62,u):cubic(rise*.62,rise*.2,wave-48,wave-110,u);
        const crest=.5+.5*sin(xx*.031-phase*.82+sin(xx*.016+phase));
        const height=62+88*crest+48*bits[i].depth;
        c.globalAlpha=fade*smooth(xx/108)*smooth((length-xx)/(length*.44))*(.16+.15*bits[i].r);
        const w=14+bits[i].v*17;
        c.drawImage(rayTile,xx+.14*yy-w/2,yy-height*.83,w,height);
      }
      c.restore();
      for(let j=0;j<5;j++){
        const h=hues[j],f=j-2;
        const band=gradient(c.createLinearGradient(0,0,length,0),
          [0,h+'00'],[.11,h+'99'],[.29,h],[.62,h+'cc'],[1,h+'00']);
        const a=10*f+12*sin(phase+j*.94),b=rise+19*f+23*sin(phase*1.12+j*.86),d=wave+24*f+33*sin(phase+j*1.26);
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(78,7+a,121,b+19,222,b*.62);
        c.bezierCurveTo(328,b*.2,length*.75,d-48,length+70,d-110);
        c.strokeStyle=band;
        for(const [size,power] of [[54,.058],[28,.098],[12,.15],[2.8,.22]]){
          c.lineWidth=size;c.globalAlpha=power*fade;c.stroke();
        }
        c.beginPath();c.moveTo(5,0);
        c.bezierCurveTo(78,10+a,121,b+12,222,b*.62-4);
        c.bezierCurveTo(328,b*.2,length*.75,d-54,length+70,d-110);
        c.lineWidth=1.5;c.strokeStyle=j%2?'#fffbe4':band;c.globalAlpha=.76*fade;c.stroke();
      }
      for(let i=0;i<39;i++){
        const p=bits[i+(side>0?35:82)],u=(p.phase+age*.21)%1;
        const xx=79+u*min(length,617);
        if(xx>edgeX+30)continue;
        const yy=rise*(.46+.22*sin(u*6+.3))+p.up*48-17*clear;
        const opacity=fade*sat(4*u)*sat(3*(1-u))*(.65+.35*cos(phase+p.a));
        if(i%4===0)star(xx,yy,4+p.depth*7,opacity);
        else {
          c.globalAlpha=.85*opacity;c.fillStyle=i%2?'#fffcde':hues[i%5];
          c.beginPath();c.ellipse(xx,yy,1.5+p.v,2+p.depth*5,.37,0,TAU);c.fill();
        }
      }
      c.restore();
    }
  }

  // Dancing Cinnabar Red Wedding Ribbon ("千里姻缘一线牵 · 同心盘长结"):
  // Unbroken silk ribbon streaming directly from each swan's breast/neck into a
  // central four-loop Chinese auspicious love knot, then settling at the heart's tip.
  function chineseKnot(x,y,scale,spin,alpha){
    if(alpha<.01)return;
    c.save();c.translate(x,y);c.rotate(spin);c.scale(scale,scale);
    sun(0,0,46,alpha*.38);
    for(const [w,col,op] of [[6.2,'#ef7668',.20],[2.2,'#c4332b',.88],[.95,'#fff0b8',.90]]){
      c.lineWidth=w;c.strokeStyle=col;c.globalAlpha=sat(alpha*op);
      // Central diamond lattice + four auspicious ruyi clover loops
      c.beginPath();
      c.moveTo(0,-11);c.lineTo(11,0);c.lineTo(0,11);c.lineTo(-11,0);c.closePath();
      c.stroke();
      for(let m=0;m<4;m++){
        c.save();c.rotate(m*PI*.5);
        c.beginPath();
        c.moveTo(-6,-5);
        c.bezierCurveTo(-15,-22,15,-22,6,-5);
        c.stroke();
        c.restore();
      }
      // Two delicate silk tassel tails
      for(const s of [-1,1]){
        c.beginPath();
        c.moveTo(s*3,10);
        c.quadraticCurveTo(s*9,22,s*13,31);
        c.stroke();
      }
    }
    star(0,0,5.2,alpha*.92);
    c.restore();
  }

  function redThread(t,fly,positions,alpha){
    if(alpha<=0||t<.14)return;
    const ribbonFade=smooth((t-.14)/.34)*(1-smooth((t-2.12)/.46))*alpha;
    if(ribbonFade>.008 && positions?.length===2){
      const reach=smooth((t-.16)/1.08);
      const meetY=-52+8*sin(t*2.8);
      c.save();c.lineCap='round';c.lineJoin='round';
      for(const pos of positions){
        // Anchor directly near each swan's forward chest/neck curve so the silk visibly connects them!
        const sx=pos.x+pos.side*18,sy=pos.y-46;
        const tx=sx*(1-reach),ty=sy*(1-reach)+meetY*reach;
        const steps=28;
        for(const [width,col,op,goldShift] of [
          [6.8,'#eb665b',.17,0],
          [2.2,'#c8362d',.82,0],
          [.95,'#ffe8a4',.84,1]
        ]){
          c.beginPath();
          for(let k=0;k<=steps;k++){
            const u=k/steps;
            const env=sin(u*PI);
            const wave=sin(u*6.8-t*6.4+pos.side*.8)*(16-6*reach)*env
              +cos(u*3.7-t*4.0)*(8-3*reach)*env
              +(goldShift?3.4*sin(u*10-t*7.2)*env:0);
            const px=sx+(tx-sx)*u;
            const py=sy+(ty-sy)*u-18*env+wave;
            if(k===0)c.moveTo(px,py);else c.lineTo(px,py);
          }
          c.lineWidth=width;c.strokeStyle=col;c.globalAlpha=sat(ribbonFade*op);c.stroke();
        }
        if(reach<.95){
          star(tx,ty,4.4+1.6*sin(t*8+pos.side),ribbonFade*.88);
        }
      }
      // Woven Chinese auspicious Pan-Chang Love Knot ("同心如意结") uniting the two silk threads!
      const knotA=smooth((t-1.14)/.34)*(1-smooth((t-2.08)/.44))*alpha;
      if(knotA>.01){
        const grow=.82+.32*smooth((t-1.14)/.85);
        chineseKnot(0,meetY,grow,.08*sin(t*3.2),knotA);
      }
      c.restore();
    }

    // Dainty resting cinnabar-and-gold Chinese love-knot pendant at the heart's lower tip once formed.
    const bowA=smooth((t-2.46)/.44)*(fly>=0?1-smooth(fly/.42):1)*alpha;
    if(bowA>.01){
      chineseKnot(0,316*world.stretch+18,.82,sin(t*2.1)*.04,bowA*.88);
    }
  }

  // Hand-painted gongbi auspicious spring swallows ("双喜春燕 · 衔花引路"):
  // Keep horizontal orientation upright with natural ±24° pitch banking and crisp crescent wings + scissor tail.
  function paintSwallow(x,y,vx,vy,flap,scale,carryPetal,alpha){
    if(alpha<.015)return;
    const dir=vx>=0?1:-1;
    const pitch=max(-.42,min(.42,atan2(vy,Math.abs(vx)+60)));
    c.save();
    c.translate(x,y);
    c.scale(dir*scale,scale);
    c.rotate(pitch);
    sun(0,0,32,alpha*.26);

    // Far crescent sickle wing
    const farY=-18-13*flap;
    c.globalAlpha=sat(alpha*.72);
    c.fillStyle=gradient(c.createLinearGradient(5,-2,-20,farY),[0,'#f9e1d4'],[.52,'#d96a5d'],[1,'#962f26']);
    c.beginPath();
    c.moveTo(7,-2);
    c.bezierCurveTo(2,farY*.55,-10,farY,-26,farY*.92);
    c.quadraticCurveTo(-14,farY*.36,-5,1);
    c.closePath();c.fill();

    // Long slender scissor swallowtail ("燕尾双剪") & sleek body
    c.globalAlpha=sat(alpha*.94);
    c.fillStyle=gradient(c.createLinearGradient(18,-2,-34,4),[0,'#ad372c'],[.48,'#de7364'],[1,'#862820']);
    c.beginPath();
    c.moveTo(15,-2.5);
    c.quadraticCurveTo(6,-6.5,-9,-2.5);
    c.lineTo(-36,-10.5);
    c.quadraticCurveTo(-24,-2,-18,-.4);
    c.lineTo(-38,8.5);
    c.quadraticCurveTo(-18,4.2,-5,3.8);
    c.quadraticCurveTo(7,5.5,15,-2.5);
    c.closePath();c.fill();
    c.strokeStyle='#ffe7a8b5';c.lineWidth=.72;c.stroke();

    // Distinct round swallow head, warm cream cheek/throat & tiny bright eye
    c.fillStyle='#a8352a';
    c.beginPath();c.arc(14,-2.2,4.6,0,TAU);c.fill();
    c.fillStyle='#fff6e6';
    c.beginPath();c.ellipse(10,1.4,6.8,2.5,-.16,0,TAU);c.fill();
    c.fillStyle='#fffdf2';
    c.beginPath();c.arc(15.3,-3.0,.95,0,TAU);c.fill();

    // Near crescent sickle wing
    const nearY=16+15*flap;
    c.fillStyle=gradient(c.createLinearGradient(6,1,-18,nearY),[0,'#fff4e4'],[.48,'#e57a6b'],[1,'#a33329']);
    c.beginPath();
    c.moveTo(8,1);
    c.bezierCurveTo(2,nearY*.55,-10,nearY,-27,nearY*.92);
    c.quadraticCurveTo(-14,nearY*.32,-5,2.2);
    c.closePath();c.fill();
    c.strokeStyle='#ffdca0cc';c.lineWidth=.78;c.stroke();

    // Gilded bill & carried peach-blossom petal
    c.fillStyle='#e2a24c';
    c.beginPath();c.moveTo(18,-3.2);c.lineTo(23.5,-1.8);c.lineTo(18,-.6);c.closePath();c.fill();
    if(carryPetal){
      petal(bits[2],24.5,1.8,13,.55,.82,alpha*.94);
    }
    c.restore();
  }

  function swallows(t,fly,alpha){
    if(alpha<=0||t<.15)return;
    const wBound=min(410,world.width*.37);
    function posAt(idx,timeVal,flyVal){
      const side=idx===0?1:-1;
      const start=idx===0?.16:.34;
      const age=max(0,timeVal-start);
      const roam=smooth((timeVal-2.42)/.68);
      const p=sat(age/2.18);
      const easeP=1-(1-p)**2.3;
      const entryX=-side*(wBound+150)*(1-easeP);
      const arcX=side*wBound*(.82*easeP)+side*46*sin(age*2.4+idx*1.3)*(1-roam);
      // Wide horizontal gliding arcs in the upper sky corners once settled
      const orbitX=side*(wBound*.80)+42*sin(timeVal*.95+idx*2.4);
      let x=(entryX+arcX)*(1-roam)+orbitX*roam;

      const diveY=-232+104*bell(age,.58,.34)-42*bell(age,1.08,.30)+18*sin(age*3.0+idx);
      const orbitY=-236+11*cos(timeVal*1.35+idx*1.9);
      let y=diveY*(1-roam)+orbitY*roam;

      if(flyVal>=0){
        const lift=smooth(flyVal/.92);
        x+=side*lift*250;
        y-=lift*210;
      }
      return [x,y,age];
    }

    for(const idx of [0,1]){
      const start=idx===0?.16:.34;
      if(t<start)continue;
      const [x,y,age]=posAt(idx,t,fly);
      const [x2,y2]=posAt(idx,t+.04,fly>=0?fly+.04:fly);
      const vx=(x2-x)/.04,vy=(y2-y)/.04;

      const burst=.34+.66*(.5+.5*sin(age*3.8+idx*1.7));
      const flap=sin(age*18+idx*2.1)*burst;
      const birdAlpha=alpha*smooth(age/.25)*(fly>=0?1-smooth((fly-.15)/.75):1);
      paintSwallow(x,y,vx,vy,flap,.92+.06*idx,t<1.22,birdAlpha);

      const speed=max(1,hypot(vx,vy));
      const ux=vx/speed,uy=vy/speed;
      for(let k=1;k<=4;k++){
        if(age<k*.08)continue;
        const tx=x-ux*k*20,ty=y-uy*k*20+k*k*1.3;
        if(k%2===0) star(tx,ty,2.4+(4-k)*.7,birdAlpha*(.55-k*.1));
        else petal(bits[(idx*7+k)%4],tx,ty,8.5+k*1.5,t*2+k,.55,birdAlpha*(.48-k*.08));
      }
    }
    // Mid-air crossover petal shower when the two swallows greet overhead (~1.18s)!
    const crossAge=t-1.14;
    if(crossAge>0&&crossAge<1.35){
      const ca=alpha*sat(crossAge*7)*(1-smooth((crossAge-.32)/1.03));
      for(let i=0;i<8;i++){
        const p=bits[20+i];
        const px=(p.r-.5)*150+sin(crossAge*3+p.a)*22;
        const py=-195+crossAge*92+p.v*34;
        petal(p,px,py,11+p.depth*9,p.a+crossAge*4,.35+.65*absCos(crossAge*3+p.a),ca*.78);
      }
    }
  }

  function flourish(t,alpha){
    const phase=t-2.38;
    if(phase<0||phase>2.05||alpha<=0)return;
    if(phase<1.14){
      const k=smooth(phase/.58),a=alpha*sat(phase*5)*(1-smooth((phase-.58)/.56));
      c.save();c.translate(0,-54+k*37);c.scale(.04+.142*k,.04+.138*k);
      lace(c,0);
      for(const [w,col,power] of [[84,'#ff9f79',.2],[38,'#f8bd65',.6],[15,'#fffce3',1]]){
        c.globalAlpha=a*power;c.lineWidth=w;c.strokeStyle=col;c.stroke();
      }
      c.restore();
    }
    const age=phase-1.15;
    if(age<=0)return;
    const bottom=316*world.stretch,k=1-exp(-3.7*age);
    const a=alpha*sat(age*15)*(1-smooth(age));
    star(0,bottom,36*(1-k*.85),a);sun(0,bottom,104,a*.68);
    for(let i=0;i<48;i++){
      const p=bits[i],r=k*(36+185*p.r);
      const x=p.far*r,y=bottom-r*(.21+p.v*.96)+age*age*48;
      if(i%3===0)star(x,y,3+p.v*7,a*(1-p.depth*.7));
      else {c.globalAlpha=a;c.fillStyle=i%2?'#fff8cf':'#e3aa56';c.fillRect(x,y,2.7,3.9);}
    }
  }
  function wake(t,positions,alpha){
    const {width}=world;
    if(t<2.12&&t-oldT>.115) {
      for(const {x,y,side} of positions)tracks.push({x:x-side*235,y:y+98,start:t});
      oldT=t;
    }
    if(tracks.length) {
      tracks=tracks.filter(r=>t-r.start<1.75);
      for(const r of tracks){
        const q=(t-r.start)/1.75;
        const f=alpha*(1-q)**2*sat(q*9);
        ellipse(r.x,r.y+q*9,24+q*182,2+q*18,.62*f,'#c69a5c');
        ellipse(r.x,r.y+q*9,22+q*174,1+q*17,.96*f,'#fffcef',2.5);
        for(let j=1;j<4;j++){
          const a=j*42+r.start*8;
          star(r.x+cos(a)*q*94,r.y-13-q*(30+28*sin(a)),j*2.7,f);
        }
      }
    }
    for(const {x,y,side} of positions){
      const a=x-148*side,b=y+117;
      for(let j=0;j<3;j++){
        const k=(t*.26+j/3+(side===1?0:.14))%1;
        const opacity=sin(PI*k)*alpha;
        ellipse(a,b+8*k,111+178*k,6+k*27,.39*opacity,'#c39447');
        ellipse(a,b+8*k,108+178*k,4+k*27,.8*opacity,'#fff9db',3);
      }
      sun(a,b,107,.33*alpha);
    }
    for(let i=0;i<43;i++){
      const p=bits[i],f=max(0,sin(t*1.43+p.a))**5;
      const x=(p.r-.5)*width+sin(p.a+t)*17,y=103+p.phase**2*139;
      c.globalAlpha=.58*f*alpha;c.fillStyle='#fffbbb';
      c.fillRect(x,y,10+51*f*p.depth,1.85);
      if(i%4===2)star(x,y,4+6*p.v,f*alpha*.92);
    }
    // Ambient floating watercolor lotus water-lamps drifting gently on the ripples.
    const spanX=min(460,width*.44);
    for(const l of lamps){
      if(t<l.birth*.85)continue;
      const age=t-l.birth*.85;
      const fade=smooth(age/.65)*alpha;
      const lx=l.ux*2*spanX+sin(t*.75+l.phase)*14;
      const ly=l.y+cos(t*1.1+l.phase)*3.5;
      const glow=.88+.12*sin(t*3.2+l.phase);
      lotusLamp(lx,ly,23*l.scale*(.65+.35*smooth(age/.5)),glow,fade*.86);
    }
    // Interactive tap-to-bloom floating blossom + golden concentric water ripples!
    if(ripples.length){
      ripples=ripples.filter(r=>t-r.start<1.45);
      for(const r of ripples){
        const q=sat((t-r.start)/1.45);
        const f=alpha*(1-q)**1.5*sat(q*14);
        const rx=14+q*154,ry=6+q*52;
        ellipse(r.x,r.y,rx,ry,.58*f,'#cf984e',1.35);
        ellipse(r.x,r.y,rx*.68,ry*.68,.86*f,'#fff9e4',1.85);
        lotusLamp(r.x,r.y-q*10,25*(.55+.45*smooth(q*4)),1.08,f*.96);
        for(let j=0;j<3;j++){
          const a=r.start*7+j*2.094;
          star(r.x+cos(a)*rx*.55,r.y+sin(a)*ry*.55-q*14,3.6+j*1.2,f*.85);
        }
      }
    }
  }
  function beam(t,alpha){
    const sweep=((t-2.42)%3.55)/1.65;
    const forming=t<3.88;
    const pos=forming?(t-2.42)/.94:sweep;
    if(pos>1.16)return;
    for(const side of [-1,1]){
      const lead=pos*(forming||side===1?1:1.09);
      for(const [thickness,color,a] of [[8.2,'#ffd88c',.34],[3.4,'#fff1c8',.78],[1.55,'#fffff4',.96]]){
        c.lineWidth=thickness;
        c.strokeStyle=gradient(c.createLinearGradient(-620+lead*1250,-80,-345+lead*1250,58),
          [0,'#ffd68600'],[.32,'#ffdf98c0'],[.58,color],[.78,'#fffcd1b0'],[1,'#ffec9200']);
        c.globalAlpha=a*alpha;
        lace(c,side===1?-3:5);c.stroke();
      }
      const u=sat(lead);
      const [x,y]=contour(u,side);
      const brightness=alpha*sat((1.14-lead)*9);
      sun(x,y,forming?114:83,.88*brightness);star(x,y,forming?27:16,brightness);
      if(forming){
        for(let j=0;j<25;j++){
          const p=bits[j],q=u-p.phase*.245;
          if(q<0)continue;
          const [sx,sy]=contour(q,side);
          const spread=(12+54*p.phase)*p.r;
          star(sx+p.far*spread,sy+p.up*spread,3+6*p.depth,(1-p.phase)*brightness);
        }
      }
      c.lineWidth=3.9;c.strokeStyle='#fffadb';
      for(let i=0;i<15;i++){
        const q=u-.012*i;
        if(q<.012)break;
        const [ax,ay]=contour(q,side),[bx,by]=contour(q-.012,side);
        c.globalAlpha=brightness*(1-i/15)**2;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
      }
    }
  }
  function halo(t,fly,pointer,alpha){
    if(t<2.42||alpha<=0)return;
    const birth=sat((t-2.42)/.90),k=1-(1-birth)**3;
    const phase=(t-2.42)%2.05;
    const pulse=bell(phase,.27,.125)+.57*bell(phase,.58,.16);
    const morph=fly>=0?smooth((fly-.14)/.52):0;
    const press=fly>=0?(1-.055*bell(fly,.086,.064)+.065*bell(fly,.22,.092))*(1-.26*morph):1;
    const span=(.11+.89*k)*press*(1+.018*pulse+.005*sin(t*2.5));
    const a=alpha*smooth(birth*2.85);
    c.save();
    c.translate(0,-26*(1-k)-18*morph);
    c.scale(span,span*world.stretch);
    c.globalAlpha=a*(.89+.085*pulse+.025*pointer.a);
    c.drawImage(pigment,-520,-404,1040,808);
    beam(t,a);
    for(let i=0;i<165;i++){
      const p=bits[i],size=1+p.r**2*5;
      const spread=18+117*p.depth**2;
      const x=p.x+spread*p.far+cos(t*.76+p.a)*9,y=p.y+spread*p.up+8*sin(t*1.1+p.a);
      const glint=.5+.5*cos(t*(1.75+p.v)+p.a);
      if(i%9===0)star(x,y,5+11*p.r,glint**3*a);
      else if(i%11===1)petal(p,x,y,17+25*p.r,t*.56+p.a,.38+.62*absCos(t*.7+p.a),a*(.4+p.v*.5));
      else {
        c.fillStyle=i%3?'#c88229':'#fff8ca';c.globalAlpha=a*(.27+.72*glint);
        c.fillRect(x,y,size*.7,size);
      }
    }
    c.restore();
  }
  const absCos=t=>Math.abs(cos(t));
  function drift(t,pointer,alpha){
    const {width,height,origin}=world;
    for(let i=0;i<84;i++){
      const p=bits[193-i],lifetime=(p.phase+t*(.024+p.v*.039))%1;
      let x=(p.r-.5)*width+21*sin(t*.75+p.a),y=height*(1-lifetime)-origin;
      const dx=pointer.x-x,dy=pointer.y-y;
      const gain=pointer.a*exp(-(dx*dx+dy*dy)/34000);
      x+=dx*gain*.26;y+=dy*gain*.26;
      const quiet=1-.8*smooth((y-354*world.stretch)/80)*sat(3-Math.abs(x)/140);
      const a=alpha*sin(lifetime*PI)*(.3+.55*p.depth)*(1+gain)*quiet;
      if(i%5===0)petal(p,x,y,14+p.depth**2*29,p.a+t*(.4+p.v*.3),.22+.78*absCos(p.a+t*.83),a*.81);
      else if(i%6===0)star(x,y,4+p.depth*8,a*(.5+.5*cos(t*2+p.a)));
      else {
        c.fillStyle='#d09444';c.globalAlpha=sat(a);
        c.beginPath();c.arc(x,y,.95+2.8*p.v,0,TAU);c.fill();
      }
    }
    if(pointer.a>.01)sun(pointer.x,pointer.y,116,pointer.a*.38*alpha);
  }
  function meeting(t,fly,alpha){
    const age=t-2.40;
    if(age>=0){
      if(age<.95){
        const k=age/.95;
        ellipse(0,-62,4+k*98,4+k*98,.58*(1-k)*alpha,'#e9b86c',1.15);
        ellipse(0,-62,3+k*82,3+k*82,.64*(1-k)*alpha,'#fff9e6',1.55);
        sun(0,-62,62,alpha*bell(k,.16,.26)*.72);star(0,-62,17,alpha*bell(k,.12,.22)*.86);
      }
      // Whisper-delicate breathing starlight preserving the clean negative-space swan heart.
      const glow=.64+.28*cos(t*2.8);
      const q=(age*.34)%1;
      ellipse(0,-18,6+q*34,6+q*34,sin(q*PI)*alpha*.28,'#d59a47',.85);
      sun(0,-18,22,glow*.40*alpha);
      star(0,-18,5+glow*2.4,.76*alpha);
    }
    if(fly>=0){
      const b=bell(fly,.21,.132);
      sun(0,-16,38+190*b,b*.70);star(0,-16,44*b,b*.82);
      for(let i=0;i<20&&fly<.23;i++){
        const p=bits[i],r=(.23-fly)*720;
        star(p.far*r,p.up*r-16,2.8+5*p.r,.88);
      }
    }
  }
  function scatter(fly){
    if(fly<.16)return;
    const {width,height,stretch}=world;
    const clearX=width*.28,clearY=height*.28;
    for(let i=0;i<bits.length;i++){
      const p=bits[i],age=fly-.16-p.v*.146;
      if(age<=0)continue;
      const f=1-exp(-2.85*age),r=.40+p.depth*.62;
      const rim=.88+p.depth*.22;
      const sx=p.x*rim,sy=p.y*rim*stretch;
      const theta=atan2(sy,sx)+(p.drift-.5)*.56;
      const x=sx+f*cos(theta)*width*r*.72+sin(age*4.6+p.a)*f*54;
      const y=sy+f*sin(theta)*height*r*.66-age*height*.18+age*age*height*.36;
      const distNorm=hypot(x/clearX,y/clearY);
      const edgeClear=smooth((distNorm-.68)/.52);
      const opacity=sat(age*12)*sat((1.55-fly)*2.5)*(.52+p.r*.42);
      if(i%3===0){
        petal(p,x,y,18+p.depth**2*44,p.a+age*(p.drift-.5)*9,.28+.72*absCos(age*(p.r+3.6)+p.a),opacity*.76*edgeClear);
      }else if(i%3===1)star(x,y,3.5+7.5*p.r,opacity*(.45+.55*edgeClear));
      else {sun(x,y,11+20*p.r,opacity*.72*edgeClear);c.globalAlpha=opacity*.82;c.fillStyle='#cf9948';c.fillRect(x,y,2.8,4.6);}
    }
  }
  function paint(t,fly,positions,pointer){
    const {unit,width,height,origin}=world;
    const a=1-smooth((fly-.15)/.52);
    c.setTransform(unit,0,0,unit,width*unit/2,origin*unit);
    c.clearRect(-width/2,-origin,width+1,height+1);
    if(a>0){
      c.globalAlpha=a;c.drawImage(plane,-width/2,-origin,width,height);
      aurora(t,positions,a);
      wake(t,positions,a);
      redThread(t,fly,positions,a);
      halo(t,fly,pointer,a);
      swallows(t,fly,a);
      flourish(t,a);
      drift(t,pointer,a);
    }
    meeting(t,fly,a);
    scatter(fly);
  }
  function dispose(){
    for(const layer of [light,sheet,rayTile,pigment,plane])layer.width=layer.height=1;
    tracks.length=0;
    ripples.length=0;
  }
  function rewind(){oldT=0;tracks.length=0;ripples.length=0;}
  return {resize,paint,dispose,rewind,ripple};
}
