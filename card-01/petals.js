// Compositor-only atmosphere: hanging gold flecks and paper petals move
// through three depths, always behind the photograph. No extra frame loop.
export function paperAir(container,reduced) {
  let serial=80713, ambient=[], paused=false;
  const random=()=>((serial=(serial*16807)%2147483647)/2147483647);
  const mobile=matchMedia('(max-width:680px)');
  function particle(type) {
    const piece=document.createElement('i');
    piece.className=type;
    container.append(piece);
    return piece;
  }
  function populate() {
    ambient.forEach(a=>a.cancel());
    ambient=[];
    container.replaceChildren();
    const small=mobile.matches;
    serial=80713;
    const count=small?17:33;
    for(let i=0;i<count;i++){
      const petal=i<(small?7:13), near=petal && (i===0 || i===5);
      const right=i%2, glitter=!petal && i%3===0;
      const piece=particle(petal?'petal'+(near?' near':i%3?' pale':''):glitter?'spark':'fleck');
      const width=near ? (small?16:28) : petal? 8+random()*14:glitter?7+random()*10:2+random()*4.8;
      const x=near?2+random()*7:random()*(small?25:36);
      const y=near? (right?17:67):random()*90+5;
      const depth=near?1.32:petal?.89:.65;
      const sign=right?-1:1;
      const opacity=near?.46:petal?.48+random()*.34:glitter?.8:.65;
      piece.style.cssText=(right?'right:':'left:')+x+'%;top:'+y+'%;font-size:'+width+'px;opacity:'+opacity;
      const angle=26+random()*163;
      if(reduced.matches) {piece.style.transform='rotate('+angle+'deg)';continue;}
      const seconds=glitter?3+random()*5:11+random()*12;
      const keys=glitter ?
        [0,.08,.33,.65,1].map((s,j)=>({
          offset:s,opacity:[.08,.75,.13,.06,.08][j],
          transform:'rotate('+((s-.08)*78)+'deg) scale('+[.4,1,.55,.28,.4][j]+')'
        })) :
        Array.from({length:13},(_,j)=>{
          const t=j/12;
          const turn=angle+sign*(Math.sin(t*6.283)*46+t*180);
          const dx=sign*(t*63+Math.cos(t*6.283)*37)*depth;
          const dy=(t-.5)*(small?180:350)*depth;
          const tilt=66*Math.cos(t*12.566+i);
          return {transform:'translate3d('+dx+'px,'+dy+'px,0) rotate('+turn+'deg) rotateX('+tilt+'deg)',
            opacity:Math.min(1,6*t,6*(1-t))*opacity};
        });
      const a=piece.animate(keys,{duration:seconds*1000,delay:-random()*seconds*1000,iterations:Infinity});
      if(paused) a.pause();
      ambient.push(a);
    }
  }
  function celebrate(level=1) {
    if(reduced.matches||paused) return;
    const small=mobile.matches;
    const count=Math.round((small?18:34)*level);
    for(let i=0;i<count;i++){
      const bokeh=i<3;
      const piece=particle(bokeh?'petal near':i%3?'fleck':i%2?'petal pale':'petal');
      const sign=i%2?-1:1, strength=.35+.7*random();
      const angle=240+random()*440;
      const size=bokeh?(small?22:34)+random()*10:2.6+random()*4+(i%3?0:7);
      const dx=sign*(bokeh?24+random()*28:15+random()*38);
      const h=bokeh?.55+random()*.35:.75+random()*.6;
      const peak=bokeh?.34:.87;
      piece.style.cssText='left:'+(bokeh?35+random()*30:50)+'%;top:'+(bokeh?42+random()*24:57)+'%;font-size:'+size+'px;opacity:0';
      const keys=Array.from({length:17},(_,j)=>{
        const t=j/16, x=dx*(.28+.85*t*(2-t));
        const y=h*(77*t*t-74*t*strength)-2;
        return {transform:'translate3d('+x+'vw,'+y+'vh,0) rotate('+angle*t*sign+'deg) rotateX('+t*(bokeh?320:680)+'deg)',
          opacity:Math.min(1,t*6,(1-t)*2.6)*peak};
      });
      const fling=piece.animate(keys,{duration:(bokeh?1850:1150)+random()*900,delay:random()*148,iterations:1});
      fling.onfinish=fling.oncancel=()=>piece.remove();
    }
  }
  populate();
  mobile.addEventListener('change',populate);
  reduced.addEventListener('change',populate);
  return {celebrate, pause(value) {
    paused=value;
    ambient.forEach(a=>value?a.pause():a.play());
  }};
}
