import * as THREE from './vendor/three.module.min.js';

// Keep only the previous composite *on the GPU*. The outgoing sheet tilts
// away while the new volume lands. No CPU readPixels, second WebGL context,
// preserved drawing buffer, duplicate PBR pass or full-document transition.
export function passage(renderer, canvas) {
  const scene=new THREE.Scene();
  const lens=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={paper:{value:null}, amount:{value:0}, travel:{value:0}};
  const textureMaterial=new THREE.ShaderMaterial({
    uniforms, transparent:true, depthTest:false, depthWrite:false,
    premultipliedAlpha:true, toneMapped:false,
    vertexShader:`
      uniform float amount;
      uniform float travel;
      varying vec2 st;
      void main() {
        st=uv;
        vec2 pt=position.xy;
        float yaw=0.84*amount;
        float w=1.0 + sign(travel)*pt.x*yaw*.22;
        pt*=1.0-.21*amount;
        pt.x*=cos(yaw);
        pt.y+=.072*amount*(1.0-.32*amount) + pt.x*sign(travel)*.068*amount;
        pt.x-=travel*(.86*amount + .22*amount*amount);
        gl_Position=vec4(pt,0.,w);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float amount;
      uniform sampler2D paper;
      void main() {
        vec4 sampleColor = texture2D(paper,st);
        float dissolve = smoothstep(.05, .82, amount);
        sampleColor.rgb += sampleColor.a * vec3(.055, .042, .02) * sin(amount * 3.14159);
        gl_FragColor=sampleColor*(1.0-dissolve);
      }`
  });
  const geometry=new THREE.PlaneGeometry(2,2);
  const sheet=new THREE.Mesh(geometry,textureMaterial);
  sheet.frustumCulled=false;
  scene.add(sheet);
  let texture, compiled=false;
  function prepare() {
    if(texture?.image.width===canvas.width && texture.image.height===canvas.height) return;
    texture?.dispose();
    texture=new THREE.FramebufferTexture(canvas.width,canvas.height);
    texture.minFilter=texture.magFilter=THREE.LinearFilter;
    uniforms.paper.value=texture;
    renderer.initTexture(texture);
    if(!compiled) {
      compiled=true;
      renderer.compile(scene,lens);
    }
  }
  return {
    prepare,
    capture(direction) {
      prepare();
      renderer.copyFramebufferToTexture(texture);
      uniforms.travel.value=direction*Math.min(1.25,canvas.height/canvas.width*.93);
    },
    draw(t) {
      if(!texture || t>=1) return;
      uniforms.amount.value=1-Math.pow(1-t,2.3);
      renderer.autoClear=false;
      renderer.render(scene,lens);
      renderer.autoClear=true;
    },
    dispose() {texture?.dispose(); geometry.dispose();textureMaterial.dispose();}
  };
}
