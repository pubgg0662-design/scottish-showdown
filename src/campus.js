import {retime} from './super-timing.js';
import {loadSuperAssets,playSuperClip} from './super-kit.js';
import {soundEnvelope} from './meteor-sound.js';
import {campusWorld} from './campus-world.js';
import {campusStrikes} from './campus-fx.js';

// All phase boundaries are in simulation seconds. Visual cuts are independent
// of the HP pulses, so increasing the density doesn't change combat balance.
export const SUPER_SPEED_SCALE=1.0;
export const campus={
  title:'DOMAIN EXPANSION: MALEVOLENT CAMPUS',
  seal:.46,flash:1.10,flashLength:.076,barrier:1.30,enclose:2.18,rise:3,
  fire:4.8,cross:6.8,climax:7,fade:7.3,end:8.8,stop:.096,
  slashCount:216,shards:152,ticks:10,tick:2,finisher:20,
  palette:{night:0x05030a,water:0xee112e,stone:0x32293d,trim:0x755565,
    scarlet:0xff0028,ember:0xff3040,core:0xfff7ea,key:0xffcaab,rim:0xff143a,sky:0xb7a4de}
};
export const campusAssets={model:'',voice:'./assets/audio/geet-domain-shrine.mp3',chime:'',bass:'',bell:'',slash:'',shatter:''};
const c=campus;
const unit=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,k)=>a+(b-a)*k;
const progress=(x,a,b)=>unit((x-a)/(b-a));
function ease(x,a,b){
  const f=progress(x,a,b);
  return f*f*(3-2*f);
}
const pulses=Array.from({length:c.ticks},(_,i)=>mix(c.fire,c.cross,i/c.ticks));
const clipAt=retime([[0,0],[c.seal,.46],[c.flash,1.1],[c.barrier,1.3],[c.rise,3],
  [c.fire,4.8],[c.cross,6.8],[c.climax,7],[c.fade,7.3],[c.end,8.8]]);

export async function preloadCampus(T,loadModel,audio){
  const {model,clips}=await loadSuperAssets(campusAssets,loadModel,audio);
  const root=new T.Group();root.name='Malevolent Campus';
  // Render one short steel swish into a reusable buffer. Pitch variations
  // make a dense volley without creating a separate synth for every blade.
  if(audio&&!clips.slash){
    const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.162),audio.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++){
      const k=i/samples.length;
      samples[i]=(.18*(Math.random()-.5)+.078*Math.sin(k*(3090-1610*k))+
        .082*Math.sin(k*(738-270*k)))*Math.min(1,k*26)*Math.exp(-k*4.8);
    }
    clips.slash=buffer;
  }
  return {root,clips,world:campusWorld(T,root,model,c.palette),strikes:campusStrikes(T,root,c,c.palette)};
}

function soundTrack(ctx,last,t,clips,active){
  if(!ctx)return;
  const at=cue=>last<cue&&t>=cue;
  const sound=soundEnvelope(ctx,active);
  function play(name,pitch=1){
    if(!clips[name])return false;
    const source=ctx.createBufferSource();
    source.buffer=clips[name];source.playbackRate.value=pitch*SUPER_SPEED_SCALE;
    source.connect(ctx.destination);
    active.add(source);source.onended=()=>active.delete(source);
    source.start();return true;
  }
  // The two phrases start on the hand sign and the rising campus. Keep
  // the bell and rumble underneath the second line while the clip plays.
  if(at(.09))playSuperClip(ctx,clips.voice,active,2.35,SUPER_SPEED_SCALE);
  if(at(c.seal)&&!play('chime')){
    sound('triangle',668,659,.87,.104);
    sound('sine',1321,1320,.78,.076);
    sound('sine',84,213,.57,.19,.29);
  }
  if(at(c.flash)&&!play('bass')){
    sound('sine',143,28,1.64,.33);
    sound('noise',4700,147,.78,.29);
    sound('triangle',244,41,1.35,.23);
  }
  if(at(c.enclose))sound('sine',41,64,1.41,.14,.52);
  if(at(c.rise)&&!play('bell')){
    const gain=clips.voice ? .32 : 1;
    for(const [hz,level] of [[112,.24],[224,.17],[334,.085],[651,.066],[1053,.053]]){
      sound('sine',hz*1.016,hz,2.62,level*gain,.014);
    }
    sound('noise',180,61,1.72,.54*gain,.57);
  }
  if(at(c.fire-.27))sound('triangle',94,710,.31,.14,.18);
  const stroke=x=>Math.floor(34*progress(x,c.fire,c.cross));
  if(t>=c.fire&&t<c.cross&&(at(c.fire)||stroke(last)!==stroke(t))){
    play('slash',1+.29*Math.sin(stroke(t)*1.81));
    if(stroke(t)%3===0)sound('triangle',193,55,.18,.15);
  }
  if(at(c.cross))sound('sine',1812,2049,.22,.092);
  if(at(c.climax)&&!play('shatter')){
    sound('sine',132,32,1.3,.52);sound('triangle',283,47,.81,.26);
    sound('noise',8250,250,.85,.54);
    for(let i=0;i<6;i++)sound('sine',1319+i*i*132,533+i*380,.48+i*.09,.038,.02*i+.002);
  }
}

export function buildCampus(T,scene,stage,owner,target,kit,reduced,rim){
  const {root,world,strikes,clips}=kit;
  const group=new T.Group();group.add(root);
  const sign=owner.userData.facing,from=owner.position.x,to=target.position.x;
  const room=Math.max(0,4.84-Math.abs(to-from));
  const retreat=Math.min(5.75+sign*from,room);
  const focus=(from+to+sign*(room-2*retreat))*.5-sign*.63;
  const stageVisible=stage.visible,stageOrder=stage.renderOrder,fog=scene.fog.color.clone();
  const night=new T.Color(c.palette.night),rimPos=rim.position.clone();
  const lights=scene.children.filter(o=>o.isLight).map(lamp=>{
    const back=lamp.position.z<0;
    return {lamp,color:lamp.color.clone(),base:lamp.intensity,
      tint:new T.Color(lamp.isHemisphereLight?c.palette.sky:back?c.palette.rim:c.palette.key),
      power:lamp===rim?5.4:lamp.isHemisphereLight?1.03:back?4.7:2.06};
  });
  // Composite the transparent school signage behind the incoming night.
  stage.renderOrder=-12;
  const active=new Set(),props=[];
  owner.userData.body.traverse(m=>{
    if(m.visible&&m.material?.name==='Bag_Black'){m.visible=false;props.push(m);}
  });
  const rig=owner.userData.targetSkin?.skeleton;
  const headBone=rig?.getBoneByName('Head'),left=rig?.getBoneByName('LeftHand'),right=rig?.getBoneByName('RightHand');
  const rival=target.userData.targetSkin?.skeleton;
  const chest=rival?.getBoneByName('Chest')||rival?.getBoneByName('Spine2');
  const head=[new T.Vector3(),new T.Vector3()],hand=new T.Vector3(),tmp=new T.Vector3(),hit=new T.Vector3();
  const s={owner,target,group,key:'campus',name:c.title,phase:'seal',elapsed:0,time:0,
    speed:SUPER_SPEED_SCALE,duration:c.end,clipAt,pulses};
  s.prepare=()=>{
    const step=ease(s.elapsed,0,c.seal);
    owner.position.x=from-sign*retreat*step;
    if(s.elapsed<c.climax)target.position.x=to+sign*(room-retreat)*step;
  };
  const angle=t=>reduced?0:sign*(.41+1.046*ease(t,.14,c.seal+.13))*(1-ease(t,c.flash,c.rise-.62));
  s.frameCamera=(aspect,mid,wide)=>{
    const t=s.elapsed,p=owner.position.x,q=target.position.x;
    const dist=Math.abs(p-q);
    const open=ease(t,c.flash,c.rise-.62);
    const pull=ease(t,c.rise-.29,c.fire-.14);
    const sweep=ease(t,c.fire-.18,c.fire+.76),punch=ease(t,c.fire+.76,c.cross);
    const out=ease(t,c.climax,c.fade+.32);
    const settle=ease(t,c.fade+.35,c.end-.12);
    const full=Math.max(6.81,(dist+2.48)/aspect);
    const lead=Math.max(0,Math.min(1.47,5.75-sign*q))*(1-ease(t,c.fade+.21,c.fade+.84));
    if(reduced)return {focus:mid,span:mix(full,wide,settle),lift:.96*(1-settle)};
    const portrait=aspect<1;
    let x=mix(p+sign*.16,mid,open);
    let span=mix(Math.max(.93+.13*(1-ease(t,0,c.flash)),.95/aspect),Math.max(4.73,(dist+2.12)/aspect),open);
    let lift=mix(.59,.77,open);
    span=mix(span,full,pull);lift=mix(lift,1.32,pull);
    x=mix(x,q-sign*Math.min(1.39,dist*.26),sweep);
    span=mix(span,Math.max(4.18,4.28/aspect),sweep);
    lift=mix(lift,.52,sweep);
    x=mix(x,q-sign*.11,punch);span=mix(span,Math.max(2.96,2.68/aspect),punch);
    lift=mix(lift,.16,punch);
    x=mix(x,mid+lead*sign*.5,out);span=mix(span,Math.max(4.88,(dist+lead+3.78)/aspect),out);
    lift=mix(lift,.68,out);
    return {focus:mix(x,mid,settle),span:mix(span,wide,settle),lift:lift*(1-settle),
      azimuth:angle(t),depth:owner.position.z*(1-open),
      low:open*(1-out)*.64,cut:t<c.seal+.04,orbit:portrait?0:sign*(.42*Math.sin(open*Math.PI)-.59*Math.sin(sweep*Math.PI))};
  };
  s.afterCamera=camera=>strikes.align(camera,hit);
  s.update=(_,audio)=>{
    const t=s.elapsed,p=owner.position.x,q=target.position.x;
    s.phase=t<c.barrier?'seal':t<c.rise?'barrier':t<c.fire?'shrine':t<c.cross?'barrage':
      t<c.climax?'cross':t<c.fade?'shatter':'recover';
    const after=t-c.climax,faded=ease(t,c.fade,c.end-.12);
    const expand=ease(t,c.flash,c.enclose),rise=ease(t,c.rise,c.fire-.08);
    const sealFlash=t<c.flash?0:1-ease(t,c.flash+.029,c.flash+c.flashLength);
    const burst=after<0?0:1-ease(t,c.climax+.028,c.fade);
    const ambient=(.88*ease(t,.11,c.flash)+.12*expand)*(1-ease(t,c.fade+.46,c.end-.12));
    const power=ease(t,c.barrier,c.enclose)*(1-ease(t,c.fade+.46,c.end-.12));
    const charge=ease(t,.17,c.seal)*(1-ease(t,c.cross,c.climax+.09));
    const moonlight=ease(t,c.enclose,c.rise-.43)*(1-ease(t,c.fade,c.fade+.46));
    // Keep the original background texture. The dome occludes the arena
    // entirely before we stop drawing the school court.
    stage.visible=stageVisible&&(t<c.enclose||t>=c.fade+.46);
    scene.fog.color.copy(fog).lerp(night,ambient);
    for(const {lamp,color,tint,base,power} of lights){
      lamp.color.copy(color).lerp(tint,ambient);
      lamp.intensity=mix(base,power,ambient);
    }
    rim.position.set(p+sign*.41,1.85,.92).lerp(rimPos,1-ambient);
    if(left&&right&&headBone){
      left.getWorldPosition(hand);right.getWorldPosition(tmp);hand.lerp(tmp,.5);hand.y+=.082;
      head.forEach((v,i)=>headBone.localToWorld(v.set(i?.035:-.035,.087,.137)));
    }else{
      hand.copy(owner.position).add(tmp.set(0,1.42,.26));
      head.forEach((v,i)=>v.copy(owner.position).add(tmp.set(i?.05:-.05,1.73,.21)));
    }
    if(t<c.climax||s.previousElapsed<c.climax){
      if(chest)chest.getWorldPosition(hit);else hit.set(q,1.26,target.position.z);
      hit.y-=.048;
    }
    world({t,p,q,focus,azimuth:angle(t),ambient,expand,rise,world:power,moonlight,after,faded,head,hand,charge,sign,reduced});
    strikes.update({t,hit,barrage:progress(t,c.fire,c.cross),finale:ease(t,c.cross,c.climax-.04),
      after,faded,burst,sealFlash,reduced});
    soundTrack(audio,s.previousElapsed,t,clips,active);
  };
  s.cancel=()=>{
    root.removeFromParent();
    stage.visible=stageVisible;stage.renderOrder=stageOrder;
    scene.fog.color.copy(fog);rim.position.copy(rimPos);
    for(const {lamp,color,base} of lights){lamp.color.copy(color);lamp.intensity=base;}
    for(const prop of props)prop.visible=true;
    for(const source of active)source.stop();
    active.clear();
  };
  return s;
}
