import {retime} from './super-timing.js';
import {loadSuperAssets} from './super-kit.js';
import {soundEnvelope} from './meteor-sound.js';
import {sahilPower} from './sahil-fx.js';
import {schoolCollapse} from './sahil-collapse.js';

export const BROLY_SCREAM_AUDIO_PATH='./assets/audio/sahil-scream.mp3';
export const AUDIO_START_OFFSET_SEC=1.0;
export const BROKEN_SCHOOL_GLB=''; // Optional replacement slab, pivot at its centre.
export const SUPER_SPEED_SCALE=1.0;
// World space. X follows the locked rival, never the centre of the stage.
export const BUILDING_COLLAPSE_ORIGIN={y:3.33,z:-9.46,halfWidth:1.76,base:2.15};
export const sahil={
  title:'LEGENDARY SUPER BODYBUILDER',bulk:1.28,
  transform:1.3,roar:3.5,crack:4.08,detach:4.54,fire:5.4,lastBrick:6.8,
  climax:7,fade:7.3,end:8.8,stop:.1,ticks:6,tick:3,finisher:22
};
const c=sahil;
const clipAt=retime([[0,0],[c.transform,1.3],[c.roar,3.5],[c.crack,4.08],[c.detach,4.54],
  [c.fire,5.4],[c.lastBrick,6.8],[c.climax,7],[c.fade,7.3],[c.end,8.8]]);
const mix=(a,b,k)=>a+(b-a)*k;
const pulses=Array.from({length:c.ticks},(_,i)=>mix(c.fire,c.lastBrick,i/Math.max(1,c.ticks-1)));

export async function preloadSahil(T,loadModel,audio,stage){
  const {model,clips}=await loadSuperAssets({model:BROKEN_SCHOOL_GLB,scream:BROLY_SCREAM_AUDIO_PATH},loadModel,audio);
  const root=new T.Group();root.name='Legendary Super Sahil';
  return {root,clips,power:sahilPower(T,root,c,BUILDING_COLLAPSE_ORIGIN),
    collapse:schoolCollapse(T,root,stage,model,BUILDING_COLLAPSE_ORIGIN,c,pulses)};
}

function soundtrack(ctx,last,t,clips,active){
  if(!ctx||document.hidden)return;
  const at=cue=>last<cue&&t>=cue;
  const sound=soundEnvelope(ctx,active);
  if(last===0){
    const offset=Math.max(0,AUDIO_START_OFFSET_SEC);
    if(clips.scream&&offset<clips.scream.duration){
      const source=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime;
      source.buffer=clips.scream;
      source.playbackRate.value=SUPER_SPEED_SCALE;
      for(const [time,level] of [[0,0],[.11,.5],[c.roar,.56],[c.fire,.36],[c.lastBrick,.24],[c.fade,0]]){
        gain.gain.linearRampToValueAtTime(level,now+time/SUPER_SPEED_SCALE);
      }
      source.connect(gain).connect(ctx.destination);
      active.add(source);source.onended=()=>active.delete(source);
      source.start(now,offset);
    }
    sound('sine',48,81,1.51,.16,.38);
  }
  if(at(c.transform)){
    sound('noise',4200,421,.82,.37);sound('sine',116,38,1.22,.32);
    sound('triangle',65,231,2.1,.069,1.63);
  }
  if(at(c.roar)){sound('sine',146,31,1.22,.37);sound('noise',600,3600,.67,.31,.029);}
  if(at(c.crack)){sound('noise',6900,1590,.51,.41);sound('triangle',368,64,.29,.12);}
  if(at(c.detach)){sound('noise',2213,155,1.2,.41);sound('sine',86,30,1.14,.36);}
  for(const hit of pulses)if(at(hit)){
    sound('noise',3700,430,.25,.32);sound('triangle',165+hit*21,52,.22,.17);
  }
  if(at(c.climax)){
    sound('sine',147,26,1.48,.42);sound('triangle',286,29,.84,.21);
    sound('noise',6190,212,1.06,.46);sound('noise',560,99,1.46,.35,.17);
  }
}

export function buildSahil(T,scene,owner,target,kit,reduced,rim){
  const {root,power,collapse,clips}=kit;
  const group=new T.Group();group.add(root);
  const sign=owner.userData.facing,from=owner.position.x,to=target.position.x,z=target.position.z;
  const retreat=Math.min(5.75+sign*from,Math.max(0,4.28-Math.abs(to-from)));
  const scale=owner.scale.clone(),fog=scene.fog.color.clone(),dark=new T.Color(0x05342b);
  const rimPos=rim.position.clone(),head=owner.userData.targetSkin?.skeleton.getBoneByName('Head');
  const lights=scene.children.filter(o=>o.isLight).map(lamp=>{
    const back=lamp.position.z<0;
    return {lamp,original:lamp.color.clone(),base:lamp.intensity,
      tint:new T.Color(lamp===rim?0x63ff73:lamp.isHemisphereLight?0x769797:back?0x19ff75:0xfff4cf),
      power:lamp===rim?2.41:lamp.isHemisphereLight?.59:back?2.81:1.23};
  });
  const skin=owner.userData.sahilSkin,face=new T.Vector3();
  const active=new Set(),stopAudio=()=>{
    for(const source of active)source.stop();
    active.clear();
  };
  const visibility=()=>{if(document.hidden)stopAudio();};
  document.addEventListener('visibilitychange',visibility);
  const s={owner,target,group,key:'sahil',name:c.title,phase:'brace',elapsed:0,time:0,
    speed:SUPER_SPEED_SCALE,duration:c.end,clipAt,pulses};
  const ease=T.MathUtils.smoothstep;
  s.prepare=()=>{
    const t=s.elapsed;
    owner.position.x=from-sign*retreat*ease(t,0,c.transform);
    const size=(c.bulk-1)*ease(t,c.transform,c.roar-.18)*(1-ease(t,c.fade,c.end-.18));
    owner.scale.set(scale.x*(1+size),scale.y*(1+.57*size),scale.z*(1+size));
    if(t<c.climax)target.position.x=to;
  };
  const openAt=t=>ease(t,c.transform-.16,c.transform+.58);
  const closeAt=t=>ease(t,c.roar-1.06,c.roar-.57)*(1-ease(t,c.roar-.13,c.roar+.065));
  const angle=t=>reduced?0:sign*(.84*(1-openAt(t))+.94*closeAt(t));
  s.frameCamera=(aspect,mid,wide)=>{
    const t=s.elapsed,p=owner.position.x,d=Math.abs(p-to);
    const open=openAt(t),wideShot=ease(t,c.roar-.14,c.roar+.26);
    const closeUp=closeAt(t);
    const fracture=ease(t,c.roar+.39,c.crack+.34),follow=ease(t,c.detach+.11,c.fire+.04);
    const drop=ease(t,c.lastBrick-.46,c.climax),out=ease(t,c.climax,c.fade+.31);
    const settle=ease(t,c.fade+.29,c.end-.18);
    const two=Math.max(5.03,(d+3.22)/aspect);
    if(reduced)return {focus:mid,span:mix(Math.max(two,7.6),wide,settle),lift:1.55*(1-settle)};
    // Push through the court for the fracture, then follow the slab back
    // over the victim. The camera never moves behind the damaged wing.
    let span=mix(Math.max(1.32,1.37/aspect),Math.max(3.94,3.73/aspect),open);
    let x=mix(p,mid,wideShot),lift=mix(.45,.29,open);
    span=mix(span,Math.max(1.19,1.42/aspect),closeUp);
    if(head){
      head.localToWorld(face.set(0,.076,.09));
      lift=mix(lift,face.y-1.19,closeUp);
      x=mix(x,face.x,closeUp);
    }
    span=mix(span,two,wideShot);lift=mix(lift,.9,wideShot);
    x=mix(x,to,fracture);
    const close=Math.max(4.64,5.52/aspect);
    span=mix(span,close,fracture);
    lift=mix(lift,2.17+1.17*ease(t,c.detach,c.fire),fracture);
    span=mix(span,Math.max(8.71-4.91*drop,4.67/aspect),follow);
    lift=mix(lift,2.26-1.68*drop,follow);
    const lead=sign*Math.min(1.66,5.75-sign*to);
    x=mix(x,mid+lead*.5,out);
    span=mix(span,Math.max(4.75,(Math.abs(owner.position.x-target.position.x)+3.28)/aspect),out);
    lift=mix(lift,.64,out);
    return {focus:mix(x,mid,settle),span:mix(span,wide,settle),lift:lift*(1-settle),
      depth:BUILDING_COLLAPSE_ORIGIN.z*fracture*(1-follow)+face.z*closeUp,
      low:.52-1.43*open+1.45*wideShot+1.21*closeUp-.82*fracture+1.02*follow-.74*out
        -1.46*ease(Math.abs(to),3.21,5.41)*fracture*(1-follow),
      azimuth:angle(t),
      cut:t<.35||closeUp>.75,orbit:sign*.17*Math.sin(open*Math.PI)};
  };
  s.update=(_,audio)=>{
    const t=s.elapsed,p=owner.position.x;
    s.phase=t<c.transform?'brace':t<c.roar?'transform':t<c.crack?'roar':t<c.fire?'fracture':
      t<c.climax?'barrage':t<c.fade?'crush':'recover';
    const powerUp=ease(t,c.transform-.12,c.transform+.23)*(1-ease(t,c.fade,c.end-.23));
    const night=ease(t,.21,c.transform+.16)*(1-ease(t,c.fade+.27,c.end-.17));
    const pulse=(at,length)=>t<at?0:1-ease(t,at,at+length);
    s.shake=.007*ease(t,0,c.transform)*(1-ease(t,c.roar,c.crack))+
      .056*pulse(c.transform,.34)+.128*pulse(c.roar,.51)+.073*pulse(c.detach,.39)+
      .18*pulse(c.climax,.55);
    for(const hit of pulses)s.shake+=.044*pulse(hit,.17);
    scene.fog.color.copy(fog).lerp(dark,night);
    for(const {lamp,original,tint,base,power} of lights){
      lamp.color.copy(original).lerp(tint,night);
      lamp.intensity=mix(base,power,night);
    }
    rim.position.set(p-sign*.46,1.34,-.61).lerp(rimPos,1-night);
    skin.uAura.value=powerUp;
    skin.uRoar.value=ease(t,c.transform,c.transform+.29)*(1-ease(t,c.roar-1,c.roar-.63))+
      ease(t,c.roar-.43,c.roar-.06)*(1-ease(t,c.detach,c.fire));
    power({t,p,azimuth:angle(t),z:owner.position.z,to,head,night,powerUp,reduced,sign,pulse});
    collapse.update(t,to,z,sign,reduced);
    soundtrack(audio,s.previousElapsed,t,clips,active);
  };
  s.cancel=()=>{
    document.removeEventListener('visibilitychange',visibility);
    stopAudio();
    collapse.reset();
    root.removeFromParent();
    owner.scale.copy(scale);
    skin.uAura.value=skin.uRoar.value=0;
    scene.fog.color.copy(fog);rim.position.copy(rimPos);
    for(const {lamp,original,base} of lights){lamp.color.copy(original);lamp.intensity=base;}
  };
  return s;
}
