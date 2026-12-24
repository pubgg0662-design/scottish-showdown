// Render the posed skin once at match load. Trace its alpha boundary in order
// so the chalk point can travel a continuous path, including the shawl and feet.
const size=512, height=2.18, distance=5.25;
const world=(x,y)=>[(x/size-.5)*height,(.5-y/size)*height];

function expose(T,renderer,model) {
  const studio=new T.Scene();
  const lens=new T.PerspectiveCamera(2*Math.atan(.5*height/distance)*180/Math.PI,1,.1,12);
  lens.position.z=distance;
  const light=new T.DirectionalLight(0xffffff,2.1);
  light.position.set(-3,4,3);
  studio.add(model,light,new T.AmbientLight(0xffffff,.9));
  const pixels=new Uint8Array(size*size*4);
  const target=new T.WebGLRenderTarget(size,size);
  const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
  try {
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0);
    renderer.render(studio,lens);
    renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
  }finally{
    renderer.setRenderTarget(previous);
    renderer.setClearAlpha(alpha);
    target.dispose();
    studio.remove(model);
  }
  return pixels;
}

function trace(pixels){
  const at=i=>((size-1-Math.floor(i/size))*size+i%size)*4;
  const inside=i=>pixels[at(i)+3]>127;
  let start=-1;
  const lines=document.createElement('canvas');
  lines.width=lines.height=size;
  const ctx=lines.getContext('2d');
  const image=ctx.createImageData(size,size);
  const tone=i=>Math.sqrt(pixels[at(i)+1]/255);
  for(let i=size;i<size*(size-1);i++){
    if(!inside(i))continue;
    if(start<0||i%size<start%size)start=i;
    // Interior strokes follow the actual glasses, face and cloth folds.
    const contrast=Math.hypot(tone(i-2)-tone(i+2),tone(i-size*2)-tone(i+size*2));
    const edge=Math.min(1,Math.max(0,(contrast-.054)*4));
    image.data.set([255,205+47*edge,101+101*edge,edge*225],4*i);
  }
  ctx.putImageData(image,0,0);
  // Walk the exterior clockwise. Follow diagonal neighbours across fine
  // details like fingers instead of switching onto small enclosed holes.
  const outline=[], offsets=[1,size+1,size,size-1,-1,-size-1,-size,1-size];
  let i=start,dir=4;
  if(start<0)throw Error('Empty Bapu silhouette');
  do {
    outline.push([i%size,Math.floor(i/size)]);
    let k=0;
    while(k++<8&&!inside(i+offsets[dir]))dir=(dir+1)%8;
    if(k>8||outline.length>size*16)throw Error('Open Bapu silhouette');
    i+=offsets[dir];
    dir=(dir+5+(dir%2))%8;
  }while(i!==start);
  return {outline,lines};
}

function chalk(T,outline,lines){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=false;
  map.minFilter=T.LinearFilter;
  const plane=new T.Mesh(new T.PlaneGeometry(height,height),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,depthTest:false,fog:false,toneMapped:false
  }));
  plane.name='Bapu • chalk tracing';
  plane.renderOrder=5;
  let last=-1;
  const tip=new T.Vector3();
  function draw(progress){
    const end=Math.floor(progress*outline.length);
    if(last===end)return tip;
    last=end;
    ctx.clearRect(0,0,size,size);
    // The same texture is reused on the next cast, including its blank frame.
    map.needsUpdate=true;
    const [x,y]=outline[end%outline.length];
    tip.set(...world(x,y),.015);
    if(!end)return tip;
    ctx.save();
    ctx.beginPath();
    ctx.lineCap=ctx.lineJoin='round';
    for(let i=0;i<end;i+=3)ctx.lineTo(...outline[i]);
    ctx.lineTo(x,y);
    if(progress>.5){
      ctx.fillStyle='rgba(40,18,8,'+(.82*(progress-.5))+')';
      ctx.fill();
    }
    ctx.shadowColor='#ff8c00';ctx.shadowBlur=16;
    ctx.strokeStyle='#ff9404';ctx.lineWidth=7;ctx.stroke();
    ctx.shadowBlur=5;ctx.lineWidth=4.8;ctx.strokeStyle='#ffdc66';ctx.stroke();
    ctx.shadowBlur=0;ctx.lineWidth=2.7;ctx.strokeStyle='#ffffed';ctx.stroke();
    ctx.restore();
    if(progress>.34){
      const h=size*Math.min(1,(progress-.34)/.64);
      ctx.drawImage(lines,0,0,size,h,0,0,size,h);
    }
    return tip;
  }
  return {draw,plane};
}

// Calibrated in the supplied Head bone's local space at the two glasses lenses.
const lenses=[[-.035,.071,.142],[.049,.071,.14]];
export function prepareBapu(T,renderer,asset){
  const model=asset.scene;
  const mesh=model.getObjectByProperty('isSkinnedMesh',true);
  const bone=name=>mesh.skeleton.getBoneByName(name);
  const head=bone('Head'),eyes=lenses.map(p=>new T.Vector3(...p));
  const mat=mesh.material;
  mesh.frustumCulled=false;
  mat.side=T.FrontSide;
  mat.fog=false;
  // The raised knee, hanging foot and flared shawl must be posed before tracing.
  function pose(open,aim,bob){
    model.rotation.y=.61+.18*aim;
    bone('LeftArm').rotation.z=.29+.21*open;
    bone('RightArm').rotation.z=-.19-.14*open;
    bone('LeftForeArm').rotation.x=-.16-.28*open;
    bone('RightForeArm').rotation.x=-.11-.24*open;
    bone('RightUpLeg').rotation.set(-.28-.06*bob,0,-.11);
    bone('RightLeg').rotation.x=.48+.08*bob;
    bone('LeftUpLeg').rotation.set(.12+.05*bob,0,.1);
    bone('LeftLeg').rotation.x=.09+.04*bob;
    bone('LeftFoot').rotation.x=.19;
    bone('RightFoot').rotation.x=.1;
    bone('Spine2').rotation.x=-.05+.09*aim;
    head.rotation.set(.062+.13*aim,.07+.17*aim,-.06+.36*aim);
  }
  pose(0,0,0);
  const {outline,lines}=trace(expose(T,renderer,model));
  const {draw,plane}=chalk(T,outline,lines);
  const pivot=new T.Group();
  pivot.name='Bapu • registered sketch and skin';
  pivot.add(model,plane);
  mat.transparent=true;
  mat.emissiveMap=null;
  mat.needsUpdate=true;
  const crown=new T.Color(0xffbb42);
  return {pivot,model,plane,draw,eyes,head,
    pointAt(i){return world(...outline[i%outline.length]);},
    show(opacity,glow,open,aim,bob){
      model.visible=opacity>0;
      mat.opacity=opacity;
      mat.emissive.copy(crown).multiplyScalar(glow).addScalar(.012);
      pose(open,aim,bob);
    }
  };
}
