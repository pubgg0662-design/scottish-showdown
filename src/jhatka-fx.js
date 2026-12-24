import {paint} from './gud-art.js';
import {pins,chip,court,arduino,hologram} from './jhatka-art.js';

const tau=2*Math.PI;
const unit=x=>Math.max(0,Math.min(1,x));
const segments=64, flight=39, sides=8;
const colors=[0xff243c,0xffce05,0x26ff63,0x1480ff,0x161e2c,0xff702d];
const wave=(i,t)=>Math.sin(i*7.15+t*2.4)*Math.cos(i*15.5-t*9.53);
const falloff=t=>unit(1-t)**2;

// A fixed tube topology. Carry the first radial vector along each bend so
// the ring doesn't flip where the cable turns back behind the target.
function cable(T,group,index){
  const positions=new T.BufferAttribute(new Float32Array((segments+1)*sides*3),3);
  const normals=new T.BufferAttribute(new Float32Array(positions.array.length),3);
  const geo=new T.BufferGeometry(),indices=[];
  geo.setAttribute('position',positions.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('normal',normals.setUsage(T.DynamicDrawUsage));
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geo.setIndex(indices);
  const color=colors[index];
  const tube=new T.Mesh(geo,new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.49,
    specular:0x999999,shininess:23,transparent:true}));
  tube.name='Jumper '+(index+1);tube.frustumCulled=false;group.add(tube);
  const tip=new T.Group();group.add(tip);
  const boot=new T.Mesh(new T.BoxGeometry(.076,.076,.165),new T.MeshStandardMaterial({color:0x101523}));
  const pin=new T.Mesh(new T.CylinderGeometry(.021,.021,.178,8),new T.MeshStandardMaterial({color:0xffdf94,metalness:.35}));
  boot.position.z=-.043;pin.rotation.x=Math.PI/2;pin.position.z=.111;
  tip.add(boot,pin);
  const line=Array.from({length:segments+1},()=>new T.Vector3());
  const socket=new T.Vector3(...pins[index]);
  const normal=new T.Vector3(),binormal=new T.Vector3(),axis=new T.Vector3(),edge=new T.Vector3();
  const cos=Array.from({length:sides},(_,j)=>Math.cos(tau*j/sides));
  const sin=Array.from({length:sides},(_,j)=>Math.sin(tau*j/sides));
  function draw(board,hit,sign,t,reveal){
    const end=Math.min(segments,Math.ceil(segments*reveal));
    tube.visible=tip.visible=end>=2;
    if(end<2)return;
    const start=line[0].copy(socket).applyMatrix4(board.matrixWorld);
    const row=index<3?1:-1;
    const offset=row*(.312-.12*(index%3))-.082;
    const radius=.401+.018*(index%3);
    const height=hit.y+offset;
    const dx=hit.x-sign*radius-start.x;
    for(let j=1;j<=end;j++){
      if(j<=flight){
        const f=j/flight,bend=Math.sin(Math.PI*f);
        // Leave each header toward the viewer before fanning out across
        // the lane. Extra height keeps the leads clear of the board face.
        const swing=row*(.215+.098*(2-index%3))+.085*Math.sin(f*8-t*5+index);
        line[j].set(start.x+dx*f,
          start.y+(height-start.y)*f+bend*swing,
          start.z+(hit.z-start.z)*f+bend*(.46+.19*Math.cos(t*3+index+f*6)));
      }else{
        const f=(j-flight)/(segments-flight),angle=f*(tau*1.24+index*.11);
        line[j].set(hit.x-sign*radius*Math.cos(angle),
          height-row*f*.119+.115*Math.sin(angle+index),
          hit.z+radius*Math.sin(angle));
      }
    }
    if(end<segments)line[end].lerp(line[end-1],end-segments*reveal);
    normal.set(0,1,0);
    for(let j=0;j<=end;j++){
      axis.subVectors(line[Math.min(j+1,end)],line[Math.max(j-1,0)]).normalize();
      binormal.crossVectors(axis,normal).normalize();
      normal.crossVectors(binormal,axis);
      const p=line[j];
      for(let k=0;k<sides;k++){
        const n=j*sides+k;
        edge.copy(normal).multiplyScalar(cos[k]).addScaledVector(binormal,sin[k]);
        normals.setXYZ(n,edge.x,edge.y,edge.z);
        positions.setXYZ(n,p.x+.027*edge.x,p.y+.027*edge.y,p.z+.027*edge.z);
      }
    }
    geo.setDrawRange(0,end*sides*6);
    normals.needsUpdate=positions.needsUpdate=true;
    tip.position.copy(line[end]);
    tip.quaternion.setFromUnitVectors(edge.set(0,0,1),axis);
    tube.material.opacity=unit(reveal*4);
  }
  return {draw,line};
}

// Batch lightning, its soft edges and sparks into one draw. Each segment
// has a white core, a blue edge and a falloff on both sides.
function discharge(T,group){
  const limit=900;
  const geo=new T.BufferGeometry(),indices=[];
  const vertices=new T.BufferAttribute(new Float32Array(limit*12*3),3);
  const colors=new T.BufferAttribute(new Float32Array(vertices.array.length),3);
  const profile=[[0,0,0],[0,.113,.345],[.91,1.85,2.1],[.91,1.85,2.1],[0,.113,.345],[0,0,0]];
  const widths=[-3,-1,-.32,.32,1,3];
  for(let i=0;i<limit*12;i+=12){
    for(let j=0;j<12;j++)colors.setXYZ(i+j,...profile[j%6]);
    for(let j=i;j<i+5;j++)indices.push(j,j+1,j+6,j+1,j+7,j+6);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',vertices.setUsage(T.DynamicDrawUsage));geo.setAttribute('color',colors);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,
    transparent:true,side:T.DoubleSide,depthWrite:false,fog:false,toneMapped:false}));
  mesh.material.forceSinglePass=true;
  mesh.name='Jhatka discharge';mesh.renderOrder=5;mesh.frustumCulled=false;group.add(mesh);
  let n=0;
  function stroke(a,b,r){
    if(r<=.0001||n>=limit)return;
    const x=b.x-a.x,y=b.y-a.y,k=r/(Math.hypot(x,y)||1);
    for(let j=0;j<6;j++){
      const dx=y*k*widths[j],dy=-x*k*widths[j];
      vertices.setXYZ(n*12+j,a.x+dx,a.y+dy,a.z+.035);
      vertices.setXYZ(n*12+j+6,b.x+dx,b.y+dy,b.z+.035);
    }
    n++;
  }
  function flush(){
    geo.setDrawRange(0,n*30);mesh.visible=n>0;
    if(n){
      vertices.clearUpdateRanges();vertices.addUpdateRange(0,n*36);vertices.needsUpdate=true;
    }
    n=0;
  }
  return {stroke,flush};
}

function smokeMap(c,w,h){
  for(let i=0;i<36;i++){
    const x=w*(.5+.257*Math.sin(i*15)),y=h*(.5+.224*Math.cos(i*19));
    const g=c.createRadialGradient(x,y,0,x,y,w*.23);
    g.addColorStop(0,'#ffffffc9');g.addColorStop(.6,'#ffffff66');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  }
}
function impact(c,w,h){
  c.translate(w/2,h/2);
  const g=c.createRadialGradient(0,0,4,0,0,w*.49);
  g.addColorStop(0,'#ffffff');g.addColorStop(.25,'#dfffff');g.addColorStop(.45,'#00eaff99');
  g.addColorStop(1,'#0b99ff00');c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  for(let i=0;i<27;i++){
    c.rotate(tau/27);
    c.fillStyle=i%2?'#ffffff':'#9fffff';
    const r=w*(.34+.15*Math.cos(i*9.5));
    c.beginPath();c.moveTo(-8,0);c.lineTo(0,13);c.lineTo(r,0);c.lineTo(0,-13);c.fill();
  }
}

export function prepareEffects(T,custom,errors){
  const root=new T.Group();root.name='Arduino Ka Jhatka';
  const {board,show}=arduino(T,custom),{panel,draw}=hologram(T);
  const floor=new T.Mesh(new T.PlaneGeometry(18,12),new T.MeshBasicMaterial({
    map:paint(T,2048,1536,court),transparent:true,depthWrite:false,toneMapped:false
  }));
  floor.rotation.x=-Math.PI/2;floor.position.y=.018;
  const dim=new T.Mesh(new T.PlaneGeometry(110,50),new T.MeshBasicMaterial({
    color:0x001329,transparent:true,depthWrite:false,toneMapped:false,fog:false
  }));
  dim.position.z=-1.8;
  root.add(floor,dim,board,panel);
  const xray=new T.MeshBasicMaterial({color:0x00deff,wireframe:true,toneMapped:false,fog:false});
  // On the dense rig the triangles are smaller than a pixel. Add CRT
  // scan lines to keep the wireframe legible on that silhouette too.
  xray.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight *= 0.62 + 0.38 * cos(1.57 * gl_FragCoord.y);
      #include <opaque_fragment>
    `);
  };
  const cables=pins.map((_,i)=>cable(T,root,i));
  const {stroke,flush}=discharge(T,root);
  function sprite(map,add=false){
    const s=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,fog:false,toneMapped:false,
      blending:add?T.AdditiveBlending:T.NormalBlending}));
    s.renderOrder=add?9:7;
    root.add(s);return s;
  }
  const star=paint(T,512,512,impact);
  const burst=sprite(star,true);
  const flash=sprite(star,true);
  const pulses=cables.map(()=>sprite(star,true));
  const smoke=paint(T,128,128,smokeMap);
  const clouds=Array.from({length:15},(_,i)=>{
    const puff=sprite(smoke);
    puff.material.color.setHex([0x252a3b,0x66758a,0xc6d8de,0xf1f9fa,0x424756][i%5]);
    return puff;
  });
  const labels=errors.map(text=>{
    const map=paint(T,640,96,(ctx,w,h)=>{
      ctx.fillStyle='#071423';ctx.strokeStyle='#82fffc';ctx.lineWidth=4;
      ctx.beginPath();ctx.roundRect(5,4,w-10,h-8,9);ctx.fill();ctx.stroke();
      ctx.fillStyle='#ffb646';ctx.fillRect(18,17,60,62);
      ctx.font='bold 54px monospace';ctx.fillStyle='#101521';ctx.fillText('!',32,68);
      ctx.fillStyle='#ebffff';ctx.font='bold 52px monospace';ctx.fillText(text,103,66,512);
    });
    const pop=sprite(map);
    pop.material.depthTest=false;pop.renderOrder=13;
    return pop;
  });

  const a=new T.Vector3(),b=new T.Vector3(),center=new T.Vector3();
  const chipPos=new T.Vector3(...chip),origin=new T.Vector3();
  function sparks(at,age,count,length){
    if(age<0||age>=1)return;
    for(let i=0;i<count;i++){
      const angle=tau*i/count+Math.sin(i*4)*.17;
      const dist=(.6+.32*Math.cos(i*7.9))*length;
      const x=Math.cos(angle)*dist,y=Math.sin(angle)*dist,z=Math.sin(angle*11)*.17;
      a.set(x*age,y*age-.23*age*age,z*age+.07).add(at);
      b.copy(a);b.x+=x*.18;b.y+=y*.18;
      stroke(a,b,.017*(1-age));
    }
  }
  function animate(t,state){
    const {hit,sign,light,ambient,reveal,opacity,upload,beat,shock,overload,after,retract,reduced}=state;
    floor.material.opacity=.86*ambient;dim.material.opacity=.77*ambient;
    show(opacity,beat,reduced);
    board.updateMatrixWorld(true);
    if(panel.visible)draw(upload);
    const seed=Math.floor(t*(reduced?5:26));
    const electricity=shock*(reduced?.54:1);
    light.color.setHex(0x00ecff);
    if(electricity){
      light.intensity=electricity*(reduced?1.5:1.45+.75*Math.cos(seed*5));
      light.position.copy(hit);light.position.z+=1.09;
    }else{
      light.position.copy(board.position);
      light.position.x-=sign*1.24;light.position.z+=1.28;
      light.intensity=2.8*opacity;
    }
    for(let i=0;i<cables.length;i++){
      const {line,draw}=cables[i];
      const extend=unit((reveal-.041*i)/.735)*(1-retract);
      draw(board,hit,sign,t,extend);
      const pulse=pulses[i];
      pulse.visible=extend===1&&upload>0&&upload<1;
      if(pulse.visible){
        const f=(beat*.32+i*.19)%1;
        const k=f*flight,j=Math.floor(k);
        pulse.position.lerpVectors(line[j],line[j+1],k-j);
        pulse.position.z+=.087;pulse.scale.setScalar(.23+.17*upload);
      }
      if(extend<.6)continue;
      sparks(line[flight],(reveal-.449-.041*i)*4.2,10,.72);
      if(!electricity)continue;
      a.copy(line[0]);
      for(let j=1;j<=segments;j++){
        const bend=j<=flight?.092:.047;
        b.copy(line[j]);b.y+=bend*wave(j+57*i,seed);b.x+=bend*wave(j*2+i,seed);
        stroke(a,b,(j<=flight?.012:.006)*electricity);a.copy(b);
      }
    }
    if(electricity){
      // Branching strokes wrap in front of and behind the shocked body.
      for(let i=0;i<9;i++){
        const angle=tau*(i+.29*wave(i,seed))/9;
        const dx=Math.cos(angle),dy=Math.sin(angle);
        a.set(hit.x+dx*.43,hit.y+dy*.74,hit.z+.3*Math.sin(i*2));
        for(let j=1;j<=12;j++){
          const f=j/12,d=.18*wave(j*j+i*17,seed);
          b.set(hit.x+dx*(.43+f*.82)+dy*d,hit.y+dy*(.74+f*.52)-dx*d,
            hit.z+.35*Math.sin(i*2+f*3));
          stroke(a,b,(.016-.009*f)*electricity);a.copy(b);
        }
      }
      sparks(hit,(t*3)%1,20,1.83);
    }
    for(let i=0;i<labels.length;i++){
      const label=labels[i],age=(overload-.36)/.64*labels.length-i;
      label.visible=age>0&&age<1;
      if(!label.visible)continue;
      label.position.set(hit.x-sign*.47,2.16+.132*age,.43);
      label.material.rotation=sign*.049;
      label.material.opacity=Math.min(1,age*7,(1-age)*6);
      const w=1.84+.13*Math.sin(Math.PI*age);
      label.scale.set(w,w*.15,1);
    }
    if(after>=0){
      center.copy(hit);
      origin.copy(chipPos).applyMatrix4(board.matrixWorld);
      sparks(origin,after/.61,41,1.64);
      sparks(center,after/.47,54,2.56);
    }
    burst.visible=flash.visible=after>=0&&after<.37;
    if(burst.visible){
      burst.position.copy(center);burst.position.z+=.64;
      burst.scale.setScalar(3.78+after*4.7);
      flash.position.copy(origin);flash.position.z+=.14;flash.scale.setScalar(1.78);
      burst.material.opacity=flash.material.opacity=falloff(after/.37)*(reduced?.28:1);
    }
    clouds.forEach((puff,i)=>{
      const age=after-.032*i;
      puff.visible=age>=0&&age<1.24;
      if(!puff.visible)return;
      const scatter=Math.cos(i*4.3),lift=1.18+.38*Math.sin(i*2);
      puff.position.set(origin.x+.61*scatter*age+.13*Math.sin(age*6+i),
        origin.y+lift*age+.1,origin.z+.29+.012*i);
      puff.material.rotation=i+age*scatter;
      puff.material.opacity=.93*unit((1.24-age)*1.7)*ambient;
      puff.scale.setScalar(.25+.74*Math.sqrt(age));
    });
    flush();
  }
  return {root,board,panel,xray,animate};
}
