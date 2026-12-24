import {signature,retime} from './super-timing.js';
import {playSuperClip} from './super-kit.js';

// Cue times on the original baked clips, before cinematic retiming.
export const gud = {
  lift:.72, reveal:1.91, drop:2.68, contact:2.94, floor:3.21, duration:4.45,
  damage:40, close:1.65
};

import {paint,sky,star,circle,trail,burst,thud,sugarBlock} from './gud-art.js';
import {meteorSound} from './meteor-sound.js';

const tau=Math.PI*2;
const unit=n=>Math.max(0,Math.min(1,n));
const progress=(t,a,b)=>unit((t-a)/(b-a));
function ease(t,a,b){
  const x=progress(t,a,b);
  return x*x*(3-2*x);
}
const mix=(a,b,t)=>a+(b-a)*t;

// Repeated upward impulses lift the rival, followed by a short suspended
// look up. A single acceleration drives both the victim and the block down.
export function churaHeight(t,startY){
  function hop(a,b,start,end,extra){
    const x=progress(t,a,b);
    return mix(start,end,x)+4*x*(1-x)*extra;
  }
  if(t<1.37)return hop(gud.lift,1.37,startY,.52,.86);
  if(t<1.95)return hop(1.37,1.95,.52,.7,.68);
  if(t<2.56)return hop(1.95,2.56,.7,.8,.42);
  return .8*(1-progress(t,gud.contact,gud.floor)**1.35);
}

function whirlwind(T,group,rand){
  const tmp=new T.Object3D();
  const flakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:1,emissive:0x59431a,flatShading:true,fog:false}),185);
  flakes.name='Chura • toasted rice flakes';
  flakes.frustumCulled=false;
  flakes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const grains=Array.from({length:flakes.count},(_,i)=>{
    flakes.setColorAt(i,new T.Color([0xfff6cb,0xffdda0,0xffb24d,0xfffffa][i%4]));
    return {phase:rand(),angle:rand()*tau,speed:rand(),size:.06+rand()*.061};
  });
  group.add(flakes);
  // Tapered strips actually spiral around the rival, so the mesh occludes
  // the backs of the spirals and the front edges pass across the body.
  const steps=76;
  const ribbons=Array.from({length:6},(_,i)=>{
    const geo=new T.BufferGeometry(),indices=[];
    const pos=new T.BufferAttribute(new Float32Array((steps+1)*6),3);
    pos.setUsage(T.DynamicDrawUsage);
    for(let j=0;j<2*steps;j+=2)indices.push(j,j+1,j+2,j+2,j+1,j+3);
    geo.setAttribute('position',pos);geo.setIndex(indices);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
      color:i%2?0xffba3b:0xfff7cf,side:T.DoubleSide,depthWrite:false,
      fog:false,toneMapped:false,transparent:true
    }));
    mesh.frustumCulled=false;
    group.add(mesh);
    return mesh;
  });
  return (t,height,spin)=>{
    const power=ease(t,.4,.92)*(1-ease(t,2.6,3.04));
    const ramp=ease(t,.51,1.28);
    const top=.48+height*ramp;
    for(const [i,strip] of ribbons.entries()){
      strip.visible=power>0;
      if(!strip.visible)continue;
      const p=strip.geometry.attributes.position;
      strip.material.opacity=power*(i%2?.76:.91);
      for(let j=0;j<=steps;j++){
        const k=j/steps,y=(k*.62+(i%3)*.18);
        const a=spin*8.1-i*2.07+tau*k*1.19;
        const radius=(.38+.63*y)*(.45+.55*power);
        const width=(i%2?.064:.029)*Math.sin(Math.PI*k)**1.3;
        const x=Math.cos(a)*radius,z=Math.sin(a)*radius;
        const h=.055+y*top+.09*Math.sin(a);
        p.setXYZ(j*2,x,h-width,z);
        p.setXYZ(j*2+1,x,h+width,z);
      }
      p.needsUpdate=true;
    }
    const burst=Math.max(0,t-gud.contact);
    flakes.visible=t>.4&&t<3.89;
    if(!flakes.visible)return;
    grains.forEach(({phase,angle,speed,size},i)=>{
      const age=spin-.4;
      const y=(phase+age*(.58+speed*.49))%1;
      const a=angle+age*(7.2+speed*2.42);
      const r=.32+.5*y+.45*speed+burst*(1+speed*2.4);
      tmp.position.set(Math.cos(a)*r,
        Math.max(.025,.055+y*top+burst*(speed*3-8*burst)),Math.sin(a)*r);
      const scale=size*(burst>0?1-ease(burst,.22,.86):ease(t,.4,.78))*(.34+.66*Math.sin(y*Math.PI));
      tmp.scale.set(scale,scale*.44,scale*.147);
      tmp.rotation.set(phase*tau+t*11,a+Math.PI*.5,.44*Math.sin(2*a)+.32);
      tmp.updateMatrix();
      flakes.setMatrixAt(i,tmp.matrix);
    });
    flakes.instanceMatrix.needsUpdate=true;
  };
}

function shatter(T,group,rand){
  const tmp=new T.Object3D();
  const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({roughness:1,flatShading:true,fog:false}),76);
  chips.name='Gud • fragments';
  chips.frustumCulled=false;
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const debris=Array.from({length:chips.count},(_,i)=>{
    chips.setColorAt(i,new T.Color([0xb5480f,0xffb322,0xfe8210,0xe46819][i%4]));
    const a=rand()*tau,r=1.35+rand()*2.7;
    return {x:Math.cos(a),z:Math.sin(a),speed:r,up:rand()*5+.4,size:.038+.165*rand()**2};
  });
  group.add(chips);
  return (t,y)=>{
    chips.visible=t>0&&t<1.15;
    if(!chips.visible)return;
    debris.forEach(({x,z,speed,up,size},i)=>{
      const hit=(up+Math.sqrt(up*up+40*y))/20;
      const floorTime=Math.max(0,t-hit);
      const r=.34+speed*(Math.min(t,hit)+.3*floorTime);
      const h=t<hit?y+t*(up-10*t):floorTime*(up*.41-9*floorTime);
      const a=size*(1-ease(t,.55+size,1.15));
      tmp.position.set(r*x,Math.max(0,h)+a*.58,r*z*.65);
      tmp.rotation.set(i+t*speed*3,i+t*4,t*8);
      tmp.scale.set(a*1.3,a*.79,a);
      tmp.updateMatrix();chips.setMatrixAt(i,tmp.matrix);
    });
    chips.instanceMatrix.needsUpdate=true;
  };
}

export function buildGudMeteor(T,owner,target,reduced,voice){
  const playing=new Set();
  const sign=owner.userData.facing,dx=Math.abs(target.position.x-owner.position.x);
  const caught=dx<=gud.close||!target.userData.blocking;
  const group=new T.Group();
  group.name='Gud Meteor';
  group.position.set(target.position.x,0,target.position.z);
  // At opposite edges, give the column time to travel before it lifts
  // the rival. Shorten the intervals between hops to keep the same impact.
  const far=ease(dx,2.7,5.6);
  const clipAt=retime([
    [0,0],[.54,.28],[1.38,.67],[1.76+.82*far,gud.lift],
    [3.03+.51*far,1.37],[4.34+.24*far,1.95],[5.98,2.56],
    [6.85,gud.drop],[signature.hit,gud.contact],[7.65,gud.floor],
    [8.31,3.74],[signature.duration,gud.duration]
  ]);
  const s={owner,target,key:'gud-meteor',name:owner.userData.profile.superName,group,
    elapsed:0,time:0,clipAt,duration:signature.duration,phase:'summon',startX:owner.position.x,
    stepBack:sign*Math.max(0,1.8-dx),caught,contactY:0};
  // Seeded variation keeps the arrangement consistent from frame to frame.
  let seed=741;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function card(draw,w,h){
    const map=paint(T,w,h,(...args)=>draw(...args,rand));
    const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map,transparent:true,toneMapped:false,depthWrite:false,fog:false
    }));
    group.add(plane);
    return plane;
  }
  const backdrop=card(sky,1536,768);
  backdrop.position.z=-1.62;
  const floor=new T.Mesh(new T.PlaneGeometry(36,36),new T.MeshBasicMaterial({
    color:0x1c0d31,transparent:true,depthWrite:false,toneMapped:false,fog:false
  }));
  group.add(floor);
  floor.rotation.x=-Math.PI/2;floor.position.y=.027;
  const seal=card(circle,576,576);
  seal.rotation.x=-Math.PI/2;seal.position.y=.04;
  seal.renderOrder=1;
  // Keep moving foreground effects in front of the flat ground tint.
  floor.renderOrder=-1;
  const glow=card(star,256,256);
  glow.material.blending=T.AdditiveBlending;
  const wrist=owner.userData.targetSkin?.skeleton.getBoneByName('RightHand');
  const head=target.userData.targetSkin?.skeleton.getBoneByName('Head');
  const point=new T.Vector3();
  const column=new T.Group();
  group.add(column);
  const whirls=whirlwind(T,column,rand);
  const travel=t=>ease(t,1.32,2.62);
  const sugar=sugarBlock(T,rand);
  group.add(sugar);
  const tail=card(trail,512,512);
  const chips=shatter(T,group,rand);
  const crash=card(burst,720,480);
  const word=card(thud,768,480);
  word.renderOrder=5;
  const shock=new T.Mesh(new T.RingGeometry(.89,1,64),
    new T.MeshBasicMaterial({color:0xffef9c,toneMapped:false,transparent:true,
      depthWrite:false,side:T.DoubleSide,fog:false}));
  shock.rotation.x=-Math.PI/2;shock.position.y=.055;
  group.add(shock);

  s.frameCamera=(aspect,mid,wide)=>{
    const t=s.elapsed;
    const gap=Math.abs(target.position.x-owner.position.x);

    const intro=ease(t,0,.67);
    const track=travel(t);
    const outro=ease(t,8.14,signature.duration);
    const open=track-outro;
    const cast=intro-track;
    const high=ease(t,3.66,5.28)-ease(t,7.32,8.32);
    // At long range pan from the caster to the actual landing site. Framing
    // the entire court throughout would make both fighters tiny on a phone.
    const center=group.position.x-sign*Math.min(.42*gap,.88);
    const width=Math.min(gap,2.65)+3.24;
    const fit=Math.max(width/aspect,4.68+high*1.96);
    const close=Math.max(2.14,1.97/aspect);
    const focus=reduced?mid:mid+cast*(owner.position.x+.17*sign-mid)+open*(center-mid);
    const span=reduced?Math.max(wide,fit):wide+cast*(close-wide)+open*(fit-wide);
    // Overscan on the travelling shot keeps the graphic behind the action.
    const size=Math.max(10,width/aspect+4,aspect*4.6,far*(span+4),far*span*aspect*.79);
    backdrop.scale.set(size*2,size,1);
    backdrop.position.set(focus-group.position.x,size*.162,-1.62);
    return {focus,span,lift:.42*cast+.56*open+.83*high};
  };

  const breakAt=caught?gud.floor:gud.contact;
  s.update=(last,audio)=>{
    const t=s.time;
    // Even a crossover that started just before activation stays targeted.
    group.position.set(target.position.x,0,target.position.z);
    s.phase=t<gud.lift?'summon':t<gud.reveal?'whirlwind':t<gud.drop?'meteor':
      t<gud.contact?'drop':t<gud.floor+.42?'impact':'recover';
    // Keep the quiet opening. The two phrases then line up with the lift
    // and reveal, before the drop and impact sounds take over.
    if(s.previousElapsed===0&&s.elapsed>0)playSuperClip(audio,voice,playing,1.8);
    meteorSound(audio,last,t,gud,caught,playing,Boolean(voice));
    const dark=ease(t,.04,.43)-ease(t,3.31,4.21);
    s.coverStage=dark>=.99;
    backdrop.material.opacity=.995*dark;
    backdrop.visible=dark>0;
    floor.material.opacity=dark;
    floor.visible=dark>0;
    seal.material.opacity=ease(t,.38,.77)-ease(t,3.22,3.71);
    seal.scale.setScalar(3.08*ease(t,.36,.84));
    seal.rotation.z=s.elapsed*.92;
    glow.visible=t<gud.drop;
    if(glow.visible){
      if(wrist)glow.position.copy(wrist.getWorldPosition(point)).sub(group.position);
      else glow.position.set(owner.position.x-group.position.x,2.5,0);
      glow.position.z+=.2;glow.position.y+=.12;glow.position.x+=sign*.055;
      // Carry the forming whirl from the palm to the target so a full-
      // width pan always has a moving subject, even between opposite corners.
      const travelTime=travel(s.elapsed-.048);
      const away=far*(1-travelTime);
      const arc=far*Math.sin(Math.PI*travelTime);
      column.position.set(glow.position.x*away,glow.position.y*away+.29*arc,0);
      column.scale.setScalar(1-.84*away);
      glow.position.x*=1-far*travelTime;
      glow.position.y=mix(glow.position.y,1.53,far*travelTime)+arc*.43;
      glow.rotation.z=t*.9;
      const pulse=1+.17*Math.sin(t*11);
      glow.scale.setScalar((.51+.27*(1-ease(t,.74,1.14)))*pulse);
      glow.material.opacity=(ease(t,.36,.65)-ease(t,2.46,gud.drop))*
        (1-far*ease(s.elapsed,2.07,2.51));
    }
    whirls(t,caught?2.1+target.position.y:1.9,Math.min(s.elapsed,signature.hit)*.77);
    // Sample the head during the held flinch. Freeze the contact plane
    // before the fall so the heavy block keeps a perfectly vertical path.
    if(t<gud.contact||!s.contactY){
      s.contactY=head?head.getWorldPosition(point).y+.18:target.position.y+2.49;
    }
    const approach=ease(t,gud.reveal,2.48);
    const drop=progress(t,gud.drop,gud.contact)**2;
    const smash=progress(t,gud.contact,gud.floor)**1.35;
    const hover=3.19+.08*Math.sin(s.elapsed*5.5);
    const bottom=mix(6.35,hover,approach)*(1-drop)+s.contactY*drop;
    const height=mix(bottom,.075,caught?smash:0);
    sugar.visible=t>=gud.reveal&&t<breakAt+.045;
    if(sugar.visible){
      sugar.rotation.set(-.115*(1-drop),sign*(-.18+approach*.27),-.082*sign*(1-drop));
      const squash=1-.28*ease(t,breakAt-.065,breakAt);
      sugar.scale.set(1+(1-squash)*.52,squash,1);
      sugar.position.y=height+.665*squash;
    }
    tail.visible=sugar.visible&&t<breakAt;
    tail.position.set(0,height+2.26,-.54);
    tail.scale.set(2.32,3.38,1);
    tail.material.opacity=.53+.25*Math.sin(16*s.elapsed)+drop*.38;
    const age=t-breakAt;
    chips(age,caught?.5:s.contactY+.39);
    shock.visible=age>=0&&age<.51;
    shock.scale.setScalar(.42+3.63*(1-(1-unit(age/.51))**2));
    shock.material.opacity=1-ease(age,.05,.51);
    const sinceHit=t-gud.contact;
    crash.visible=sinceHit>=0&&sinceHit<.55;
    if(crash.visible){
      // Two distinct bursts, at the head and at the ground on shatter.
      const landing=caught&&age>=0;
      const pulse=landing?age:sinceHit;
      const spread=1+ease(pulse,0,.21)*.43;
      crash.position.set(0,landing?.15:s.contactY,-.81);
      crash.scale.set((landing?5.86:4.44)*spread,(landing?1.96:2.39)*spread,1);
      crash.material.opacity=(reduced?.5:1)*(1-ease(pulse,.02,.24));
    }
    word.visible=t>=gud.contact&&t<3.73;
    if(word.visible){
      const size=reduced?1:1+.16*(1-ease(t,gud.contact,3.09));
      word.position.set(-sign*2.02,2.91-.74*ease(t,gud.floor,3.7),.65);
      word.scale.set(2.42*size,1.51*size,1);
      word.material.opacity=1-ease(t,3.4,3.73);
    }
  };
  s.cleanup=()=>{
    for(const source of playing)source.stop();
    playing.clear();
  };
  s.update(0,null);
  return s;
}
