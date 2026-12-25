import {gud} from './gud-meteor.js';
import {kesari} from './kesari.js';
// Named tracks bind directly to the cloned skeleton. Only immutable clips are
// shared across matches. Each actor has a mixer, blend weights and travel curve.
export const durations = {
  walkForward:1.0, walkBackward:1.12, crouching:.22, blocking:.14,
  jumpRise:.72, airKick:.48, knockdown:1.45, getUp:.82, punch:.39, cross:.48, uppercut:.64, kick:.66,
  flyingKick:.84, sweep:.79, swept:1.08, grab:.4, throw:1.02, thrown:1.02, throwLink:.42, thrownLink:.42,
  idleCombat:8.15, kneelingGuard:8.15, superAttack:1.05, hitReaction:.3, victory:1.4, defeat:1.26,
  kesari:kesari.duration, gudMeteor:gud.duration, churaToss:gud.duration-gud.lift
};

// Holding Down is a half-kneel. Build it once per mixer in the rig's +Z
// fighting lane, before the fighter is scaled, turned or mirrored.
function kneelingGuard(T,model,idle,kinemiq) {
  const clip=idle.clone();
  clip.name='kneelingGuard';
  const tracks=new Map(clip.tracks.map(t=>[t.name,t]));
  const rotation=(pitch,yaw=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
  const hips=tracks.get('Hips.quaternion');
  const original=new T.Quaternion().fromArray(hips.values);
  const pelvis=rotation(-.07,-.42);
  const fix=(name,q)=>{
    const track=tracks.get(name+'.quaternion');
    track.times=new Float32Array([0]);
    track.values=new Float32Array(q.toArray());
  };
  const relative=(parent,q)=>parent.clone().invert().multiply(q);
  // Different exports have different joint axes. Align the actual bone
  // segment to vertical before setting its pitch in the plane of the knee.
  function segment(child,pitch,yaw,roll){
    const axis=model.getObjectByName(child).position.clone().normalize();
    return rotation(pitch,yaw,roll).multiply(new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(0,-1,0)));
  }
  fix('Hips',pelvis);
  const hipPosition=tracks.get('Hips.position');
  hipPosition.times=new Float32Array([0]);
  hipPosition.values=hipPosition.values.slice(0,3);
  hipPosition.values[1]-=.39;
  // The KinemIQ rig needs less hip flexion than the five Rigbake exports
  // to rest the knee and the ball of the back foot at the same height.
  for(const side of ['Left','Right']){
    const front=side==='Left';
    const thigh=front?segment('LeftLeg',kinemiq?-1.66:-1.745,.12,.08):segment('RightLeg',-.28,.04,-.1);
    const shin=front?segment('LeftFoot',.31,.12,-.04):segment('RightFoot',kinemiq?1.81:1.86,.05,0);
    const shoe=front?rotation(.082,-.58):rotation(.61,-.06).multiply(rotation(.14,.49));
    fix(side+'UpLeg',relative(pelvis,thigh));
    fix(side+'Leg',relative(thigh,shin));
    fix(side+'Foot',relative(shin,shoe));
    fix(side+'ToeBase',relative(shoe,front?rotation(0,-.58):rotation(.08,.43)));
  }
  // Keep the idle's breathing and closed fists. Tip the chest toward
  // the rival and raise the chin to maintain eye contact from below.
  function turn(name,delta){
    const {values}=tracks.get(name+'.quaternion');
    const q=new T.Quaternion();
    for(let i=0;i<values.length;i+=4)q.fromArray(values,i).premultiply(delta).toArray(values,i);
  }
  turn('Spine',relative(pelvis,rotation(.18).multiply(original)));
  turn('Neck',rotation(-.26,-.04,.19));
  turn('RightArm',rotation(.18,-.05,.29));
  turn('RightForeArm',rotation(-.66));
  turn('LeftArm',rotation(-.04,.09,.16));
  turn('LeftForeArm',rotation(-.45,.41,-.12));
  return clip;
}

function lowJab(T,punch,crouch,kinemiq) {
  const low = punch.clone();
  // Transfer the jab's hip turn to the spine before locking the pelvis.
  // The punching shoulder then travels down the lane on either side.
  const turn = low.tracks.find(t=>t.name==='Hips.quaternion').createInterpolant();
  const spine = low.tracks.find(t=>t.name==='Spine.quaternion');
  const pelvis = crouch.tracks.find(t=>t.name==='Hips.quaternion').values;
  const inverse = new T.Quaternion().fromArray(pelvis,pelvis.length-4).invert();
  const rotation = new T.Quaternion(), local = new T.Quaternion();
  // Chandra's standing right jab turns across the body. Keep his eyes
  // on the opponent when the rear knee stays planted.
  if(kinemiq){
    const neck=low.tracks.find(t=>t.name==='Neck.quaternion');
    rotation.setFromAxisAngle(new T.Vector3(0,1,0),-.57);
    for(let i=0;i<neck.values.length;i+=4){
      local.fromArray(neck.values,i).premultiply(rotation).toArray(neck.values,i);
    }
  }
  for(let i=0;i<spine.times.length;i++){
    rotation.fromArray(turn.evaluate(spine.times[i])).premultiply(inverse);
    local.fromArray(spine.values,4*i).premultiply(rotation).toArray(spine.values,4*i);
  }
  // Keep the stance through Down + J, including the supporting toes.
  low.tracks = low.tracks.map(track=>{
    if (!/Leg|Foot|Toe|Hips/.test(track.name)) return track;
    const bend = crouch.tracks.find(t=>t.name===track.name);
    if (!bend) return track;
    return new track.constructor(track.name,[0],bend.values.slice(-bend.getValueSize()));
  });
  return low;
}

export function combatMixer(THREE, model, library, punches = {}) {
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const travel = {};
  for (const original of library.animations) {
    const clip = original.clone();
    const key = clip.name;
    const hips = clip.tracks.find(t => t.name === 'Hips.position');
    if (!hips || clip.tracks.some(t => !model.getObjectByName(t.name.split('.')[0]))) {
      throw Error('Incompatible animation rig for ' + key);
    }
    if (key === 'throw' || key === 'thrown') {
      // Hand off paired travel to the collision controller, preserving hip
      // elevation and the lateral offset between the two bodies in the clip.
      const z = hips.values.filter((_,i) => i % 3 === 2);
      travel[key] = new THREE.LinearInterpolant(hips.times, z, 1);
      for (let i=2; i<hips.values.length; i+=3) hips.values[i] = 0;
    }
    if (key === 'idleCombat' && punches.punch) clip.name = 'Chandra_Boxing_Guard';
    actions[key] = mixer.clipAction(clip);
  }
  for (const [key, original] of Object.entries(punches)) {
    if (!original) continue;
    // The jab has a long lead-in and almost two seconds of settling. Its
    // authored strike points diagonally across the source scene.
    const clip = key === 'punch' ? THREE.AnimationUtils.subclip(original, original.name, 16, 36, 30) : original.clone();
    if (key === 'punch') {
      const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), .82);
      const hips = clip.tracks.find(t => t.name === 'Hips.quaternion');
      const rotation = new THREE.Quaternion();
      for (let i=0; i<hips.values.length; i+=4) {
        rotation.fromArray(hips.values,i).premultiply(facing).toArray(hips.values,i);
      }
    }
    actions[key] = mixer.clipAction(clip);
  }
  actions.airborneHit = actions.hitReaction;
  // Takeoff and landing still use the short, symmetrical squat.
  actions.jumpAnticipation = actions.landing = actions.crouching;
  const supportsKneel = !!model.getObjectByName('RightToeBase');
  if (supportsKneel) {
    const guard = kneelingGuard(THREE,model,actions.idleCombat.getClip(),!!punches.punch);
    actions.crouching = mixer.clipAction(guard);
  }
  actions.lowJab = mixer.clipAction(lowJab(THREE,actions.punch.getClip(),actions.crouching.getClip(),!!punches.punch));
  actions.airborneMovement = actions.jumpRise;
  const looped = new Set(['idleCombat','walkForward','walkBackward','victory']);
  if (supportsKneel) looped.add('crouching');
  const active = new Map();
  let elapsed = 0, fade = 0;
  mixer.animations = actions;
  mixer.animationController = {
    actions, travel, currentName:null,
    play(name, seconds=.12, restart=false, move) {
      const action = actions[move === 'lowJab' ? move : name] || actions.idleCombat;
      this.currentName = name;
      if (action === mixer.currentAction && !restart) return;
      // Start from the actual weights, including any interrupted transition.
      // This avoids one frame of bind pose on fast chains or direction changes.
      for (const a of active.keys()) active.set(a, a.getEffectiveWeight());
      const weight = active.get(action) ?? 0;
      active.set(action, weight);
      action.reset().setEffectiveWeight(weight);
      action.clampWhenFinished = !looped.has(name);
      action.setLoop(looped.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      const duration = durations[action.getClip().name] || durations[name];
      if (duration) action.setDuration(duration);
      mixer.currentAction = action;
      action.play();
      elapsed = 0;
      fade = active.size === 1 ? 0 : seconds;
      this.blend(0);
    },
    blend(dt) {
      elapsed += dt;
      const t = fade ? Math.min(1, elapsed / fade) : 1;
      const k = t*t*(3-2*t);
      for (const [a, start] of active) {
        const goal = a === mixer.currentAction ? 1 : 0;
        a.setEffectiveWeight(start + (goal-start)*k);
        if (t === 1 && !goal) {
          a.stop();
          active.delete(a);
        }
      }
    }
  };
  mixer.animationController.play('idleCombat',0);
  mixer.update(0);
  return mixer;
}

// Preselect extremal vertices for each body segment once. This keeps footwear,
// elbows, backs and heads above the court even during rolls and knockouts.
const supports = new WeakMap();
function supportIndices(geometry) {
  if (supports.has(geometry)) return supports.get(geometry);
  const {position,skinIndex,skinWeight} = geometry.attributes;
  const extremes = new Map();
  for (let i=0; i<position.count; i++) {
    let k=0;
    for (let j=1; j<4; j++) if (skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k)) k=j;
    const bone = skinIndex.getComponent(i,k);
    for (let a=0; a<3; a++) {
      const v=position.getComponent(i,a);
      for (const sign of [-1,1]) {
        const key=(bone*3+a)*2+(sign===1?1:0);
        if (!extremes.has(key) || extremes.get(key).v < sign*v) extremes.set(key,{v:sign*v,i});
      }
    }
  }
  const indices = [...new Set(Array.from(extremes.values(), e => e.i))];
  supports.set(geometry,indices);
  return indices;
}

// For an attached skin the inverse bind transform cancels the mesh's world
// transform. Store each support point in bone space once, then evaluate only
// the Y row of each moving bone. Keep Three's path for morphs and detached rigs.
function bindSupports(THREE,mesh,indices){
  if(mesh.bindMode!==THREE.AttachedBindMode)return null;
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const {bones,boneInverses}=mesh.skeleton;
  const point=new THREE.Vector3(),local=new THREE.Vector3();
  const weights=[],matrices=[],ends=[];
  for(const i of indices){
    point.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix);
    for(let j=0;j<4;j++){
      const weight=skinWeight.getComponent(i,j);
      if(!weight)continue;
      const index=skinIndex.getComponent(i,j);
      local.copy(point).applyMatrix4(boneInverses[index]).multiplyScalar(weight);
      weights.push(local.x,local.y,local.z,weight);
      matrices.push(bones[index].matrixWorld.elements);
    }
    ends.push(matrices.length);
  }
  return {weights:new Float64Array(weights),matrices,ends};
}

function lowestSupport({weights,matrices,ends}){
  let bottom=Infinity,j=0;
  for(let i=0;i<ends.length;i++){
    let y=0;
    for(;j<ends[i];j++){
      const m=matrices[j],k=j*4;
      y+=m[1]*weights[k]+m[5]*weights[k+1]+m[9]*weights[k+2]+m[13]*weights[k+3];
    }
    bottom=Math.min(bottom,y);
  }
  return bottom;
}

export function groundProbes(THREE, model) {
  const samples = [];
  model.traverse(mesh => {
    if(!mesh.isSkinnedMesh)return;
    const indices=supportIndices(mesh.geometry);
    samples.push({mesh,indices,bound:bindSupports(THREE,mesh,indices)});
  });
  return {samples, point:new THREE.Vector3(), rawMinY:0, correctedMinY:0, correction:0};
}

export function plantFeet(fighter) {
  const u = fighter.userData;
  const contact = u.groundContact;
  if (!contact) return;
  fighter.updateMatrixWorld(true);
  let bottom = Infinity;
  for (const {mesh,indices,bound} of contact.samples) {
    if(bound&&!mesh.morphTargetInfluences?.some(Boolean)){
      bottom=Math.min(bottom,lowestSupport(bound));
      continue;
    }
    for (const i of indices) {
      mesh.getVertexPosition(i,contact.point).applyMatrix4(mesh.matrixWorld);
      bottom = Math.min(bottom,contact.point.y);
    }
  }
  // Allow the authored airborne portion of each stunt to leave the floor.
  const airborne = ['flyingKick','swept','thrown','defeat'].includes(u.action);
  const correction = fighter.position.y - bottom;
  contact.rawMinY = bottom;
  contact.correction = airborne ? Math.max(0,correction) : correction;
  contact.correctedMinY = bottom + contact.correction;
  // Ground samples are in world space. The body is local to the scaled fighter.
  u.body.position.y += contact.correction / fighter.scale.y;
}

// The export includes dangling cloth chains between the trouser legs. The
// mocap rig has no cloth tracks. Let these vertices follow the nearest thigh
// during wide stances and kicks, preserving all other skin weights.
const fittedGeometry = new WeakMap();
export function stabilizeTrousers(mesh) {
  const original = mesh.geometry;
  if (!fittedGeometry.has(original)) {
    const geometry = original.clone();
    const {position,skinIndex} = geometry.attributes;
    const bones=mesh.skeleton.bones;
    const left=bones.indexOf(mesh.skeleton.getBoneByName('LeftUpLeg'));
    const right=bones.indexOf(mesh.skeleton.getBoneByName('RightUpLeg'));
    const support=bones.map(b=>b.name.startsWith('kq_cloth_'));
    for(let i=0;i<position.count;i++){
      const leg=position.getX(i)>-.003?left:right;
      for(let j=0;j<4;j++){
        if(support[skinIndex.getComponent(i,j)])skinIndex.setComponent(i,j,leg);
      }
    }
    fittedGeometry.set(original,geometry);
  }
  mesh.geometry=fittedGeometry.get(original);
}
