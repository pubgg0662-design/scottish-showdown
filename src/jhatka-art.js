// All art is drawn at load time except the text and meter on the IDE.
import {paint} from './gud-art.js';

const tau=Math.PI*2;
function circle(ctx,x,y,r,color){
  ctx.fillStyle=color;
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
}
function trace(ctx,x,y,dx,dy){
  const bend=Math.min(Math.abs(dx)*.46,Math.abs(dy));
  ctx.beginPath();ctx.moveTo(x,y);
  ctx.lineTo(x+dx*.48,y);
  ctx.lineTo(x+dx*.48+Math.sign(dx)*bend,y+dy);
  ctx.lineTo(x+dx,y+dy);ctx.stroke();
}
export function court(ctx,w,h){
  ctx.fillStyle='#00242b';ctx.fillRect(0,0,w,h);
  ctx.lineWidth=2;ctx.strokeStyle='#07484e';
  for(let x=0;x<w;x+=48)ctx.strokeRect(x,0,48,h);
  for(let y=0;y<h;y+=48)ctx.strokeRect(0,y,w,48);
  ctx.lineWidth=4;ctx.shadowBlur=11;ctx.shadowColor='#00f6c4';
  for(let side of [-1,1]){
    for(let i=0;i<36;i++){
      const x=w/2+side*(30+(i*193)%510),y=i*42;
      const dx=side*(284+i*89%464),dy=i%6<3?-103:103;
      ctx.strokeStyle=i%4?'#079f91':'#4bffcd';
      trace(ctx,x,y,dx,dy);
      circle(ctx,x,y,6,ctx.strokeStyle);
      circle(ctx,x+dx,y+dy,9,ctx.strokeStyle);circle(ctx,x+dx,y+dy,4,'#053c43');
    }
  }
}

// Upright, front facing (+Z), coordinates in arena units. The cables and
// overload use the same socket and ATmega positions as the solid parts.
const sockets=[.23,.47,.71];
export const pins=[...sockets.map(x=>[x,.665,.167]),...sockets.map(x=>[x,-.665,.167])];
export const chip=[.255,-.314,.156];

function silk(ctx,w,h){
  ctx.scale(w/1024,h/768);
  const g=ctx.createLinearGradient(160,0,900,790);
  g.addColorStop(0,'#008d8a');g.addColorStop(.6,'#00777e');g.addColorStop(1,'#004d6d');
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,768);
  ctx.strokeStyle='#04abb0';ctx.lineWidth=3;
  for(let i=0;i<35;i++){
    const x=120+24*i,y=i%2?84:688;
    const dy=(172+((i*55)%238))*(i%2?1:-1);
    trace(ctx,x,y,i%3?84:-128,dy);
    circle(ctx,x+(i%3?84:-128),y+dy,5,'#9dd3c8');
  }
  for(const [x,y] of [[43,47],[46,718],[971,105],[971,660]]){
    circle(ctx,x,y,24,'#c9dce2');circle(ctx,x,y,15,'#003448');circle(ctx,x,y-3,12,'#04182a');
  }
  ctx.fillStyle='#ebffff';ctx.strokeStyle='#ebffff';
  ctx.lineWidth=13;ctx.beginPath();
  for(let i=0;i<=128;i++){
    const u=i*tau/128;
    ctx.lineTo(485+109*Math.sin(u),283+54*Math.sin(2*u));
  }
  ctx.stroke();
  ctx.font='bold 49px sans-serif';ctx.fillText('−',400,300);ctx.fillText('+',538,300);
  ctx.font='bold 43px sans-serif';ctx.fillText('ARDUINO',383,393);
  ctx.lineWidth=6;ctx.beginPath();ctx.roundRect(650,235,210,102,51);ctx.stroke();
  ctx.font='bold 77px sans-serif';ctx.fillText('UNO',669,314);
  ctx.font='bold 22px monospace';
  ctx.fillText('AREF  GND  13  12  ~11  ~10  ~9  8    7  ~6  ~5  4  ~3  2',165,125);
  ctx.fillText('DIGITAL (PWM~)',495,166);
  ctx.fillText('POWER',363,625);ctx.fillText('ANALOG IN',744,625);
  ctx.fillText('3V3  5V  GND  GND  VIN',260,658);ctx.fillText('A0  A1  A2  A3  A4  A5',622,658);
  ctx.fillText('ON',852,187);
  for(const [i,label] of ['13','TX','RX'].entries())ctx.fillText(label,232,225+53*i);
  ctx.strokeStyle='#b6f2e7';ctx.lineWidth=3;ctx.strokeRect(331,435,606,214);
}

export function arduino(T,custom){
  const board=new T.Group();
  board.name='Arduino Uno';
  const m=new T.Matrix4(), parts=new Map();
  const solid=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.37});
  const black=solid(0x121725),silver=solid(0xd5e2f0,.34),gold=solid(0xffc35a,.28);
  const face=(w,h,x,y,z,map)=>{
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
    plane.position.set(x,y,z);board.add(plane);
  };
  function box(material,w,h,d,x,y,z){
    if(!parts.has(material))parts.set(material,[]);
    parts.get(material).push([w,h,d,x,y,z]);
  }
  if(custom){
    // Fit a custom front-facing shell to the stock pin layout.
    const bounds=new T.Box3().setFromObject(custom);
    const size=bounds.getSize(new T.Vector3());
    const shell=new T.Group();
    shell.add(custom);custom.position.sub(bounds.getCenter(new T.Vector3()));
    shell.scale.set(2.048/size.x,1.536/size.y,.19/Math.max(.001,size.z));board.add(shell);
  }else{
    box(new T.MeshBasicMaterial({color:0x42ffe4}),2.072,1.56,.074,0,0,-.042);
    face(2.048,1.536,0,0,0,paint(T,1024,768,silk));
    // USB-B receptacle, DC jack, reset button and quartz can.
    box(silver,.42,.35,.29,-.884,.263,.149);
    box(black,.23,.247,.022,-.954,.263,.295);
    box(silver,.138,.15,.03,-.96,.263,.311);
    box(black,.41,.232,.249,-.882,-.448,.13);
    box(black,.10,.29,.28,-1.04,-.448,.145);
    box(silver,.148,.115,.072,-.769,.657,.053);
    box(solid(0xff3932),.109,.082,.08,-.769,.657,.098);
    box(silver,.171,.071,.067,-.395,-.054,.044);
    for(const x of [-.59,-.414]){
      const cap=new T.Mesh(new T.CylinderGeometry(.076,.076,.188,16),black);
      cap.rotation.x=Math.PI/2;cap.position.set(x,-.4,.098);board.add(cap);
      const top=new T.Mesh(new T.CylinderGeometry(.065,.065,.015,16),silver);
      top.rotation.x=Math.PI/2;top.position.set(x,-.4,.197);board.add(top);
    }
    box(black,1.085,.222,.139,chip[0],chip[1],.078);
    face(.965,.129,chip[0],chip[1],chip[2],paint(T,480,64,(c)=>{
      c.fillStyle='#171e28';c.fillRect(0,0,480,64);
      c.fillStyle='#e4ecec';c.font='bold 37px monospace';c.fillText('ATMEL   ATMEGA328P',23,46);
    }));
    for(const side of [-1,1]){
      for(let i=0;i<14;i++)box(silver,.038,.074,.041,-.231+.075*i,chip[1]+side*.137,.036);
      for(let i=0;i<19;i++){
        if(i===9)continue;
        const x=.83-.08*i,y=side*.665;
        box(black,.081,.092,.13,x,y,.07);
        box(gold,.046,.049,.014,x,y,.139);
        box(black,.028,.032,.01,x,y,.15);
      }
    }
    for(let i=0;i<12;i++){
      const x=-.91+i%6*.079,y=-.095-Math.floor(i/6)*.087;
      box(silver,.055,.097,.023,x,y,.02);box(black,.06,.05,.033,x,y,.026);
    }
    box(new T.MeshBasicMaterial({color:0x84ff5f}),.054,.03,.02,.842,.407,.055);
  }
  for(const [mat,list] of parts){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length);
    list.forEach(([w,h,d,x,y,z],i)=>mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z)));
    board.add(mesh);
  }
  const lamps=['Pin 13','TX','RX'].map((name,i)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(.067,.04,.036),new T.MeshBasicMaterial({toneMapped:false}));
    mesh.name=name;mesh.position.set(-.418,.333-i*.106,custom?.12:.036);board.add(mesh);
    return mesh;
  });
  const materials=new Map();
  board.traverse(o=>{
    if(!o.material)return;
    for(const mat of [o.material].flat()){
      mat.transparent=true;
      materials.set(mat,mat.opacity);
    }
  });
  return {board,show(opacity,beat,reduced){
    board.visible=opacity>.001;
    for(const [mat,base] of materials)mat.opacity=base*opacity;
    lamps.forEach((lamp,i)=>{
      const on=reduced||Math.sin(beat*tau+i*2.2)>.02;
      lamp.material.color.setRGB(on?4:.5,on?.84:.12,.012);
    });
  }};
}

const sketch=['void loop() {','  digitalWrite(OPPONENT, HIGH);','  analogWrite(JHATKA, 99999);','}'];
const letters=sketch.join('').length;
export function hologram(T){
  // The canvas never exceeds half the screen on a typical laptop. Use a
  // CPU-backed surface so uploading pixels doesn't stall a GPU readback.
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=432;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.scale(.75,.75);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const panel=new T.Mesh(new T.PlaneGeometry(3.02,1.699),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false,fog:false
  }));
  panel.renderOrder=12;panel.name='Arduino IDE';
  let last=-1;
  function draw(progress){
    const pct=2*Math.floor(progress*50),failed=pct===100;
    if(last===pct)return;
    last=pct;
    const hot=failed?'#ff774d':'#42ffe5';
    c.clearRect(0,0,1024,576);
    c.fillStyle='#031725f2';c.strokeStyle=hot;c.lineWidth=4;
    c.beginPath();c.roundRect(12,12,1000,552,26);
    c.shadowColor=hot;c.shadowBlur=13;c.stroke();c.shadowBlur=0;c.fill();
    c.fillStyle='#0a505c';c.fillRect(15,95,994,3);c.fillRect(15,426,994,3);
    c.fillStyle=hot;c.font='bold 34px monospace';
    c.fillText('ARDUINO IDE',52,68);
    c.fillStyle='#bdf8f5';c.font='29px monospace';c.fillText('jhatka.ino',342,66);
    c.font='bold 44px monospace';c.fillStyle=failed?'#ffcc50':'#ffe283';
    const v=Math.round(5+49995*pct/100);
    c.textAlign='right';c.fillText((v<1000?v:Math.floor(v/1000)+','+String(v%1000).padStart(3,'0'))+'V',963,70);
    c.textAlign='left';
    let count=Math.floor(Math.min(1,pct/78)*letters),cursor=true;
    sketch.forEach((line,i)=>{
      const y=170+i*70;
      c.font='32px monospace';c.fillStyle='#639aa8';c.fillText(String(i+1),46,y);
      c.font='bold 45px monospace';
      let x=110;
      for(const token of line.slice(0,count).match(/\w+|./g)||[]){
        c.fillStyle=/^(void|loop|digital|analog)/.test(token)?'#ffb460':/^[A-Z0-9]/.test(token)?'#6ffde0':'#f0fbff';
        c.fillText(token,x,y);x+=c.measureText(token).width;
      }
      if(cursor&&count<=line.length){
        if(!failed){c.fillStyle=hot;c.fillRect(x+3,y-36,5,42);}
        cursor=false;
      }
      count=Math.max(0,count-line.length);
    });
    c.fillStyle=hot;c.font='bold 44px monospace';
    c.fillText(failed?'SHORT CIRCUIT!':'Uploading...',48,490);
    c.textAlign='right';c.fillText(pct+'%',965,490);c.textAlign='left';
    c.fillStyle='#1b4757';c.fillRect(50,513,912,20);
    c.fillStyle=hot;c.fillRect(50,513,9.12*pct,20);
    map.needsUpdate=true;
  }
  draw(1); // Prime every glyph, including the failure message.
  draw(0);
  return {panel,draw};
}
