import {playSuperClip} from './super-kit.js';
import {signature,retime} from './super-timing.js';

// Seconds on the baked fighter clip. Mouth offset is head-local in both rigs.
// The cinematic plays this baked timeline slower; keep the bake values fixed.
export const kesari = {duration:3.1, spit:2.267, mouth:[0,.022,.135], damage:40};


function sachet(T) {
  const canvas=document.createElement('canvas');
  canvas.width=384; canvas.height=480;
  const ctx=canvas.getContext('2d');
  const foil=ctx.createLinearGradient(0,0,384,0);
  for(const [x,color] of [[0,'#940813'],[.24,'#ff4325'],[.4,'#ed1011'],[.79,'#b40611'],[1,'#fc3d26']]){
    foil.addColorStop(x,color);
  }
  ctx.fillStyle=foil;
  ctx.fillRect(0,0,384,480);
  ctx.fillStyle='#ffc340';
  ctx.fillRect(0,26,384,9);ctx.fillRect(0,445,384,9);
  for(let x=0;x<384;x+=8){
    ctx.fillRect(x,0,3,23);ctx.fillRect(x,457,3,23);
  }
  ctx.strokeStyle='#ffdb65';ctx.lineWidth=8;
  ctx.beginPath();ctx.arc(192,231,158,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#ffdf6c';ctx.beginPath();
  ctx.moveTo(127,150);ctx.lineTo(107,87);ctx.lineTo(166,117);
  ctx.lineTo(192,65);ctx.lineTo(218,117);ctx.lineTo(277,87);ctx.lineTo(257,150);ctx.fill();
  ctx.fillStyle='#860814';ctx.fillRect(0,170,384,128);
  ctx.textAlign='center';ctx.fillStyle='#fffde7';ctx.font='1000 124px sans-serif';
  ctx.fillText('VIMAL',192,278,365);
  ctx.font='bold 47px serif';ctx.fillStyle='#ffdc65';ctx.fillText('KESARI',192,361);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const packet=new T.Mesh(new T.PlaneGeometry(.185,.224),
    new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));
  packet.name='Vimal sachet';
  packet.visible=false;
  return packet;
}

// Short filtered-noise envelopes, triggered only when crossing a cue.
function foley(ctx,cue){
  if(!ctx)return;
  const spray=cue==='spray', foil=cue==='foil';
  const duration=spray?.28:foil?.16:.085;
  const noise=ctx.createBuffer(1,Math.ceil(duration*ctx.sampleRate),ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const u=i/data.length;
    const pulse=spray?1:.25+.75*Math.cos(u*(foil?32:14))**6;
    data[i]=(Math.random()*2-1)*pulse*(1-u)**(spray?1:2)*(spray?.46:.32);
  }
  const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
  source.buffer=noise;
  filter.type='bandpass';
  const now=ctx.currentTime;
  filter.frequency.setValueAtTime(spray?4500:foil?6800:3200,now);
  filter.frequency.exponentialRampToValueAtTime(spray?520:1700,now+duration);
  source.connect(filter).connect(ctx.destination);
  source.start(now);
}

export function buildKesariSequence(T,owner,target,voice) {
  const group=new T.Group(), packet=sachet(T), dummy=new T.Object3D();
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
    new T.MeshBasicMaterial({toneMapped:false}),108);
  spray.frustumCulled=false;
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spray.count=0;
  const colors=[0xff6610,0xffab12,0xef3c0e,0xff7a08,0xffdf68];
  for(let i=0;i<spray.instanceMatrix.count;i++){
    const color=i<26?0xff5d08:i<52?0xffc02f:colors[i%colors.length];
    spray.setColorAt(i,new T.Color(color));
  }
  group.add(packet,spray);
  const skeleton=owner.userData.targetSkin?.skeleton;
  const wrist=skeleton?.getBoneByName('RightHand')||skeleton?.getBoneByName('Hand_R');
  const head=skeleton?.getBoneByName('Head');
  const origin=new T.Vector3(), destination=new T.Vector3(), mouth=new T.Vector3();
  const discard=new T.Vector3(), tip=new T.Vector3();
  const addDrop=(x,y,z,width,radius,angle=0)=>{
    dummy.position.set(x,y,z);
    dummy.scale.set(width,radius,radius);
    dummy.rotation.z=angle;
    dummy.updateMatrix();
    spray.setMatrixAt(spray.count++,dummy.matrix);
  };
  // A long shot releases sooner so contact always lands on the same beat.
  const gap=Math.abs(target.position.x-owner.position.x);
  const flight=Math.min(.86,.20+gap*.058), releaseAt=signature.hit-flight;
  // Finish the full six-second jingle on the spray, even at full range.
  const playing=new Set(),voiceAt=releaseAt-(voice?.duration??0);
  const clipAt=retime([
    [0,0],[1.15,.41],[1.64,.5],[2.8,1],[3.37,1.2],[4.09,1.44],
    [5.8,1.98],[6.22,2.1],[releaseAt,kesari.spit],
    [signature.hit,2.48],[8.34,2.7],[signature.duration,kesari.duration]
  ]);
  const s={key:'kesari',name:owner.userData.profile.superName,owner,target,group,
    duration:signature.duration,elapsed:0,time:0,clipAt,phase:'pocket'};
  let sign=owner.userData.facing, fired=false, resolved=false, thrown=false;
  s.frameCamera=(aspect,mid,wide)=>{
    const t=s.elapsed;
    const smooth=(a,b)=>T.MathUtils.smoothstep(t,a,b);
    const far=T.MathUtils.smoothstep(gap,2.7,6);
    const cast=smooth(0,.85)-smooth(5.63,releaseAt);
    // Track the jet over long distances instead of zooming out until the
    // packet and mouth are too small to see. Both end frames show the court.
    const track=far*(smooth(5.63,releaseAt)-smooth(8.21,signature.duration));
    const pan=smooth(releaseAt-.12,signature.hit-.03);
    const aim=T.MathUtils.lerp(owner.position.x+.74*sign,target.position.x-.47*sign,pan);
    const focus=mid+cast*(owner.position.x-mid+.15*sign)+track*(aim-mid);
    const span=wide+cast*(Math.max(2.13,1.9/aspect)-wide)
      +track*(Math.max(3.38,3.83/aspect)-wide);
    return {focus,span,lift:.33*cast+.19*track};
  };

  // Called after skinning, on the same clock as the fighter. The sachet
  // follows the actual hand all the way to the lip, including mirrored poses.
  s.update=(previous,onContact,audioCtx)=>{
    const t=s.time;
    if(s.previousElapsed<voiceAt&&s.elapsed>=voiceAt)playSuperClip(audioCtx,voice,playing,.52);
    s.phase=t<.44?'pocket':t<1.05?'draw':t<1.48?'pour':t<kesari.spit?'chew':resolved?'recover':'spit';
    spray.count=0;
    if(head)head.localToWorld(mouth.set(...kesari.mouth));
    else mouth.copy(owner.position).add(tip.set(sign*.15,2.28,.05));
    if(!fired)sign=Math.sign(target.position.x-owner.position.x)||sign;
    packet.visible=t>.4 && t<2.19;
    if(packet.visible){
      const tilt=T.MathUtils.smoothstep(t,.93,1.2)-T.MathUtils.smoothstep(t,1.39,1.63);
      const release=Math.max(0,t-1.66);
      if(!thrown){
        if(wrist)wrist.getWorldPosition(discard);
        else discard.copy(owner.position).lerp(mouth,.5+.5*T.MathUtils.smoothstep(t,.4,1.1));
        discard.x+=sign*(.108-.073*tilt);
        discard.y+=.12-.018*tilt;
        discard.z-=.046;
        thrown=release>0;
      }
      packet.position.copy(discard);
      packet.position.x-=sign*1.7*release;
      packet.position.y+=.38*release-5.1*release*release;
      packet.rotation.z=sign*(.1+tilt*2.1+release*12);
      packet.scale.setScalar(T.MathUtils.smoothstep(t,.4,.57)*(1-T.MathUtils.smoothstep(t,1.93,2.19)));
      if(t>1.1 && t<1.48){
        packet.localToWorld(tip.set(0,.12,0));
        for(let i=0;i<13;i++){
          const u=(i*.39+t*7)%1;
          addDrop(tip.x+(mouth.x-tip.x)*u,tip.y+(mouth.y-tip.y)*u*u+.015*Math.sin(i*4),
            mouth.z+.045,.012,.009);
        }
      }
    }
    if(previous<.47&&t>=.47)foley(audioCtx,'foil');
    for(const bite of [1.56,1.77,1.98])if(previous<bite&&t>=bite)foley(audioCtx,'crunch');
    if(s.elapsed>=releaseAt){
      if(!fired){
        fired=true;
        origin.copy(mouth);
        foley(audioCtx,'spray');
      }
      const height=target.userData.crouching?1:1.55;
      if(!resolved){
        destination.copy(target.position);
        destination.x-=sign*.14;
        destination.y+=height;
        destination.z+=.14;
        if(s.elapsed>=signature.hit){
          resolved=true;
          onContact(height);
        }
      }
      const age=s.elapsed-releaseAt;
      const dx=destination.x-origin.x, dy=destination.y-origin.y;
      const arc=.17+Math.max(0,Math.abs(dx)-2)*.115;
      const length=Math.max(.048,Math.abs(dx)*.24/flight/26*.81);
      for(let i=0;i<78;i++){
        const delay=(i%26)/26*.24, u=(age-delay)/flight;
        if(u<0||u>=1)continue;
        const ripple=.008*Math.sin(u*16+t*22);
        const size=.016+.016*u+.006*Math.sin(delay*30);
        const center=origin.y+u*dy+arc*u*(1-u)+ripple;
        const angle=Math.atan2(dy+arc*(1-2*u),dx);
        const z=origin.z+(destination.z-origin.z)*u;
        if(i<52){
          // Overlapping tapered segments with a thinner highlight along the crest.
          const highlight=i>=26;
          addDrop(origin.x+u*dx,center+(highlight?size*.49:0),z+(highlight?size:0),
            length,highlight?.006:size,angle);
        }else{
          const radius=.006+.01*(i%4)/3;
          addDrop(origin.x+u*dx,center+(.02+.14*u)*Math.sin(i*7.72),z+.02*Math.cos(i),
            radius*2.3,radius,angle);
        }
      }
      const after=age-flight;
      if(after>=0 && after<.38){
        for(let i=0;i<30;i++){
          const a=i*2.4, r=after*(.65+(i%7)*.26);
          const size=.031*(1-after/.38);
          addDrop(destination.x+r*Math.cos(a),destination.y+r*Math.sin(a)-3.4*after*after,
            destination.z+.13,size*2.2,size,a);
        }
      }
    }
    spray.instanceMatrix.needsUpdate=true;
  };
  s.cleanup=()=>{for(const source of playing)source.stop();playing.clear();};
  return s;
}
