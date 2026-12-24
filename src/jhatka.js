import {loadSuperAssets,playSuperClip,warmSuperKit} from './super-kit.js';
import {prepareEffects} from './jhatka-fx.js';
import {retime} from './super-timing.js';
import {soundEnvelope} from './meteor-sound.js';

// Seconds on the cinematic clock. The clip, orbit, LEDs, sound and damage
// use this clock together. A scale above 1 plays the entire move faster.
export const SUPER_SPEED_SCALE=1.0;
export const jhatka={
  title:'ARDUINO KA JHATKA',connect:.82,snare:1.3,upload:3,fire:5.2,climax:7,fade:7.2,end:8.8,
  ticks:6,tick:3,finisher:22,
  errors:['5V PIN FRIED!','NO RESISTOR DETECTED!','avrdude: stk500_getsync()!']
};
// Optional same-origin URLs. Leave blank to use the built-in board and synth.
export const jhatkaAssets={board:'',voice:'./assets/audio/bihu-arduino.mp3',usb:'',buzzer:'',zap:'',boom:''};

const c=jhatka;
const unit=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,k)=>a+(b-a)*k;
const fraction=(t,a,b)=>unit((t-a)/(b-a));
function ease(t,a,b){
  const f=fraction(t,a,b);
  return f*f*(3-2*f);
}
const progress=t=>fraction(t,c.upload,c.fire);
const cycles=k=>4*k+10*k*k;
const contact=mix(c.snare,c.upload,.449);
const pulses=Array.from({length:c.ticks},(_,i)=>mix(c.fire,c.climax,i/c.ticks));

export async function preloadJhatka(T,loadModel,audio){
  const {board,...sounds}=jhatkaAssets;
  const {model,clips}=await loadSuperAssets({model:board,...sounds},loadModel,audio);
  return {...prepareEffects(T,model,c.errors),clips};
}

function rememberMeshes(actors){
  const materials=new Map();
  for(const actor of actors)actor.userData.body.traverse(mesh=>{
    if(mesh.isMesh)materials.set(mesh,mesh.material);
  });
  return override=>{
    for(const [mesh,original] of materials)mesh.material=override??original;
  };
}

// compileAsync alone doesn't upload the wireframe index buffers. Draw them
// into a tiny hidden target once for this matchup before showing ROUND 1.
export async function warmJhatka(T,scene,camera,renderer,fx,actors){
  const restore=rememberMeshes(actors);
  await warmSuperKit(T,scene,camera,renderer,fx.root,[null,fx.xray],restore);
}

function audioCues(ctx,last,t,clips,playing){
  if(!ctx)return;
  const crossed=at=>last<at&&t>=at;
  // Start on the first frame. The sigh leads into the snare, the quiet line
  // follows the upload, and the shout carries through the six shocks.
  if(last===0&&t>0)playSuperClip(ctx,clips.voice,playing,1.55,SUPER_SPEED_SCALE);
  const effectGain=clips.voice&&t<c.fade ? (t<c.fire ? .32 : .44) : 1;
  const effect=soundEnvelope(ctx,playing);
  const sound=(type,start,end,duration,level,attack)=>effect(type,start,end,duration,level*effectGain,attack);
  function play(id,pitch=1){
    if(!clips[id])return false;
    playSuperClip(ctx,clips[id],playing,effectGain,pitch*SUPER_SPEED_SCALE);
    return true;
  }
  if(crossed(c.connect*.46))sound('triangle',92,870,.4,.16,.1);
  if(crossed(c.connect)&&!play('usb')){
    sound('sine',132,51,.4,.33);sound('triangle',690,710,.28,.19);
  }
  if(crossed(c.connect+.115)&&!clips.usb)sound('sine',1040,1060,.41,.18);
  if(crossed(c.snare))sound('noise',5500,320,.59,.32,.065);
  for(let i=0;i<6;i++)if(crossed(contact+i*.041*(c.upload-c.snare))){
    sound('noise',5700,1420,.11,.39);
    sound('triangle',480+i*109,150,.115,.14);
  }
  const k=progress(t);
  if((crossed(c.upload)||Math.floor(cycles(progress(last)))<Math.floor(cycles(k)))&&k<1){
    if(!play('buzzer',.8+.8*k))sound('square',546+740*k,571+763*k,.082,.048);
  }
  if(crossed(c.fire)&&!play('zap')){
    sound('sawtooth',995,58,.53,.16);sound('noise',6600,340,.59,.47);
  }
  if(t>=c.fire&&t<c.climax&&!clips.zap){
    const tick=Math.floor((t-c.fire)*22);
    if(tick!==Math.floor((last-c.fire)*22)){
      sound('noise',2600+1800*Math.sin(23*tick),740,.093,.31);
      sound('sawtooth',95+(tick%4)*14,65,.146,.092);
    }
  }
  if(crossed(c.climax)&&!play('boom')){
    sound('noise',4800,145,.75,.59);
    sound('sine',129,29,1.04,.5);
    sound('triangle',360,55,.52,.23);
  }
  if(crossed(c.fade+.143))sound('noise',1335,3700,.58,.18,.06);
  if(crossed(c.fade+.55))sound('sine',691,126,.46,.106);
}

export function buildJhatka(T,scene,owner,target,fx,reduced,light){
  const {board,panel,root,xray,animate,clips}=fx;
  const group=new T.Group();group.add(root);
  const sign=owner.userData.facing,from=owner.position.x,to=target.position.x;
  const room=Math.max(0,4.66-Math.abs(to-from));
  const retreat=Math.min(5.75+sign*from,room);
  // Borrow the arena rim light. Changing the light count would switch
  // every lit material on the court to another shader on the first frame.
  const rim={color:light.color.clone(),position:light.position.clone(),intensity:light.intensity};
  const lights=scene.children.filter(o=>o.isLight&&o!==light).map(o=>[o,o.intensity]);
  const materials=rememberMeshes([target]);
  const playing=new Set();
  const body=target.userData.targetSkin?.skeleton;
  const chest=body?.getBoneByName('Chest')||body?.getBoneByName('Spine2');
  const hit=new T.Vector3();
  let wireframe=false;
  const s={owner,target,key:'jhatka',name:c.title,group,phase:'connect',elapsed:0,time:0,
    duration:c.end,speed:SUPER_SPEED_SCALE,contact,pulses,
    clipAt:retime([[0,0],[c.connect,.82],[c.snare,1.3],[c.upload,3],[c.fire,5.2],
      [c.climax,7],[c.fade,7.2],[c.end,8.8]])};
  s.prepare=()=>{
    const t=s.elapsed,step=ease(t,0,c.connect*.78);
    owner.position.x=from-sign*retreat*step;
    if(t<c.climax)target.position.x=to+sign*(room-retreat)*step;
  };
  s.frameCamera=(aspect,mid,wide)=>{
    const t=s.elapsed;
    const p=owner.position.x,q=target.position.x,dist=Math.abs(q-p);
    const full=Math.max(3.86,(dist+2.18)/aspect);
    const end=ease(t,c.fade+.24,c.end-.12);
    const orbit=ease(t,c.snare-.24,contact+.31);
    const code=ease(t,c.upload-.19,c.upload+.41);
    const shock=ease(t,c.fire+.23,c.fire+.73);
    const release=ease(t,c.climax-.17,c.fade+.22);
    const portrait=aspect<1;
    let focus=mix(p+1.25*sign,mid,orbit);
    let span=mix(Math.max(2.95,4.02/aspect),full,orbit);
    let lift=mix(.47,.32,orbit);
    if(reduced){
      // Keep text legible without the whip pan or close-up judder.
      const read=code*(1-shock);
      return {focus:mix(mid,p+sign*1.81,read),span:mix(mix(full,wide,end),Math.max(3.69,5.29/aspect),read),lift:.42*read};
    }
    // Keep the rival entirely in the upload shot when both can fit.
    const readSpan=Math.max(3.87,(portrait?4.55:5.23)/aspect);
    const readX=dist+1.72<readSpan*aspect?mid:p+sign*(portrait?1.95:1.48);
    focus=mix(focus,readX,code);
    span=mix(span,readSpan,code);
    lift=mix(lift,.47,code);
    focus=mix(focus,q-sign*.52,shock);
    span=mix(span,Math.max(3.69,3.73/aspect),shock);
    lift=mix(lift,.34,shock);
    const lead=Math.min(1.45,5.75-sign*q)*(1-ease(t,c.fade+.36,c.fade+.93));
    focus=mix(focus,mid+sign*lead*.5,release);
    span=mix(span,Math.max(4.89,(dist+lead+2.96)/aspect),release);
    lift=mix(lift,.73,release);
    return {focus:mix(focus,mid,end),span:mix(span,wide,end),lift:lift*(1-end),
      orbit:sign*.39*Math.sin(orbit*Math.PI)};
  };
  s.update=(camera,audio)=>{
    const t=s.elapsed;
    s.phase=t<c.snare?'connect':t<c.upload?'snare':t<c.fire?'upload':
      t<c.climax?'shock':t<c.fade?'overload':'recover';
    const ambient=ease(t,0,c.connect)-ease(t,c.fade+.42,c.end-.08);
    for(const [lamp,base] of lights)lamp.intensity=base*(1-.37*ambient);
    const upload=progress(t),reveal=fraction(t,c.snare,c.upload);
    const appear=ease(t,c.connect*.36,c.connect);
    const slam=Math.sin(Math.PI*appear);
    const opacity=appear-ease(t,c.fade+.34,c.end-.18);
    const read=ease(t,c.upload-.12,c.upload+.34)-ease(t,c.fire+.39,c.fire+.73);
    const beat=cycles(upload)+4*Math.min(t,c.upload)+10*Math.max(0,t-c.fire);
    board.position.set(owner.position.x+sign*1.94,1.27+slam*.77+.047*Math.sin(t*5)-.55*read,.02);
    board.rotation.set(-.11+.055*Math.cos(t*4),sign*(-.21+.09*Math.sin(t*3)+1.62*(1-appear)),
      sign*(.048*Math.sin(t*3)-.05-.24*slam-.21*ease(t,c.climax,c.fade+.3)));
    board.scale.setScalar((.13+.87*appear+.07*slam)*(1-.36*read-.27*ease(t,c.fade+.51,c.end)));
    panel.visible=t>=c.upload&&t<c.fade+.26;
    if(panel.visible){
      const open=ease(t,c.upload,c.upload+.18)-ease(t,c.fade,c.fade+.26);
      panel.position.set(owner.position.x+sign*2.18,1.99+.03*Math.sin(t*4)+.15*(1-read),.63);
      panel.quaternion.copy(camera.quaternion);
      panel.scale.set(.45+.55*read,open*(.45+.55*read),1);
      panel.material.opacity=open*(.37+.63*read);
    }
    if(t<c.climax||s.previousElapsed<c.climax){
      if(chest)chest.getWorldPosition(hit);
      else hit.copy(target.position).y+=1.29;
      hit.y-=.131;
    }
    const shocked=t>=c.fire&&t<c.climax;
    const change=shocked&&(reduced||Math.floor((t-c.fire)*13)%2===0);
    if(change!==wireframe){materials(change?xray:null);wireframe=change;}
    animate(t,{hit,sign,light,ambient,reveal,opacity,upload,beat,shock:t<c.fire?0:1-ease(t,c.climax,c.fade),
      overload:fraction(t,c.fire,c.climax),after:t-c.climax,retract:ease(t,c.fade,c.fade+.54),reduced});
    audioCues(audio,s.previousElapsed,t,clips,playing);
  };
  s.cancel=()=>{
    materials();
    light.color.copy(rim.color);light.position.copy(rim.position);light.intensity=rim.intensity;
    for(const [lamp,base] of lights)lamp.intensity=base;
    for(const source of playing)source.stop();
    playing.clear();
    root.removeFromParent();
  };
  return s;
}
