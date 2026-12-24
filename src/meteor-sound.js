// Short envelopes triggered by crossing each cue, never scheduled ahead of
// the simulation. Layering the crack over a low pitch dive gives the thud
// an audible attack on small phone speakers as well as a bass tail.
export function soundEnvelope(ctx,playing){
  const now=ctx.currentTime;
  return function sound(type,start,end,seconds,level,attack=.006){
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(level,now+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,now+seconds);
    gain.connect(ctx.destination);
    let node,pitch;
    if(type==='noise'){
      node=ctx.createBufferSource();
      node.buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
      const data=node.buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.58+.42*Math.cos(i*.004)**6);
      const filter=ctx.createBiquadFilter();
      filter.type='bandpass';filter.Q.value=.67;
      pitch=filter.frequency;
      node.connect(filter).connect(gain);
    }else{
      node=ctx.createOscillator();
      node.type=type;pitch=node.frequency;node.connect(gain);
    }
    pitch.setValueAtTime(start,now);
    pitch.exponentialRampToValueAtTime(end,now+seconds*.74);
    if(playing){
      playing.add(node);
      node.onended=()=>playing.delete(node);
    }
    node.start(now);node.stop(now+seconds);
  }
}

export function meteorSound(ctx,last,t,gud,caught,playing,hasVoice){
  if(!ctx)return;
  const cue=at=>last<at&&t>=at;
  const sound=soundEnvelope(ctx,playing);
  const wind=hasVoice ? .38 : 1;
  if(cue(.33))sound('noise',420,4900,.72,.36,.26);
  if(cue(.64)){
    sound('sine',788,792,.71,.13);
    sound('sine',1180,1190,.56,.07);
  }
  if(cue(gud.lift)||cue(1.37)||cue(1.95)){
    sound('noise',6700,800,.69,.38*wind,.071);
    if(caught)sound('triangle',175+t*90,740+t*130,.42,.115*wind,.042);
  }
  if(cue(gud.reveal))sound('sine',119,37,1.22,.21*wind,.19);
  if(cue(gud.drop)){
    sound('triangle',1080,130,.35,.12,.06);
    sound('noise',3100,490,.49,.41,.18);
  }
  if(cue(gud.contact)){
    sound('sine',119,31,.88,.58);
    sound('triangle',265,44,.39,.22);
    sound('noise',2600,120,.54,.48);
  }
  if(cue(gud.floor)){
    sound('sine',91,35,.58,.34);
    sound('noise',3900,600,.66,.38,.017);
  }
}
