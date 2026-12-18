import * as THREE from './vendor/three.module.min.js';

// Trace the transparent artwork, including the holes between flowers and
// the openings of the rings. Bind each rim vertex to the actual animated
// triangles of the paper so the gilt edge follows a wing beat or a fold.
function cutEdges(image,grid,depth) {
  const n=96, stride=n+2;
  const tile=document.createElement('canvas');
  tile.width=tile.height=stride;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap){
    ctx.translate(0,stride);ctx.scale(1,-1);
  }
  ctx.drawImage(image,1,1,n,n);
  const rgba=ctx.getImageData(0,0,stride,stride).data;
  const {widthSegments:nx,heightSegments:ny}=grid.parameters;
  const indices=[],weights=[],cuts=[],faces=[],colors=[];
  const tint=new THREE.Color();
  function point(a,b){
    const lo=rgba[a*4+3],hi=rgba[b*4+3];
    const t=(115-lo)/(hi-lo);
    return [((a%stride)*(1-t)+(b%stride)*t-.5)/n,
      ((a/stride|0)*(1-t)+(b/stride|0)*t-.5)/n];
  }
  function bind([u,v],light){
    const px=Math.min(nx,Math.max(0,u*nx)),py=Math.min(ny,Math.max(0,v*ny));
    const x=Math.min(nx-1,Math.floor(px)), y=Math.min(ny-1,Math.floor(py));
    const h=px-x,k=py-y,i=x+y*(nx+1);
    if(h+k<1){
      indices.push(i,i+1,i+nx+1);weights.push(1-h-k,h,k);
    }else{
      indices.push(i+nx+2,i+nx+1,i+1);weights.push(h+k-1,1-h,1-k);
    }
    for(const color of [0xfff8dc,0xebc06d,0xb57d36]){
      tint.setHex(color).multiplyScalar(.76+.48*light);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  function edge(a,b){
    if((rgba[a*4+3]>=115)!==(rgba[b*4+3]>=115))cuts.push(point(a,b));
  }
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
    const a=x+y*stride,b=a+1,d=a+stride,e=d+1;
    cuts.length=0;
    edge(a,b);edge(b,e);edge(e,d);edge(d,a);
    for(let j=0;j+1<cuts.length;j+=2){
      const p=cuts[j],q=cuts[j+1],offset=indices.length;
      const dx=q[0]-p[0],dy=q[1]-p[1],shine=Math.abs(dx+.55*dy)/(Math.hypot(dx,dy)+1e-6);
      bind(p,shine);bind(q,shine);
      for(let r=offset;r<offset+2;r++)faces.push(r,r+1,r+3,r+3,r+1,r+4);
    }
  }
  const geo=new THREE.BufferGeometry(),face=grid.attributes.position;
  const buffer=new THREE.BufferAttribute(new Float32Array(indices.length*3),3);
  buffer.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',buffer);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  const rim=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  rim.name='gilt-cut-edge';
  rim.frustumCulled=false;
  const refs=new Uint16Array(indices),w=new Float32Array(weights);
  let version=-1;
  function sync(){
    if(version===face.version)return;
    version=face.version;
    const p=face.array,d=buffer.array;
    for(let j=0;j<refs.length;j+=3){
      const a=refs[j]*3,b=refs[j+1]*3,c=refs[j+2]*3,k=j*3;
      for(let m=0;m<3;m++){
        const x=p[a+m]*w[j]+p[b+m]*w[j+1]+p[c+m]*w[j+2];
        d[k+m]=x;d[k+m+3]=x;d[k+m+6]=x;
      }
      d[k+5]-=depth*.34;d[k+8]-=depth;
    }
    buffer.needsUpdate=true;
  }
  sync();
  return {rim,sync,tile};
}

export function raisedPaper(stage,face,backing,image,depth) {
  const {width,height}=face.geometry.parameters;
  const {rim,sync,tile}=cutEdges(image,face.geometry,depth);
  face.add(rim);
  backing.position.z=-depth;
  // Project a feathered copy of the actual silhouette onto the left page.
  // Unlike a fixed drop shadow its size and offset follow elevation.
  const mask=document.createElement('canvas');mask.width=mask.height=144;
  const ctx=mask.getContext('2d');
  ctx.shadowColor='#3c1b09';ctx.shadowOffsetX=170;ctx.shadowBlur=7.5;
  ctx.drawImage(tile,-147,23);
  const texture=new THREE.CanvasTexture(mask);
  texture.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,
    depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(width*1.53,height*1.53),mat);
  shadow.name='floating-shadow';shadow.renderOrder=2;
  stage.add(shadow);
  return function update(ease) {
    sync();
    const {x,y,z}=face.position,scale=face.scale.x;
    const glint=Math.max(0,Math.sin(face.rotation.y*2.4+.6)*0.16+Math.cos(face.rotation.x*2.1)*0.06);
    rim.material.color.setRGB(1+glint,1+glint*.82,1+glint*.45);
    shadow.position.set(x-.34*z,y-.43*z,.012);
    shadow.rotation.z=face.rotation.z;
    shadow.scale.set(scale*(.96-.15*z)*Math.max(.1,Math.abs(Math.cos(face.rotation.y))),
      scale*(.98-.15*z)*Math.cos(face.rotation.x),1);
    mat.opacity=ease*Math.max(.10,.36-z*.30);
  };
}

