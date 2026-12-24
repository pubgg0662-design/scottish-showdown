// Choreograph the right hand against each rig's own hip and mouth. The solve
// runs once at asset build time. The game only has to blend a normal clip.
import * as T from 'three';
import {faceLane} from './roster-hands.mjs';
import {kesari} from '../src/kesari.js';

const vec = (x,y,z) => new T.Vector3(x,y,z);
const point = bone => bone.getWorldPosition(vec());
const world = bone => bone.getWorldQuaternion(new T.Quaternion());
const fromWorld = (bone,q) => bone.quaternion.copy(world(bone.parent).invert().multiply(q));
function tilt(bone, x, y=0, z=0) {
  const turn = new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  fromWorld(bone,turn.multiply(world(bone)));
}
function aim(parent,child,goal) {
  const pivot = point(parent);
  const align = new T.Quaternion().setFromUnitVectors(
    point(child).sub(pivot).normalize(),goal.clone().sub(pivot).normalize()
  );
  fromWorld(parent,align.multiply(world(parent)));
}

function reach(shoulder,elbow,hand,goal,pole) {
  const origin = point(shoulder);
  const upper = point(elbow).distanceTo(origin), lower = point(hand).distanceTo(point(elbow));
  const direction = goal.clone().sub(origin);
  const d = T.MathUtils.clamp(direction.length(),Math.abs(upper-lower)+.005,upper+lower-.004);
  direction.normalize();
  const along = (upper*upper - lower*lower + d*d)/(2*d);
  pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  const hinge = origin.clone().addScaledVector(direction,along)
    .addScaledVector(pole, Math.sqrt(Math.max(0,upper*upper-along*along)));
  aim(shoulder,elbow,hinge);
  aim(elbow,hand,origin.addScaledVector(direction,d));
}

export function bakeKesari(skeleton,guard) {
  const bone = (name,alt) => skeleton.getBoneByName(name) || skeleton.getBoneByName(alt);
  const head=bone('Head'), neck=bone('Neck'), chest=bone('Spine2','Chest');
  const arm=bone('RightArm','UpperArm_R'), elbow=bone('RightForeArm','LowerArm_R');
  const hand=bone('RightHand','Hand_R'), hip=bone('RightUpLeg','UpperLeg_R');
  const keys = guard.tracks.map(track=>{
    const [name,attr]=track.name.split('.');
    return {track,property:bone(name)[attr],sample:track.createInterpolant(),values:[]};
  });
  const times=[];
  for(let i=0;i<=Math.round(kesari.duration*30);i++){
    const t=i/30;
    times.push(t);
    for (const k of keys) k.property.fromArray(k.sample.evaluate(.2+t));
    const ease = (a,b) => T.MathUtils.smoothstep(t,a,b);
    const pocket = ease(0,.41) - ease(.5,.97);
    const pour = ease(.9,1.19)-ease(1.4,1.68);
    const chew = (ease(1.44,1.6)-ease(1.99,2.1))*Math.sin((t-1.54)*30);
    const windup = ease(1.84,2.12)-ease(2.12,kesari.spit);
    const spit = ease(2.11,kesari.spit)-ease(2.49,3.04);
    const active = ease(0,.32)-ease(2.53,kesari.duration);
    // Open the chest to the camera, glance down, tip back, then drive the
    // shoulders and chin forward. Keep the guard's leg and weight shifts.
    tilt(bone('Spine'),.1*pocket-.12*pour-.12*windup+.27*spit,-.09*active,-.08*pocket);
    tilt(chest,.05*pocket-.07*pour+.1*spit,.25*spit);
    tilt(neck,.12*pocket-.3*pour-.12*windup-.13*spit,.12*active);
    tilt(head,.19*pocket-.42*pour+.075*chew-.21*windup-.34*spit,-.31*pocket+.1*active,.06*pour);
    faceLane(chest,active,.27);
    faceLane(head,active,.025);
    tilt(bone('LeftArm','UpperArm_L'),.53*active+.21*spit,-.14*active);
    const wrist = point(hand), grip=world(hand);
    const mouth = head.localToWorld(vec(...kesari.mouth));
    const draw = point(hip).add(vec(-.134,.045,-.024));
    const show = mouth.clone().add(vec(-.17,-.24,.164));
    const drink = mouth.clone().add(vec(-.075,.016,.148));
    const drop = point(hip).add(vec(-.23,.16,.075));
    const goal = wrist.clone().lerp(draw,ease(.015,.42))
      .lerp(show,ease(.49,.94)).lerp(drink,ease(.96,1.21))
      .lerp(show,ease(1.4,1.61)).lerp(drop,ease(1.56,1.98))
      .lerp(wrist,ease(2.51,kesari.duration));
    goal.z += .135*Math.sin(Math.PI*ease(.49,.94)) - .18*spit;
    const blend = ease(0,.2)-ease(2.72,kesari.duration);
    const start=[arm,elbow,hand].map(b=>b.quaternion.clone());
    reach(arm,elbow,hand,goal,vec(-.78,-1,-.14-.8*pocket-.6*spit));
    fromWorld(hand,grip);
    tilt(hand,1.65*pocket-.83*pour+.86*ease(1.6,1.94),0,-.12*pour);
    [arm,elbow,hand].forEach((b,j)=>b.quaternion.slerp(start[j],1-blend));
    for(const k of keys) k.values.push(...k.property.toArray());
  }
  return new T.AnimationClip('kesari',-1,keys.map(({track,values})=>
    new track.constructor(track.name,times,values))).optimize();
}
