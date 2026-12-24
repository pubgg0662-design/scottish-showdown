// Original cut-in artwork and surface details. Draw once per cast, then move
// these textures with their 3D objects. No canvas uploads during the fight.
export function paint(T,w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

const tau=2*Math.PI;
function polygon(c,points){
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();
  c.fill();
}

export function star(c,w,h){
  c.translate(w/2,h/2);
  const g=c.createRadialGradient(0,0,2,0,0,w/2);
  g.addColorStop(0,'#fffdea');g.addColorStop(.21,'#ffcc39db');
  g.addColorStop(.54,'#ff741447');g.addColorStop(1,'#ff640000');
  c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  c.fillStyle='#fffed5';
  for(let i=0;i<4;i++){
    const r=i%2?w*.22:w*.49;
    polygon(c,[[-r,0],[0,-w*.045],[r,0],[0,w*.045]]);
    c.rotate(Math.PI/4);
  }
}

export function sky(c,w,h,rand){
  const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,h*.57);
  g.addColorStop(0,'#ed6030');g.addColorStop(.16,'#842749');
  g.addColorStop(.44,'#331734');g.addColorStop(.8,'#160f31');g.addColorStop(1,'#070720');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);
  // Fine broken manga speed lines converge behind the suspended fighter.
  for(let i=0;i<540;i++){
    c.rotate(tau/540);
    const r=h*(.11+.47*rand()**2),d=(rand()**4*10+1);
    c.fillStyle=i%6?'#fff0bb21':'#ffb95566';
    polygon(c,[[r,0],[r+h*.35,d*.55],[w,0],[r+h*.35,-d*.45]]);
  }
  for(let y=-h/2;y<h/2;y+=9){
    for(let x=-w/2;x<w/2;x+=9){
      const fade=Math.max(0,1-Math.hypot(x,y)/h*2.3);
      if(!fade)continue;
      c.fillStyle='#ffb9523a';
      c.beginPath();c.arc(x,y,fade*4,0,tau);c.fill();
    }
  }
  // Blend the floor into the backdrop at the horizon.
  const horizon=c.createLinearGradient(0,h*.052,0,h*.16);
  horizon.addColorStop(0,'#1c0d3100');horizon.addColorStop(1,'#1c0d31');
  c.fillStyle=horizon;c.fillRect(-w/2,h*.05,w,h*.5);
}

export function circle(c,w,h){
  c.translate(w/2,h/2);
  const g=c.createRadialGradient(0,0,5,0,0,w/2);
  g.addColorStop(0,'#fff6a2');g.addColorStop(.19,'#ffba23');
  g.addColorStop(.47,'#ff5812aa');g.addColorStop(1,'#cd271000');
  c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  for(const [r,d] of [[87,4],[187,9],[204,3],[242,2]]){
    c.lineWidth=d;c.strokeStyle='#ffdd79';c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  }
  for(let j=0;j<32;j++){
    c.rotate(tau/32);
    c.fillStyle='#ffdb7c';
    polygon(c,[[214,0],[224,6],[j%4?235:266,0],[224,-6]]);
    if(j%2===0)polygon(c,[[96,0],[180,24],[154,0],[180,-24]]);
  }
}

export function trail(c,w,h,rand){
  for(let i=0;i<104;i++){
    const x=w*(.06+.88*rand()),y=h*rand()*.86,d=rand()**3*27+2;
    const color=i%4?'#ff8e14':'#fff797';
    const g=c.createLinearGradient(x,y,x,h);
    g.addColorStop(0,color+'00');g.addColorStop(.72,color+'83');g.addColorStop(1,color);
    c.fillStyle=g;
    polygon(c,[[x-d,h],[x,y],[x+d,h]]);
  }
}

export function burst(c,w,h,rand){
  c.translate(w/2,h/2);
  const peaks=Array.from({length:70},(_,i)=>{
    const a=tau*i/70,r=i%2?(.26+rand()*.21):(.57+.43*rand());
    return [Math.cos(a)*r*w*.5,Math.sin(a)*r*h*.49];
  });
  for(const [size,color] of [[1,'#ff5c0b'],[.87,'#ffbd0d'],[.67,'#fff9b5']]){
    c.fillStyle=color;
    polygon(c,peaks.map(([x,y])=>[size*x,size*y]));
  }
}

export function thud(c,w,h,rand){
  c.translate(w*.5,h*.5);
  c.rotate(-.1);
  const spikes=Array.from({length:38},(_,i)=>{
    const r=i%2?.54:.75+rand()*.24;
    return [Math.cos(i*tau/38)*r*w*.5,Math.sin(i*tau/38)*r*h*.45];
  });
  c.fillStyle='#371222';polygon(c,spikes);
  c.fillStyle='#ff5a0b';polygon(c,spikes.map(([x,y])=>[x*.9,y*.89]));
  c.fillStyle='#ffdf37';polygon(c,spikes.map(([x,y])=>[x*.78,y*.79]));
  c.transform(1,0,-.19,1,0,0);
  c.font='400 196px Anton, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.lineJoin='round';
  for(const [y,color,width] of [[19,'#240c25',32],[8,'#300a21',30],[6,'#f94414',13]]){
    c.strokeStyle=color;c.lineWidth=width;c.strokeText('THUD!',0,y,w*.75);
  }
  c.fillStyle='#fffee6';c.fillText('THUD!',0,0,w*.75);
}

// Rough pressed sugar, cut edges, sugar crystals and a burnt-in maker's
// mark on just the front. The right half of the atlas is unmarked.
function jaggery(c,w,h,rand){
  const g=c.createLinearGradient(0,0,0,h);
  for(const [v,color] of [[0,'#ffcf5e'],[.1,'#ffb536'],[.36,'#e37a21'],[.84,'#b04716'],[1,'#632510']])g.addColorStop(v,color);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<18000;i++){
    const x=rand()*w,y=rand()*h,d=1+rand()**6*10;
    c.fillStyle=i%3?'#6a220d33':'#fff59755';
    polygon(c,[[x,y],[x+d*.7,y-d*.43],[x+d*1.6,y],[x+d*.56,y+d*.67]]);
  }
  for(let i=0;i<52;i++){
    let x=rand()*w,y=rand()<.5?0:h;
    const dir=y?1:-1;
    c.beginPath();c.moveTo(x,y);
    for(let j=0;j<5;j++)c.lineTo(x+=rand()*33-16,y-=rand()*23*dir);
    c.lineWidth=rand()*5+1;c.strokeStyle='#8e340f88';c.stroke();
  }
  c.translate(w*.25,h*.51);
  c.rotate(-.04);
  c.font='400 222px Anton, sans-serif';c.textAlign='center';c.textBaseline='middle';
  for(const [offset,color] of [[6,'#ffbb45'],[0,'#762809']]){
    c.fillStyle=c.strokeStyle=color;
    c.lineWidth=7;c.beginPath();c.ellipse(0,offset,259,164,0,0,tau);c.stroke();
    c.fillText('GUD',0,offset+4,292);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      for(let i=-2;i<=2;i++){
        c.beginPath();c.ellipse(197-4*i*i,i*34+offset,11,24,.38*i+.56,0,tau);c.fill();
      }
      c.restore();
    }
  }
}

export function sugarBlock(T,rand){
  const geometry=new T.BoxGeometry(2.12,1.33,1.45,24,16,16);
  const {position,uv}=geometry.attributes;
  const inner=new T.Vector3(),p=new T.Vector3();
  // Round the eight corners, slightly taper the mould and chip the surface.
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    const front=p.z>.724;
    inner.set(T.MathUtils.clamp(p.x,-.87,.87),T.MathUtils.clamp(p.y,-.475,.475),T.MathUtils.clamp(p.z,-.535,.535));
    const chip=Math.sin(p.x*41+p.y*31+p.z*53)*.013+Math.cos(p.y*47-p.x*97)*.008;
    p.sub(inner).normalize().multiplyScalar(.19+chip).add(inner);
    position.setXYZ(i,p.x*(1+.058*p.y),p.y,p.z);
    const face=geometry.attributes.normal.getZ(i)>.99&&front;
    uv.setX(i,uv.getX(i)*.5+(face?0:.5));
  }
  geometry.computeVertexNormals();
  const map=paint(T,1536,512,(...args)=>jaggery(...args,rand));
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({
    map,roughness:.84,emissive:0x481400,emissiveIntensity:.37,fog:false
  }));
  mesh.name='Gud • jaggery block';
  return mesh;
}
