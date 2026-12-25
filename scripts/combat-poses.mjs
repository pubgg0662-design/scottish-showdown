// Additional poses are baked in rig space. The gameplay controller supplies
// ballistic travel, so a contact pose can be sampled at any simulation rate.
import * as T from 'three';
import {faceLane,signPalm,animateFingers} from './roster-hands.mjs';
import {gud} from '../src/gud-meteor.js';

export function combatPoses(skeleton, clips, id) {
  const detailed=id!=='roster'&&id!=='chandra';
  const sealKeys=[];
  const aliases={};
  if(detailed)for(const side of ['Left','Right']){
    for(const [short,long] of [['UpperArm','Arm'],['LowerArm','ForeArm'],['Hand','Hand']]){
      aliases[short+'_'+side[0]]=side+long;
    }
  }
  const bone=(a,b)=>skeleton.getBoneByName(aliases[a]||a)||skeleton.getBoneByName(b);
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
  const specials={gudMeteor:'skt',bapuCast:'sanjay',bihuCast:'bihu',campusCast:'geet',sahilCast:'sahil'};
  function build(name,frames){
    if(specials[name]&&specials[name]!==id)return;
    if(name==='campusCast')for(const [t,p] of frames)sealKeys.push([t,p.fingers]);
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
      if(!detailed&&bone('Hand_R'))turn(hand,-1.43);
    }
    bone('Hips').position.z=-.42;
  });
  const low=pose(()=>sample('crouching',1));
  build('getUp',[[0,floor],[.21,seated],[.27,seated],[.46,low],[.67,ready]]);

  // The whirlwind lifts the feet. Alternate the leading knee and trailing
  // arm on each toss, then fold at the waist and land in the getUp pose.
  function arm(side,upper,lower){
    const a=parts(side,'Arm','UpperArm'),b=parts(side,'ForeArm','LowerArm');
    aim(a,b,...upper);
    aim(b,parts(side,'Hand','Hand'),...lower);
  }
  function toss(side){
    return pose(()=>{
      guard();
      turn(bone('Spine'),-.29,side*.38,side*.23);
      turn(bone('Neck'),-.32,-side*.24);
      leg('Left',.93+side*.54,-.46+side*.46,.65);
      leg('Right',.93-side*.54,-.46-side*.46,.59);
      arm('Right',[-.43,-side*.76,-.79],[-.11,.62-side*.64,-.42]);
      arm('Left',[.38,side*.63,.82],[.18,.76+side*.45,.3]);
    });
  }
  const first=toss(1), second=toss(-1);
  const flinch=pose(()=>{
    guard();
    turn(bone('Spine'),-.07);
    turn(bone('Neck'),-.85);
    leg('Left',.96,-.23,.4);
    leg('Right',.16,-.63,.7);
    arm('Right',[-.47,.09,-.78],[-.28,-.21,-.93]);
    arm('Left',[.49,-.11,.79],[.17,-.13,1]);
  });
  build('churaToss',[
    [gud.lift,ready],[1.06,first],[1.21,first],[1.48,second],[1.79,first],
    [2.06,second],[2.32,first],[2.58,flinch],[gud.contact,flinch],
    [gud.contact+.105,folded],[gud.floor-.056,back],[gud.floor,impact],
    [gud.floor+.26,floor],[gud.duration,floor]
  ].map(([t,p])=>[t-gud.lift,p]));

  // Dahi chura king draws the near hand across his chest, opens his stance to cast
  // upwards, then snaps his arm down as the jaggery falls.
  if(bone('UpperArm_R')){
    function align(){
      faceLane(bone('Spine'),1,.24);
      faceLane(bone('Neck'),1,.035);
      faceLane(bone('Head'));
    }
    function upright(){
      guard();
      for(const key of ['Hips','Spine','Spine1','Spine2','Chest','Neck','Head','LeftShoulder','RightShoulder']){
        skeleton.getBoneByName(key)?.quaternion.identity();
      }
    }
    function cast(back,yaw,look,upper,lower){
      return pose(()=>{
        guard();
        turn(bone('Spine'),back,yaw);
        turn(bone('Neck'),look,-yaw*.83);
        align();
        arm('Right',upper,lower);
        arm('Left',[.4,-.9,.31],[.08,-.2-back,.9]);
      });
    }
    const draw=cast(.25,.26,.02,[-.51,-.92,.18],[.62,.72,.64]);
    const sweep=cast(.03,.62,-.24,[-.36,.08,1],[-.07,.48,1]);
    const summon=cast(-.16,.73,-.34,[-.33,.84,1],[.04,1,.38]);
    const hold=cast(-.1,.75,-.23,[-.33,.74,1],[.13,1,.49]);
    const pull=cast(-.23,.15,-.39,[-.45,1,-.16],[.01,1,.22]);
    const strike=cast(.39,.89,-.08,[-.18,-.55,.88],[.02,-.73,.84]);
    const settle=cast(.15,.48,-.04,[-.38,-.91,.35],[-.04,-.61,.51]);
    build('gudMeteor',[
      [0,ready],[.27,draw],[.43,sweep],[.69,summon],[.85,hold],
      [1.25,summon],[1.5,hold],[1.86,summon],[2.13,hold],[2.57,pull],
      [gud.drop,pull],[2.83,sweep],[gud.contact,strike],[3.23,strike],
      [3.66,settle],[3.92,settle],[gud.duration,ready]
    ]);

    // Sanjay writes from the near sleeve over the crown, then circles the
    // feet. The luminous chalk lead spans the gap from his palm to the trace.
    const write=(height,reach,turn,lean,look)=>cast(lean,turn,look,
      [-.26,height-.31,reach],[.04,height+.36,1]);
    const mark=write(.2,.92,.74,.06,-.13);
    const highMark=write(1.16,.9,.84,-.12,-.29);
    const lowMark=write(-.83,.95,.94,.34,.08);
    const present=write(.17,1,.85,.035,-.18);
    const command=write(-.02,1,1.04,.17,-.23);
    build('bapuCast',[
      [0,ready],[.18,draw],[.36,mark],[.64,highMark],[.83,write(.73,1,.91,-.05,-.24)],
      [1.16,write(.13,1,1.16,.18,-.17)],[1.39,mark],[1.89,lowMark],
      [2.17,write(-.48,.72,.75,.26,.06)],[2.47,lowMark],[2.76,mark],[3,present],
      [3.18,draw],[3.56,summon],[4.29,hold],[4.95,summon],[5.43,hold],
      [5.63,pull],[5.8,command],[5.97,present],[6.8,command],[7.04,command],
      [7.29,settle],[7.85,settle],[8.42,ready],[8.8,ready]
    ]);

    // Bihu pulls the board up, throws both leads and works the hologram
    // with alternating wrists. Wind up for the last keystroke, then recoil.
    const type=(tap,lean)=>pose(()=>{
      guard();
      turn(bone('Spine'),.16+lean,.32+.09*tap);
      turn(bone('Neck'),-.24-lean,-.26);
      align();
      arm('Right',[-.31,-.74+.24*tap,.84],[.21,.25+.36*tap,1]);
      arm('Left',[.28,-.69-.24*tap,.86],[-.14,.34-.36*tap,1]);
      turn(bone('Hand_R'),.29-.2*tap);
      turn(bone('Hand_L'),.29+.2*tap);
    });
    const plug=pose(()=>{
      guard();
      turn(bone('Spine'),.23,.4);
      turn(bone('Neck'),-.27,-.31);
      align();
      arm('Right',[-.28,-.29,1],[.09,.23,1]);
      arm('Left',[.31,.14,1],[-.11,.34,1]);
    });
    const brace=pose(()=>{
      guard();
      turn(bone('Spine'),-.27,.22);
      turn(bone('Neck'),.34,-.23);
      align();
      arm('Right',[-.28,-.13,1],[.67,1,-.32]);
      arm('Left',[.6,-.49,-.72],[.07,-.9,.25]);
    });
    const taps=Array.from({length:16},(_,i)=>[3.11+i*.111,type(i%2?1:-1,Math.sin(i*.8)*.045)]);
    build('bihuCast',[
      [0,ready],[.22,draw],[.49,summon],[.65,pull],[.83,strike],[.96,settle],
      [1.21,draw],[1.38,plug],[1.55,present],[2.13,command],[2.51,plug],[2.91,draw],
      ...taps,[4.96,pull],[5.18,command],[5.35,present],[5.8,plug],
      [6.35,present],[6.75,pull],[7,plug],[7.17,brace],[7.48,brace],[7.99,settle],
      [8.54,ready],[8.8,ready]
    ]);

    // Solve each elbow from the measured shoulder and a shared wrist
    // height. The camera moves around the caster while the seal faces +Z.
    function seal(width,height,reach,look){
      const fingers={};
      const result=pose(()=>{
        upright();
        turn(bone('Neck'),look);
        leg('Left',.12,-.14,0);leg('Right',.09,-.12,0);
        const centre=pos(bone('Hips'));
        for(const side of ['Left','Right']){
          const d=side==='Left'?1:-1;
          const shoulder=parts(side,'Arm','UpperArm'),elbow=parts(side,'ForeArm','LowerArm');
          const hand=parts(side,'Hand','Hand'),start=pos(shoulder);
          const a=start.distanceTo(pos(elbow)),b=pos(elbow).distanceTo(pos(hand));
          const axis=new T.Vector3(centre.x+d*width,start.y+height+d*.005,centre.z+reach).sub(start);
          const len=axis.length(),along=(a*a-b*b+len*len)/(2*len);
          axis.normalize();
          const pole=new T.Vector3(.74*d,-1,-.14);
          pole.addScaledVector(axis,-axis.dot(pole)).normalize();
          const armDir=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
          const forearm=axis.multiplyScalar(len).sub(armDir);
          arm(side,armDir.toArray(),forearm.toArray());
          Object.assign(fingers,signPalm(hand,side,width>.12));
        }
      });
      result.fingers=fingers;
      return result;
    }
    if(id==='geet'){
      const gather=seal(.23,-.2,.32,.19);
      const prayer=seal(.068,.009,.30,.14);
      const verdict=seal(.068,.059,.293,-.045);
      const still=seal(.068,.036,.306,.015);
      const release=seal(.33,-.24,.35,.035);
      build('campusCast',[
        [0,ready],[.24,gather],[.46,prayer],[.76,prayer],[1.075,verdict],[1.27,verdict],
        [2.8,still],[4.62,verdict],[5.58,still],[6.68,still],[6.92,prayer],
        [7.08,release],[7.47,release],[7.94,settle],[8.52,ready],[8.8,ready]
      ]);

    }

    // Coil the shoulders and brace the knees, then drive the elbows down
    // and let the chest lead the head through the roar.
    function power(yaw,bend,chin,knee,spread,forearm){
      return pose(()=>{
        upright();
        turn(bone('Spine'),bend);
        turn(bone('Neck'),chin);
        for(const side of ['Left','Right']){
          const d=side==='Left'?1:-1;
          leg(side,knee,-knee*.82,0);
          arm(side,[d*spread,-.89,-.23+.46*bend],[d*(.13-.52*forearm),forearm,.61]);
          turn(bone('Hand_'+side[0]),.26,0,d*.21);
        }
        turn(bone('Hips'),0,yaw*.14);
        faceLane(bone('Head'));
      });
    }
    const braceUp=power(-1.15,.09,.11,.22,.46,.28);
    const coil=power(-1.23,.36,.19,.52,.63,.96);
    const strain=power(-1.22,.31,.13,.48,.66,.82);
    const roar=power(-1.09,-.16,-.39,.16,.79,-.75);
    const flare=power(-1.16,-.11,-.28,.21,.63,-.57);
    const watch=power(-.63,-.05,-.21,.23,.47,-.51);
    const follow=power(-.54,.07,.04,.33,.44,-.44);
    build('sahilCast',[
      [0,ready],[.32,braceUp],[.84,coil],[1.14,strain],[1.32,coil],
      [1.54,flare],[1.95,roar],[2.48,flare],[2.84,strain],[3.29,coil],
      [3.49,roar],[3.78,flare],[4.04,roar],[4.6,flare],[5.3,watch],
      [6.7,watch],[7.03,follow],[7.56,follow],[8.08,braceUp],[8.73,ready],[8.8,ready]
    ]);
  }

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
  if(detailed)animateFingers(skeleton,clips,sealKeys);
}
