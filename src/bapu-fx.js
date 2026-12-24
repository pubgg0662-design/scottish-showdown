import {paint,star,circle,burst} from './gud-art.js';
import {soundEnvelope} from './meteor-sound.js';

const tau=Math.PI*2;
function lightning(c,w,h){
  c.lineJoin='round';
  function branch(x,y,dx,dy,width,fork){
    c.beginPath();c.moveTo(x,y);
    const branches=[];
    for(let i=0;i<24;i++){
      x+=dx/24+(Math.random()-.5)*width*13;
      y+=dy/24*(.4+Math.random());
      c.lineTo(x,y);
      if(fork&&i%5===2)branches.push([x,y,(i%2?1:-1)*w*.32,dy*.31,width*.42,false]);
    }
    c.lineWidth=width*1.8;c.strokeStyle='#796eff';c.shadowColor='#4c9aff';c.shadowBlur=21;c.stroke();
    c.lineWidth=width;c.strokeStyle='#edffff';c.shadowBlur=7;c.stroke();
    for(const child of branches)branch(...child);
  }
  branch(w*.6,0,-.26*w,h,5,true);
}

function flare(c,w,h){
  c.translate(w/2,h/2);
  const g=c.createRadialGradient(0,0,0,0,0,w/2);
  for(const [r,color] of [[0,'#ffffff'],[.09,'#fffde8'],[.15,'#ff993e'],[.23,'#ff2710'],[.5,'#ef001982'],[1,'#97001d00']])g.addColorStop(r,color);
  c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  c.fillStyle='#fff7ce';
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    c.beginPath();c.moveTo(-4,0);c.lineTo(0,i%2?-.5*w:-.28*w);c.lineTo(4,0);c.fill();
  }
}

export function bapuEffects(T,root,figure){
  const basic=(color,extra={})=>new T.MeshBasicMaterial({
    color,toneMapped:false,transparent:true,depthWrite:false,fog:false,...extra
  });
  function add(geometry,material,order=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.renderOrder=order;root.add(mesh);
    return mesh;
  }
  function card(draw,order,w=256,h=w){
    return add(new T.PlaneGeometry(1,1),basic(0xffffff,{
      map:paint(T,w,h,(...args)=>draw(...args,Math.random)),blending:T.AdditiveBlending,
      depthTest:order<5
    }),order);
  }
  const spot=new T.SpotLight(0xffedc9,0,9,.24,.78,1.6);
  const impactLight=new T.PointLight(0xff3912,0,2.45);
  const eyeLight=new T.PointLight(0xff2009,0,.94);
  root.add(spot,spot.target,impactLight,eyeLight);
  const cone=add(new T.CylinderGeometry(.04,1.31,5.9,48,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{power:{value:0}},
    vertexShader:`
      varying vec3 n,eye;
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal; eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n,eye;
      varying vec2 vUv;
      uniform float power;
      void main(){
        float rim=abs(dot(normalize(n),normalize(eye)));
        float rays=.88+.075*sin(vUv.x*138.)+.045*sin(vUv.x*321.);
        float a=pow(rim,1.3)*rays*(.10+vUv.y*.37)*power;
        gl_FragColor=vec4(1.,.82,.43,a);
      }`
  }),1);
  const pool=card(circle,1,576);
  pool.rotation.x=-Math.PI/2;
  const bolt=card(lightning,1,512,768);
  const tip=card(star,7);
  const palm=card(star,7);
  const eyeFlares=[card(flare,8),card(flare,8)];
  const streak=card(flare,7);
  const hit=card(flare,8);
  const boom=card(burst,9,768,550);
  boom.material.blending=T.NormalBlending;
  const ring=add(new T.RingGeometry(.93,1,72),basic(0xfff1ae,{depthTest:false}),7);
  // Each beam has an opaque white-hot center and two softer layers.
  const axis=new T.Vector3(0,1,0),direction=new T.Vector3();
  function rod(color,radius,order,additive=false){
    const mesh=add(new T.CylinderGeometry(1,1,1,10,1,true),
      basic(color,{depthTest:false,blending:additive?T.AdditiveBlending:T.NormalBlending}),order);
    return (a,b,power,opacity=1)=>{
      const d=direction.subVectors(b,a).length();
      mesh.visible=power>0&&d>.001;
      if(!mesh.visible)return;
      mesh.material.opacity=opacity;
      mesh.position.lerpVectors(a,b,.5);
      mesh.quaternion.setFromUnitVectors(axis,direction.normalize());
      mesh.scale.set(radius*power,d,radius*power);
    };
  }
  const lead=rod(0xffde71,.004,6);
  const beams=eyeFlares.map((_,i)=>{
    const haze=rod(0xff1c02,.064,5,true), edge=rod(0xff1800,.023,6), core=rod(0xfffbda,.0105,7);
    root.children.at(-1).name='Bapu • beam '+(i+1);
    return (a,b,power)=>{
      haze(a,b,power,.29);edge(a,b,power,.95);core(a,b,power);
    };
  });
  const particles=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(0xffffff),208);
  particles.frustumCulled=false;
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  particles.renderOrder=6;
  root.add(particles);
  const dummy=new T.Object3D();
  const motes=Array.from({length:particles.count},(_,i)=>{
    particles.setColorAt(i,new T.Color([0xffad18,0xffffda,0xffde63,0xff7823][i%4]));
    return {point:figure.pointAt(i*71),a:i*2.4,seed:Math.random(),speed:Math.random()};
  });
  function fleck(x,y,z,width,length,angle){
    if(width<=0)return;
    dummy.position.set(x,y,z);
    dummy.rotation.z=angle;
    dummy.scale.set(length,width,width);
    dummy.updateMatrix();
    particles.setMatrixAt(particles.count++,dummy.matrix);
  }
  const temp=new T.Vector3(),end=new T.Vector3();
  return ({t,center,power,flash,boltIndex,pen,hand,draw,shards,lift,eyes,mid,charge,fire,target,blast,after})=>{
    spot.position.set(center.x,6,1.5);spot.target.position.set(center.x,1,0);
    spot.intensity=power*44;
    cone.position.set(center.x,3.05,0);
    cone.material.uniforms.power.value=power*.69;
    pool.position.set(center.x,.107,0);pool.scale.setScalar(2.62);
    pool.rotation.z=t*.63;pool.material.opacity=power*.78;
    bolt.visible=flash>0;
    bolt.scale.set(boltIndex%2?4:-4,5.6,1);
    bolt.material.opacity=flash;
    bolt.position.set(center.x+(boltIndex%2?1:-1)*1.6,3.45,-2.35);
    lead(hand,pen,draw,.8);
    tip.position.copy(pen);tip.scale.setScalar(draw*(.32+.07*Math.sin(t*44)));
    palm.position.copy(hand);palm.scale.setScalar(draw*.17);
    eyeLight.position.copy(mid);eyeLight.position.z+=.19;
    eyeLight.intensity=charge*.14;
    streak.position.copy(mid);streak.scale.set(charge*.95,.018*charge,1);
    streak.material.opacity=.65;
    for(let i=0;i<2;i++){
      const origin=eyes[i];
      eyeFlares[i].position.copy(origin);
      eyeFlares[i].scale.setScalar(charge*(.222+.027*Math.sin(t*61)));
      // Equal direction vectors keep both rays parallel at any distance.
      end.copy(target).sub(mid).add(origin);
      beams[i](origin,end,fire*(1+.085*Math.sin(76*t+i)));
    }
    impactLight.position.copy(target);impactLight.position.z+=.48;
    impactLight.intensity=fire*4+blast*8;
    hit.position.copy(target);
    hit.scale.setScalar(fire*(1+.16*Math.sin(68*t))+blast);
    boom.position.copy(target);boom.material.opacity=blast;
    boom.scale.set(3.7+after*3,2.7+after*2,1);boom.visible=blast>0;
    ring.position.copy(target);ring.material.opacity=blast;ring.scale.setScalar(.21+after*6);
    particles.count=0;
    motes.forEach(({point,a,seed,speed},i)=>{
      if(i<56){
        const u=(seed+3.7*t)%1;
        const r=u*(.05+speed*.18),w=.011*(1-u)*draw;
        fleck(pen.x+Math.cos(a)*r,pen.y+Math.sin(a)*r-.09*u*u,pen.z+.03,w,w*2.1,a);
      }else if(i<150){
        const u=(seed+t*.42)%1;
        temp.set(point[0],point[1],.04);
        figure.pivot.localToWorld(temp);
        const r=(u*.51+.12)*shards+lift*.6;
        const w=(.005+speed*.014)*(shards+Math.sin(u*Math.PI)*power*.48);
        fleck(temp.x+Math.cos(a)*r,temp.y+u*(.31+shards*.75)+lift,temp.z+Math.sin(a)*r,w,w*(1+seed*1.7),a+3*t);
      }else{
        const u=(seed+t*2.3)%1, r=(.12+speed*.96)*u+after*3;
        const w=(fire*.018+blast*.03)*(1-u);
        fleck(target.x+Math.cos(a)*r,target.y+Math.sin(a)*r-.38*u*u,target.z+.14,w,w*(3+4*speed),a);
      }
    });
    particles.instanceMatrix.needsUpdate=true;
  };
}

export function bapuSound(ctx,last,t,c,playing,hasAnthem){
  if(!ctx)return;
  const cue=at=>last<at&&t>=at;
  const effect=soundEnvelope(ctx,playing);
  // Leave room for the chant under the thunder, then bring the impact back up.
  const gain=hasAnthem ? (t<c.charge ? .28 : t<c.climax ? .46 : .7) : 1;
  const play=(type,start,end,seconds,level,attack)=>effect(type,start,end,seconds,level*gain,attack);
  for(const at of [c.start,.74,1.23,1.79,2.31,2.68]){
    if(cue(at))play('noise',3800,1350,.33,.14,.046);
  }
  for(const at of c.bolts){
    if(!cue(at))continue;
    play('noise',5900,240,.33,.52);
    play('noise',310,46,1.37,.68,.056);
    play('sine',83,29,1.18,.33,.025);
  }
  if(cue(c.reveal)){
    for(const hz of [392,587,784])play('sine',hz*.91,hz,1.26,.094,.12);
  }
  if(cue(c.charge)){
    play('triangle',235,1450,.56,.23,.39);
    play('sine',91,670,.52,.18,.36);
  }
  if(cue(c.fire)){
    play('sawtooth',1240,94,.46,.16);
    play('noise',5100,880,.69,.36);
  }
  for(const at of c.pulses){
    if(!cue(at))continue;
    play('sawtooth',162,76,.35,.11,.04);
    play('sine',136,59,.38,.19,.02);
    play('noise',1270,510,.34,.18,.04);
  }
  if(cue(c.climax)){
    play('noise',3400,98,.91,.54);
    play('sine',144,28,.96,.54);
    play('triangle',232,40,.56,.13);
  }
}
