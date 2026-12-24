import {bapuEffects,bapuSound} from './bapu-fx.js';
import {retime} from './super-timing.js';
import {playSuperClip} from './super-kit.js';

// All cues are seconds from activation. The caster clip has its own baked
// timestamps, so moving a phase here also retimes the gesture that goes with it.
export const bapu={
  title:'REANIMATION JUTSU',banner:1.30,start:.32,storm:3,bolts:[3.08,3.64,4.23],
  reveal:4.5,charge:5.3,fire:5.8,pulses:[5.8,6.1,6.4,6.7],climax:7,fade:7.2,end:8.8,
  tick:4,finisher:24
};
const c=bapu;
const unit=x=>Math.max(0,Math.min(1,x));
const fraction=(t,a,b)=>unit((t-a)/(b-a));
function ease(t,a,b){
  const x=fraction(t,a,b);
  return x*x*(3-2*x);
}
const lerp=(a,b,k)=>a+(b-a)*k;

function twilight(T,scene,group){
  const night=new T.Color(0x131530);
  const fog=scene.fog.color.clone();
  const lights=scene.children.filter(o=>o.isLight).map(light=>({
    light,color:light.color.clone(),power:light.intensity,
    tint:new T.Color(light.isHemisphereLight?0x8799fa:light.position.z<0?0x729bff:0xb6bfff)
  }));
  // Cover the unlit sky texture and distant signage behind the fighters.
  const sky=new T.Mesh(new T.PlaneGeometry(120,65),new T.MeshBasicMaterial({
    color:0x080920,transparent:true,depthWrite:false,fog:false,toneMapped:false
  }));
  sky.position.z=-2;sky.renderOrder=0;group.add(sky);
  return (dark,flash)=>{
    sky.visible=dark>0;
    sky.material.opacity=.94*dark*(1-flash);
    scene.fog.color.copy(fog).lerp(night,dark);
    for(const {light,color,power,tint} of lights){
      const rim=light.position.z<0;
      light.color.copy(color).lerp(tint,dark);
      light.intensity=power*(1-dark*(rim?.23:.77)+flash*1.5);
    }
  };
}

// Three builds a different program for each combination of scene lights.
// Compile the storm shaders for this matchup before the clock starts.
export async function warmBapu(T,scene,camera,renderer,figure,composer){
  if(!figure.effects){
    figure.effects=new T.Group();
    figure.fx=bapuEffects(T,figure.effects,figure);
    figure.effects.add(figure.pivot);
    figure.effects.traverse(node=>{
      if(node.material?.map)renderer.initTexture(node.material.map);
    });
  }
  const previous=renderer.getRenderTarget();
  scene.add(figure.effects);
  try{
    // Bloom uses a linear render target. Warm that pass too if it is enabled.
    const ready=[renderer.compileAsync(scene,camera)];
    if(composer){
      renderer.setRenderTarget(composer.readBuffer);
      ready.push(renderer.compileAsync(scene,camera));
    }
    await Promise.all(ready);
  }finally{
    renderer.setRenderTarget(previous);
    figure.effects.removeFromParent();
  }
}

export function buildBapu(T,scene,owner,target,figure,reduced){
  const group=new T.Group();
  group.name='Bapu • air sketch';
  const {pivot,plane,eyes,head,effects,fx,anthem}=figure;
  const playing=new Set();
  // The beat returns 5.26 s into the edit, just as the eyes light up.
  const anthemAt=Math.max(0,c.charge-5.26);
  const sign=owner.userData.facing;
  const initialX=owner.position.x,otherX=target.position.x;
  const gap=Math.abs(initialX-otherX);
  // Make room for the apparition even if the caster is pinned to a wall.
  const retreat=Math.min(5.75+sign*initialX,Math.max(0,3.65-gap));
  const spread=Math.max(0,3.65-gap-retreat);
  pivot.scale.x=sign;
  group.add(effects);
  const lights=twilight(T,scene,group);
  // Sanjay's base mesh carries a briefcase in his writing hand.
  const props=[];
  owner.userData.model?.traverse(node=>{
    if(node.visible&&['Bag_Black','Gold'].includes(node.material?.name)){
      props.push(node);node.visible=false;
    }
  });
  const handBone=owner.userData.targetSkin?.skeleton.getBoneByName('RightHand');
  const skeleton=target.userData.targetSkin?.skeleton;
  const chest=skeleton?.getBoneByName('Chest')||skeleton?.getBoneByName('Spine2');
  const pen=new T.Vector3(),hand=new T.Vector3(),mid=new T.Vector3(),hit=new T.Vector3();
  const origins=eyes.map(()=>new T.Vector3());
  const s={owner,target,key:'bapu',name:owner.userData.profile.superName,group,
    phase:'sketch',elapsed:0,time:0,duration:c.end,
    clipAt:retime([[0,0],[c.start,.32],[c.storm,3],[c.reveal,4.5],[c.charge,5.3],
      [c.fire,5.8],[c.climax,7],[c.fade,7.2],[c.end,8.8]])};
  const center=pivot.position;
  s.prepare=()=>{
    const t=s.elapsed;
    const step=ease(t,0,.48);
    owner.position.x=initialX-sign*retreat*step;
    if(t<c.fire)target.position.x=otherX+sign*spread*step;
    center.set(owner.position.x+sign*1.59,1.53+.042*Math.sin(3.9*t)+.17*ease(t,c.storm,c.charge),0);
    center.y+=.35*ease(t,c.fade,c.end);
  };
  s.prepare();

  s.frameCamera=(aspect,midpoint,wide)=>{
    const t=s.elapsed;
    const pair=Math.abs(target.position.x-owner.position.x);
    const full=Math.max(4.06,(pair+2.18)/aspect);
    if(reduced){
      const settle=ease(t,c.fade,c.end);
      return {focus:midpoint,span:lerp(Math.max(wide,full),wide,settle),lift:.38*(1-settle)};
    }
    // Close side shot, widening orbit, portrait under the cone, then follow
    // the beam across the court. The camera settles before releasing input.
    const orbit=ease(t,.84,c.storm),focusIn=ease(t,c.storm+.32,c.reveal);
    const close=ease(t,c.charge-.02,c.fire-.14);
    const shoot=ease(t,c.fire-.11,c.fire+.47);
    const finish=ease(t,c.fire+.51,c.climax);
    const recoil=ease(t,c.climax,c.fade+.23);
    const out=ease(t,c.fade+.3,c.end-.27);
    let focus=lerp(owner.position.x+sign*.81,midpoint,orbit);
    let span=lerp(Math.max(2.97,3.44/aspect),full,orbit);
    let lift=lerp(.59,.4,orbit);
    focus=lerp(focus,center.x+.055*sign,focusIn);
    span=lerp(span,Math.max(2.97,1.92/aspect),focusIn);
    lift=lerp(lift,center.y-1.12,focusIn);
    focus=lerp(focus,center.x+sign*.20,close);
    span=lerp(span,Math.max(1.25,1.13/aspect),close);
    lift=lerp(lift,center.y-.35,close);
    const range=Math.abs(target.position.x-center.x);
    const width=Math.min(range,Math.max(4.2,aspect*6.1));
    const beamX=target.position.x-sign*(width*.5)*(1-finish*.69);
    focus=lerp(focus,beamX,shoot);
    span=lerp(span,lerp(Math.max(3.95,(width+2.22)/aspect),Math.max(3.71,3.18/aspect),finish),shoot);
    lift=lerp(lift,.55,shoot);
    // Widen as the target takes off. Keep both the dissolving summon and
    // the landing in shot, including a launch toward the edge of the court.
    const lead=target.userData.action==='knockdown'?1.25*(1-ease(t,c.fade+.43,c.fade+.87)):0;
    focus=lerp(focus,(center.x+target.position.x+sign*lead)/2,recoil);
    span=lerp(span,Math.max(4.95,(range+lead+3.34)/aspect),recoil);
    lift=lerp(lift,.74,recoil);
    return {focus:lerp(focus,midpoint,out),span:lerp(span,wide,out),lift:lift*(1-out),
      orbit:sign*.57*Math.sin(orbit*Math.PI)};
  };

  // Aim the tracing plane and the posed skin along the same viewing ray.
  // At the reveal, their projection matches the preload camera exactly.
  const facing=new T.Quaternion(),view=new T.Quaternion();
  s.update=(camera,audio)=>{
    const t=s.elapsed;
    s.phase=t<c.storm?'sketch':t<c.reveal?'storm':t<c.charge?'materialize':
      t<c.fire?'charge':t<c.climax?'laser':t<c.fade?'impact':'recover';
    const enter=(a,b)=>ease(t,a,b);
    const dark=.32*enter(c.start,c.storm)+.68*enter(c.storm,c.storm+.35)-enter(c.fade+.24,c.end-.1);
    const boltIndex=c.bolts.filter(at=>at<=t).length-1;
    const flash=boltIndex<0||reduced?0:1-enter(c.bolts[boltIndex],c.bolts[boltIndex]+.235);
    lights(dark,flash);
    const power=enter(c.storm+.19,c.reveal-.34)-enter(c.fade+.13,c.end-.23);
    const progress=fraction(t,c.start,c.storm);
    const draw=enter(c.start-.11,c.start+.07)-enter(c.storm,c.storm+.16);
    const open=enter(c.charge,c.fire);
    const aim=enter(c.fire-.16,c.fire+.1);
    if(t<c.charge){
      pivot.lookAt(camera.position);
      view.copy(pivot.quaternion);
    }else pivot.quaternion.slerpQuaternions(view,facing,open);
    plane.visible=t>=c.start&&t<c.charge;
    plane.material.opacity=1-enter(c.reveal+.16,c.charge);
    const shards=enter(c.reveal,c.reveal+.22)-enter(c.charge,c.fire)
      +enter(c.fade,c.fade+.26)-enter(c.end-.69,c.end-.1);
    const lift=enter(c.fade,c.end);
    const opacity=enter(c.reveal,c.charge-.1)-enter(c.fade,c.end-.41);
    const glow=1.12*(1-enter(c.reveal,c.charge))+.66*enter(c.fade,c.end-.44);
    figure.show(opacity,glow,open,aim,open*Math.sin(4.2*t));
    if(handBone)handBone.getWorldPosition(hand);
    else hand.set(.47*sign,1.5,.2).add(owner.position);
    hand.x+=sign*.085;hand.z+=.032;
    pen.copy(figure.draw(progress));pivot.localToWorld(pen);
    for(let i=0;i<2;i++)head.localToWorld(origins[i].copy(eyes[i]));
    mid.lerpVectors(origins[0],origins[1],.5);
    if(t<c.climax||s.previousElapsed<c.climax){
      if(chest)chest.getWorldPosition(hit);
      else hit.set(target.position.x,target.position.y+(target.userData.crouching?1:1.36),target.position.z);
      hit.z+=.12;
    }
    const charge=enter(c.charge,c.fire-.08)*(1-enter(c.climax,c.fade))*(1+.07*Math.sin(t*54));
    const fire=enter(c.fire-.018,c.fire+.036)*(1-enter(c.climax,c.fade));
    const after=Math.max(0,t-c.climax);
    const blast=t<c.climax?0:(1-enter(c.climax,c.fade+.17))*(reduced?.34:1);
    fx({t,center,power,flash,boltIndex,pen,hand,draw,shards,lift,eyes:origins,mid,charge,fire,target:hit,blast,after});
    if(s.previousElapsed<=anthemAt&&t>anthemAt)playSuperClip(audio,anthem,playing,.66);
    bapuSound(audio,s.previousElapsed,t,c,playing,Boolean(anthem));
  };
  s.cleanup=()=>{
    for(const source of playing)source.stop();
    playing.clear();
    // The skinned figure, tracing canvas and maps are shared between casts.
    effects.removeFromParent();
    for(const node of props)node.visible=true;
    lights(0,0);
  };
  return s;
}
