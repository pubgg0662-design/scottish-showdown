import {paint} from './gud-art.js';
import {seeded,fractures,impactInk,flare} from './campus-art.js';

const tau=Math.PI*2;
const unit=x=>Math.max(0,Math.min(1,x));

// One ribbon contains the tapered core, colored blade and translucent
// afterglow. A single instanced draw handles the entire flurry.
function blade(T,palette,curve){
  const geo=new T.BufferGeometry(),xyz=[],rgba=[],indices=[];
  const colors=[new T.Color(palette.scarlet),new T.Color(palette.ember),new T.Color(palette.core)];
  const widths=[-5,-1,-.32,.32,1,5];
  for(let i=0;i<=20;i++){
    const f=i/20,x=f-.5,taper=Math.sin(f*Math.PI)**.81;
    for(let j=0;j<6;j++){
      xyz.push(x,curve*taper*taper+widths[j]*taper,0);
      const side=Math.min(j,5-j);
      rgba.push(...colors[side].toArray(),side===0?0:side===1?.88:1);
      if(i&&j){
        const n=i*6+j;
        indices.push(n-7,n-1,n,n-7,n,n-6);
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));geo.setIndex(indices);
  return geo;
}
function shardGeometry(T,palette){
  const geo=new T.BufferGeometry(),points=[],colors=[];
  const corners=[[0,1,.06],[-.38,-.48,.17],[.58,-.82,-.06]];
  for(let i=0;i<3;i++){
    points.push(...corners[i],...corners[(i+1)%3],0,0,.25);
    const color=new T.Color(i===0?palette.scarlet:i===1?palette.night:palette.trim);
    colors.push(...color.toArray(),...color.toArray(),...new T.Color(palette.night).toArray());
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}

export function campusStrikes(T,root,c,palette){
  const rand=seeded(996),temp=new T.Object3D();
  function batch(geometry,count,name,additive=true){
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      toneMapped:false,fog:false,side:T.DoubleSide,blending:additive?T.AdditiveBlending:T.NormalBlending});
    material.forceSinglePass=true;
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.name='Campus • '+name;mesh.frustumCulled=false;root.add(mesh);mesh.renderOrder=6;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  const strikes=Array.from({length:c.slashCount},(_,i)=>({
    start:i/c.slashCount,duration:.044+rand()*.044,
    angle:(rand()-.5)*2.82,tilt:rand()-.5,x:(rand()-.5)*.54,y:(rand()-.5)*1.44,
    z:i%3?.25+rand()*.29:-.52,span:1.6+rand()*4.92,width:i%5?.008+rand()*.013:.038
  }));
  const blades=batch(blade(T,palette,2.24),c.slashCount,'slash barrage');
  const sparks=batch(blade(T,palette,0),c.slashCount*3,'strike sparks');
  const cross=batch(blade(T,palette,0),2,'final X');
  cross.renderOrder=15;
  const shards=batch(shardGeometry(T,palette),c.shards,'broken glass',false);
  shards.renderOrder=18;
  const paths=Array.from({length:c.shards},(_,i)=>{
    const angle=i*2.4,dist=2+rand()*9;
    return {x:dist*Math.cos(angle),y:dist*Math.sin(angle)*.62,z:rand()*4.36,
      delay:rand()*.182,size:.066+rand()**2*.55,spin:(rand()-.5)*14};
  });
  const flareMap=paint(T,256,256,flare);
  const impact=new T.Sprite(new T.SpriteMaterial({map:flareMap,transparent:true,blending:T.AdditiveBlending,
    depthTest:false,depthWrite:false,toneMapped:false,fog:false}));
  impact.renderOrder=14;root.add(impact);
  function panel(map,order,additive){
    const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map,toneMapped:false,fog:false,transparent:true,depthTest:false,depthWrite:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending
    }));
    m.renderOrder=order;root.add(m);return m;
  }
  const cracks=panel(paint(T,1024,768,fractures),17,true);
  const ink=panel(paint(T,1024,768,impactInk),12,false);
  const white=panel(null,19,false);
  const projected=new T.Vector3();
  // Screen-space impact planes follow the final camera including hit-stop
  // and shake. Project the fracture origin onto the actual target.
  function align(camera,hit){
    if(!ink.visible&&!cracks.visible&&!white.visible)return;
    camera.updateMatrixWorld();
    projected.copy(hit).project(camera);
    const height=2*Math.tan(camera.fov*Math.PI/360),width=height*camera.aspect;
    for(const plane of [cracks,ink,white]){
      if(!plane.visible)continue;
      const full=plane===white;
      plane.quaternion.copy(camera.quaternion);
      plane.position.set(full?0:projected.x*width*.5,full?0:projected.y*height*.5,-1);
      plane.position.applyQuaternion(camera.quaternion).add(camera.position);
      plane.scale.set(full?width*1.01:width*2.04,full?height*1.01:height*2.04,1);
    }
  }
  function place(mesh,n,x,y,z,azimuth,yaw,length,width){
    temp.position.set(x,y,z);
    temp.rotation.set(0,yaw,azimuth,'ZYX');
    temp.scale.set(length,width,1);temp.updateMatrix();mesh.setMatrixAt(n,temp.matrix);
  }
  function flush(mesh,count){
    mesh.visible=count>0;mesh.count=count;
    if(count){
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,count*16);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function update({t,hit,barrage,finale,after,faded,burst,sealFlash,reduced}){
    let n=0,m=0;
    if(barrage>0&&barrage<1)for(const cut of strikes){
      const age=(barrage-cut.start)/cut.duration;
      if(age<0||age>=1)continue;
      const size=Math.sin(age*Math.PI),d=(age-.44)*cut.span*.63;
      const x=hit.x+cut.x,y=hit.y+cut.y,z=hit.z+cut.z;
      place(blades,n++,x+d*Math.cos(cut.angle),y+d*Math.sin(cut.angle),z,cut.angle,cut.tilt,
        cut.span*(.23+.77*size),cut.width*size*(reduced?.48:1));
      for(let i=0;i<3;i++){
        const a=cut.angle+i*2.31+1.03;
        place(sparks,m++,x+Math.cos(a)*age*.79,y+Math.sin(a)*age*.79,z+.1,
          a,0,.28*size,.012*(1-age));
      }
    }
    flush(blades,n);flush(sparks,m);
    const crossPower=finale*(1-unit(after/.36));
    if(crossPower>0){
      for(let i=0;i<2;i++){
        const power=unit(finale*1.52-i*.48);
        place(cross,i,hit.x,hit.y,hit.z+.6,(i?1:-1)*.53,0,14*power,
          (.042+.048*burst)*power);
      }
      cross.material.opacity=1-unit(after/.33);
    }
    flush(cross,crossPower>0?2:0);
    impact.visible=crossPower>0||n>0;
    if(impact.visible){
      impact.position.copy(hit);impact.position.z+=.58;
      impact.scale.setScalar(crossPower>0?1.43+2.32*burst:.74);
      impact.material.opacity=crossPower>0?crossPower:.56+.28*Math.sin(t*110);
    }
    ink.visible=burst>0;ink.material.opacity=burst*(reduced?.29:1);
    white.visible=sealFlash>0||burst>.91;
    white.material.opacity=reduced?0:Math.max(sealFlash*.94,unit((burst-.91)*11)*.061);
    cracks.visible=after>=0&&after<.71;
    cracks.material.opacity=unit(1-after/.71)*(reduced?.35:.9);
    let count=0;
    if(after>=0&&faded<1)for(const shard of paths){
      const age=after-shard.delay;
      if(age<0)continue;
      const travel=1-Math.exp(-age*3.15);
      temp.position.set(hit.x+shard.x*travel,hit.y+shard.y*travel+.84*age-2.06*age*age,hit.z+.41+shard.z*travel);
      temp.rotation.set(shard.x+age*shard.spin,age*shard.spin,shard.y+age*3.8);
      temp.scale.setScalar(shard.size*(1-faded)*(.44+travel));
      temp.updateMatrix();shards.setMatrixAt(count++,temp.matrix);
    }
    shards.material.opacity=1-faded;flush(shards,count);
  }
  return {update,align};
}
