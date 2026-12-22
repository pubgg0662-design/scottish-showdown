// Additional poses are baked in rig space. The gameplay controller supplies
// ballistic travel, so a contact pose can be sampled at any simulation rate.
import * as T from 'three';

export function combatPoses(skeleton, clips) {
  const bone=(a,b)=>skeleton.getBoneByName(a)||skeleton.getBoneByName(b);
  const pos=node=>node.getWorldPosition(new T.Vector3());
  const world=node=>node.getWorldQuaternion(new T.Quaternion());
  const setWorld=(node,q)=>node.quaternion.copy(world(node.parent).invert().multiply(q));
  function turn(node,x,y=0,z=0){
    setWorld(node,new T.Quaternion().setFromEuler(new T.Euler(x,y,z)).multiply(world(node)));
  }
  function aim(node,child,x,y,z){
    const current=pos(child).sub(pos(node)).normalize();
    const q=new T.Quaternion().setFromUnitVectors(current,new T.Vector3(x,y,z).normalize());
    setWorld(node,q.multiply(world(node)));
  }
  const parts=(side,limb,simple)=>bone(side+limb,simple+'_'+side[0]);
  function leg(side,knee,shin,ankle){
    const d=side==='Left'?1:-1;
    const hip=parts(side,'UpLeg','UpperLeg'),k=parts(side,'Leg','LowerLeg'),foot=parts(side,'Foot','Foot');
    aim(hip,k,d*.19,-Math.cos(knee),Math.sin(knee));
    aim(k,foot,d*.07,-Math.cos(shin),Math.sin(shin));
    setWorld(foot,new T.Quaternion().setFromEuler(new T.Euler(ankle,d*.11,0)));
  }
  const clip=name=>clips.find(c=>c.name===name);
  const tracks=clip('idleCombat').tracks.map(track=>{
    const [name,attr]=track.name.split('.');
    return {track,prop:bone(name)[attr]};
  });
  const sample=(name,t)=>{
    const c=clip(name);
    for(const {track,prop} of tracks){
      const source=c.tracks.find(s=>s.name===track.name);
      prop.fromArray(source.createInterpolant().evaluate(t*c.duration));
    }
  };
  const guard=()=>sample('idleCombat',.05);
  function pose(setup){
    setup();
    return tracks.map(({prop})=>prop.toArray());
  }
  function build(name,frames){
    const times=frames.map(([t])=>t);
    const keys=tracks.map(({track},i)=>new track.constructor(track.name,times,frames.flatMap(([,p])=>p[i])));
    const result=new T.AnimationClip(name,-1,keys);
    const index=clips.findIndex(c=>c.name===name);
    if(index>=0)clips[index]=result;
    else clips.push(result);
  }
  const ready=pose(guard);
  const extend=pose(()=>{
    guard();
    leg('Left',.39,-.23,.3);leg('Right',-.16,-.48,.52);
    turn(bone('Spine'),-.11);
  });
  const tuck=pose(()=>{
    guard();
    leg('Left',1.93,-.32,.64);leg('Right',1.34,-1.04,.83);
    turn(bone('Spine'),.23);
    turn(bone('Neck'),-.22);
    turn(bone('LeftArm','UpperArm_L'),-.28);
    turn(bone('RightArm','UpperArm_R'),-.21);
  });
  const descend=pose(()=>{
    guard();
    leg('Left',1.11,-.14,.23);leg('Right',.18,-.72,.55);
    turn(bone('Spine'),.13);
    turn(bone('Neck'),-.14);
  });
  build('jumpRise',[[0,extend],[.23,tuck],[.36,tuck],[.56,descend],[.72,ready]]);
  const airKick=pose(()=>sample('flyingKick',.33));
  build('airKick',[[0,tuck],[.135,airKick],[.245,airKick],[.39,descend],[.48,ready]]);

  const folded=pose(()=>{
    guard();
    leg('Left',1.98,-.05,.67);leg('Right',1.71,-.55,.74);
    turn(bone('Spine'),.49,.49);
    turn(bone('Neck'),.21);
    turn(bone('LeftArm','UpperArm_L'),.45);
    turn(bone('RightArm','UpperArm_R'),.36);
  });
  const back=pose(()=>{
    sample('swept',.78);
    leg('Left',1.78,.43,.12);leg('Right',1.31,.18,.28);
    turn(bone('Spine'),.49);
    turn(bone('Neck'),.33);
  });
  const floor=pose(()=>sample('swept',1));
  const impact=pose(()=>sample('swept',.74));
  build('knockdown',[[0,ready],[.14,folded],[.32,folded],[.53,back],[.68,impact],[.92,floor],[1.2,floor]]);
  const seated=pose(()=>{
    sample('swept',1);
    leg('Left',1.61,1.42,-1.03);leg('Right',2.21,.72,-.14);
    turn(bone('Spine'),1.55);
    turn(bone('Neck'),.26);
    for(const side of ['Left','Right']){
      const arm=parts(side,'Arm','UpperArm'),elbow=parts(side,'ForeArm','LowerArm'),hand=parts(side,'Hand','Hand');
      aim(arm,elbow,side==='Left'?.25:-.25,-1,bone('Hand_R')?-.94:-.69);
      aim(elbow,hand,0,-1,.48);
      // The simpler rig has long open hands. Plant the palm, not the tips.
      if(bone('Hand_R'))turn(hand,-1.43);
    }
    bone('Hips').position.z=-.42;
  });
  const low=pose(()=>sample('crouching',1));
  build('getUp',[[0,floor],[.21,seated],[.27,seated],[.46,low],[.67,ready]]);

  // The shared skeleton doesn't have Chandra's punch exports. Supply
  // distinct follow-ups using the same guard, arm reach and impact frames.
  if(bone('UpperArm_R')){
    const wind=pose(()=>{
      guard();turn(bone('Spine'),.23,-.24);
      turn(bone('UpperArm_R'),.44);
    });
    const cross=pose(()=>{
      guard();turn(bone('Spine'),.18,1.18);turn(bone('Neck'),-.16,-1.1);
      aim(bone('UpperArm_R'),bone('LowerArm_R'),-.04,.14,1);
      aim(bone('LowerArm_R'),bone('Hand_R'),.06,.08,1);
    });
    const rise=pose(()=>{
      guard();turn(bone('Spine'),-.09,-.32);
      aim(bone('UpperArm_L'),bone('LowerArm_L'),-.19,.24,1);
      aim(bone('LowerArm_L'),bone('Hand_L'),-.25,1,.53);
    });
    const high=pose(()=>{
      guard();turn(bone('Spine'),-.12,-.44);
      aim(bone('UpperArm_L'),bone('LowerArm_L'),-.19,.94,1);
      aim(bone('LowerArm_L'),bone('Hand_L'),-.25,1,.17);
    });
    build('cross',[[0,ready],[.14,cross],[.2,cross],[.48,ready]]);
    build('uppercut',[[0,ready],[.08,wind],[.185,rise],[.29,high],[.38,high],[.64,ready]]);
  }
}
